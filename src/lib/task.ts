import { db } from '../db'
import { taskSchema, taskUpdateSchema } from '../schemas'
import { normaliseTaskCategory } from './category'
import { createId, nowIso } from './id'
import type { Task, TaskStatus, TaskUpdate } from '../types'

export type TaskInput = {
  semester_id: string
  course_id?: string
  session_id?: string
  teacher_id?: string
  title: string
  category: Task['category']
  status: TaskStatus
  priority: Task['priority']
  due_at?: string
  show_on_schedule?: boolean
  next_action?: string
  current_progress?: string
  waiting_for?: string
  follow_up_at?: string
  deliverable_url?: string
  cancel_reason?: string
}

export type ProgressInput = {
  task_id: string
  body: string
  status_after?: TaskStatus
  next_action_after?: string
  current_progress_after?: string
  waiting_for_after?: string
  follow_up_at_after?: string
  cancel_reason_after?: string
  deliverable_url_after?: string
}

function taskRecordInput(task: Task) {
  return {
    semester_id: task.semester_id,
    course_id: task.course_id,
    session_id: task.session_id,
    teacher_id: task.teacher_id,
    title: task.title,
    category: task.category,
    status: task.status,
    priority: task.priority,
    due_at: task.due_at,
    show_on_schedule: task.show_on_schedule,
    next_action: task.next_action,
    current_progress: task.current_progress,
    waiting_for: task.waiting_for,
    follow_up_at: task.follow_up_at,
    completed_at: task.completed_at,
    deliverable_url: task.deliverable_url,
    cancel_reason: task.cancel_reason,
  }
}

async function resolveRelations(input: { semester_id: string; course_id?: string; session_id?: string; teacher_id?: string }): Promise<{ semesterId: string; courseId?: string; sessionId?: string }> {
  let semesterId = input.semester_id
  let courseId = input.course_id
  const sessionId = input.session_id
  const semester = await db.semesters.get(semesterId)
  if (!semester) throw new Error('所属学期不存在')
  if (semester.status === 'Archived') throw new Error('Archived 学期中的任务为只读状态，请先恢复学期')

  if (sessionId) {
    const session = await db.sessions.get(sessionId)
    if (!session) throw new Error('所选 Session 不存在')
    const sessionCourse = await db.courses.get(session.course_id)
    if (!sessionCourse) throw new Error('Session 所属课程不存在')
    if (courseId && courseId !== session.course_id) throw new Error('Task 的 Session 与 Course 不一致')
    if (semesterId !== sessionCourse.semester_id) throw new Error('Task 的 Session、Course 与 Semester 不一致')
    courseId = session.course_id
    semesterId = sessionCourse.semester_id
  }

  if (courseId) {
    const course = await db.courses.get(courseId)
    if (!course) throw new Error('所属课程不存在')
    if (course.semester_id !== semesterId) throw new Error('Task 的 Course 与 Semester 不一致')
    if (course.status === 'Archived') throw new Error('Archived 课程中的任务为只读状态，请先恢复课程')
  }

  if (input.teacher_id && !(await db.teachers.get(input.teacher_id))) throw new Error('所选教师不存在')
  return { semesterId, courseId, sessionId }
}

async function assertTaskEditable(task: Task): Promise<void> {
  await resolveRelations({ semester_id: task.semester_id, course_id: task.course_id, session_id: task.session_id, teacher_id: task.teacher_id })
}

function normalizeTask(task: Task): Task {
  return {
    ...task,
    category: normaliseTaskCategory(task.category),
    course_id: task.course_id || undefined,
    session_id: task.session_id || undefined,
    teacher_id: task.teacher_id || undefined,
    next_action: task.next_action?.trim() || undefined,
    current_progress: task.current_progress?.trim() || undefined,
    waiting_for: task.waiting_for?.trim() || undefined,
    deliverable_url: task.deliverable_url || undefined,
    cancel_reason: task.cancel_reason?.trim() || undefined,
  }
}

export async function saveTask(input: unknown, id?: string): Promise<Task> {
  const data = taskSchema.parse(input)
  const existing = id ? await db.tasks.get(id) : undefined
  if (existing) await assertTaskEditable(existing)
  const relations = await resolveRelations(data)
  const timestamp = nowIso()
  const completedAt = data.status === 'Completed' ? existing?.completed_at ?? timestamp : undefined
  const task = normalizeTask({
    ...data,
    semester_id: relations.semesterId,
    course_id: relations.courseId,
    session_id: relations.sessionId,
    completed_at: completedAt,
    id: existing?.id ?? id ?? createId(),
    created_at: existing?.created_at ?? timestamp,
    updated_at: timestamp,
  })
  taskSchema.parse(taskRecordInput(task))

  const statusChanged = Boolean(existing && existing.status !== task.status)
  const update = statusChanged ? createStatusUpdate(task, existing!) : undefined
  await db.transaction('rw', db.tasks, db.task_updates, async () => {
    await db.tasks.put(task)
    if (update) await db.task_updates.put(update)
  })
  return task
}

function createStatusUpdate(task: Task, previous: Task): TaskUpdate {
  const timestamp = nowIso()
  const update = {
    task_id: task.id,
    update_type: 'Status Change' as const,
    body: `状态从 ${previous.status} 变更为 ${task.status}`,
    status_after: task.status,
    next_action_after: task.next_action,
    id: createId(),
    created_at: timestamp,
    updated_at: timestamp,
  }
  const validated = taskUpdateSchema.parse(update)
  return { ...validated, id: update.id, created_at: update.created_at, updated_at: update.updated_at } as TaskUpdate
}

export async function saveProgress(input: ProgressInput): Promise<{ task: Task; update: TaskUpdate }> {
  const task = await db.tasks.get(input.task_id)
  if (!task) throw new Error('找不到要更新的任务')
  await assertTaskEditable(task)
  const status = input.status_after ?? task.status
  const body = input.body.trim()
  const currentProgress = input.current_progress_after === undefined
    ? (status === 'In Progress' && !task.current_progress?.trim() ? body : task.current_progress)
    : input.current_progress_after.trim() || (status === 'In Progress' ? body : undefined)
  const nextAction = input.next_action_after ?? task.next_action
  const waitingFor = input.waiting_for_after ?? task.waiting_for
  const followUpAt = input.follow_up_at_after ?? task.follow_up_at
  const cancelReason = input.cancel_reason_after ?? task.cancel_reason
  const deliverableUrl = input.deliverable_url_after ?? task.deliverable_url
  const timestamp = nowIso()
  const completedAt = status === 'Completed' ? task.status === 'Completed' ? task.completed_at : timestamp : undefined
  const updatedTask = normalizeTask({
    ...task,
    status,
    next_action: nextAction,
    current_progress: currentProgress,
    waiting_for: waitingFor,
    follow_up_at: followUpAt,
    cancel_reason: cancelReason,
    deliverable_url: deliverableUrl,
    completed_at: completedAt,
    updated_at: timestamp,
  })
  taskSchema.parse(taskRecordInput(updatedTask))
  const updateInput = {
    task_id: task.id,
    update_type: task.status === status ? 'Progress' : 'Status Change',
    body,
    status_after: updatedTask.status,
    next_action_after: updatedTask.next_action,
    id: createId(),
    created_at: timestamp,
    updated_at: timestamp,
  }
  const validatedUpdate = taskUpdateSchema.parse(updateInput)
  const update = { ...validatedUpdate, id: updateInput.id, created_at: updateInput.created_at, updated_at: updateInput.updated_at } as TaskUpdate

  await db.transaction('rw', db.tasks, db.task_updates, async () => {
    await db.tasks.put(updatedTask)
    await db.task_updates.put(update)
  })
  return { task: updatedTask, update }
}

export async function changeTaskStatus(taskId: string, status: TaskStatus, fields: Omit<ProgressInput, 'task_id' | 'status_after' | 'body'> & { body?: string } = {}): Promise<{ task: Task; update: TaskUpdate }> {
  const task = await db.tasks.get(taskId)
  if (!task) throw new Error('找不到要更新的任务')
  return saveProgress({ ...fields, task_id: taskId, status_after: status, body: fields.body ?? `状态从 ${task.status} 变更为 ${status}` })
}

export async function deleteTask(id: string): Promise<void> {
  const task = await db.tasks.get(id)
  if (!task) throw new Error('找不到要删除的任务')
  const updates = await db.task_updates.where('task_id').equals(id).count()
  if (updates > 0) throw new Error('已有进展记录的任务不能物理删除，只能标记为 Cancelled')
  await db.tasks.delete(id)
}

export async function listTaskUpdates(taskId: string): Promise<TaskUpdate[]> {
  const updates = await db.task_updates.where('task_id').equals(taskId).toArray()
  return updates.sort((left, right) => right.created_at.localeCompare(left.created_at))
}
