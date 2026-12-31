import { z } from 'zod'
import { db } from '../db'
import { courseSchema, courseTeacherSchema, resourceSchema, semesterSchema, sessionSchema, taskSchema, taskUpdateSchema, teacherSchema } from '../schemas'
import { nowIso } from './id'
import type { Course, CourseTeacher, Resource, Semester, Session, Task, TaskUpdate, Teacher } from '../types'

export const BACKUP_SCHEMA_VERSION = 1 as const

export interface BackupPayload {
  schema_version: typeof BACKUP_SCHEMA_VERSION
  exported_at: string
  semesters: Semester[]
  teachers: Teacher[]
  courses: Course[]
  course_teachers: CourseTeacher[]
  sessions: Session[]
  tasks: Task[]
  task_updates: TaskUpdate[]
  resources: Resource[]
}

export interface BackupSummary {
  schema_version: number
  exported_at: string
  counts: Record<keyof Omit<BackupPayload, 'schema_version' | 'exported_at'>, number>
}

const baseEntitySchema = z.object({
  id: z.string().trim().min(1, '记录缺少 id'),
  created_at: z.string().min(1, '记录缺少 created_at'),
  updated_at: z.string().min(1, '记录缺少 updated_at'),
}).passthrough()

const backupEnvelopeSchema = z.object({
  schema_version: z.literal(BACKUP_SCHEMA_VERSION),
  exported_at: z.string().datetime({ offset: true }),
  semesters: z.array(baseEntitySchema),
  teachers: z.array(baseEntitySchema),
  courses: z.array(baseEntitySchema),
  course_teachers: z.array(baseEntitySchema),
  sessions: z.array(baseEntitySchema),
  tasks: z.array(baseEntitySchema),
  task_updates: z.array(baseEntitySchema),
  resources: z.array(baseEntitySchema),
}).strict()

const relationValue = (value: unknown): string | undefined => typeof value === 'string' && value ? value : undefined

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function validateEntityShapes(payload: BackupPayload): void {
  for (const item of payload.semesters) {
    baseEntitySchema.parse(item)
    semesterSchema.parse(item)
  }
  for (const item of payload.teachers) {
    baseEntitySchema.parse(item)
    teacherSchema.parse(item)
  }
  for (const item of payload.courses) {
    baseEntitySchema.parse(item)
    courseSchema.parse(item)
  }
  for (const item of payload.course_teachers) {
    baseEntitySchema.parse(item)
    courseTeacherSchema.parse(item)
  }
  for (const item of payload.sessions) {
    baseEntitySchema.parse(item)
    sessionSchema.parse(item)
  }
  for (const item of payload.tasks) {
    baseEntitySchema.parse(item)
    taskSchema.parse(item)
  }
  for (const item of payload.task_updates) {
    baseEntitySchema.parse(item)
    taskUpdateSchema.parse(item)
  }
  for (const item of payload.resources) {
    baseEntitySchema.parse(item)
    resourceSchema.parse(item)
  }
}

function validateRelations(payload: BackupPayload): void {
  const semesters = new Map(payload.semesters.map((item) => [item.id, item]))
  const teachers = new Map(payload.teachers.map((item) => [item.id, item]))
  const courses = new Map(payload.courses.map((item) => [item.id, item]))
  const sessions = new Map(payload.sessions.map((item) => [item.id, item]))
  const tasks = new Map(payload.tasks.map((item) => [item.id, item]))
  const seenIds = new Set<string>()
  for (const item of [...payload.semesters, ...payload.teachers, ...payload.courses, ...payload.course_teachers, ...payload.sessions, ...payload.tasks, ...payload.task_updates, ...payload.resources]) {
    assert(!seenIds.has(item.id), `发现重复 ID：${item.id}`)
    seenIds.add(item.id)
  }

  const currentSemesters = payload.semesters.filter((semester) => semester.is_current)
  assert(currentSemesters.length <= 1, '备份中最多只能有一个当前学期')
  for (const course of payload.courses) assert(semesters.has(course.semester_id), `Course ${course.id} 引用了不存在的 Semester`)
  const courseTeacherKeys = new Set<string>()
  for (const relation of payload.course_teachers) {
    assert(courses.has(relation.course_id), `CourseTeacher ${relation.id} 引用了不存在的 Course`)
    assert(teachers.has(relation.teacher_id), `CourseTeacher ${relation.id} 引用了不存在的 Teacher`)
    const key = `${relation.course_id}:${relation.teacher_id}:${relation.course_role}`
    assert(!courseTeacherKeys.has(key), `CourseTeacher 存在重复关系：${key}`)
    courseTeacherKeys.add(key)
  }
  for (const session of payload.sessions) assert(courses.has(session.course_id), `Session ${session.id} 引用了不存在的 Course`)
  for (const task of payload.tasks) {
    const semester = semesters.get(task.semester_id)
    assert(semester, `Task ${task.id} 引用了不存在的 Semester`)
    if (task.course_id) {
      const course = courses.get(task.course_id)
      assert(course, `Task ${task.id} 引用了不存在的 Course`)
      assert(course.semester_id === task.semester_id, `Task ${task.id} 的 Course 与 Semester 不一致`)
    }
    if (task.session_id) {
      const session = sessions.get(task.session_id)
      assert(session, `Task ${task.id} 引用了不存在的 Session`)
      assert(task.course_id === session.course_id, `Task ${task.id} 的 Session 与 Course 不一致`)
      assert(task.semester_id === courses.get(session.course_id)?.semester_id, `Task ${task.id} 的 Session 与 Semester 不一致`)
    }
    if (task.teacher_id) assert(teachers.has(task.teacher_id), `Task ${task.id} 引用了不存在的 Teacher`)
  }
  for (const update of payload.task_updates) assert(tasks.has(update.task_id), `TaskUpdate ${update.id} 引用了不存在的 Task`)
  for (const resource of payload.resources) {
    const semester = semesters.get(resource.semester_id)
    assert(semester, `Resource ${resource.id} 引用了不存在的 Semester`)
    if (resource.course_id) {
      const course = courses.get(resource.course_id)
      assert(course, `Resource ${resource.id} 引用了不存在的 Course`)
      assert(course.semester_id === resource.semester_id, `Resource ${resource.id} 的 Course 与 Semester 不一致`)
    }
    if (resource.session_id) {
      const session = sessions.get(resource.session_id)
      assert(session, `Resource ${resource.id} 引用了不存在的 Session`)
      assert(resource.course_id === session.course_id, `Resource ${resource.id} 的 Session 与 Course 不一致`)
      assert(courses.get(session.course_id)?.semester_id === resource.semester_id, `Resource ${resource.id} 的 Session 与 Semester 不一致`)
    }
    if (resource.task_id) {
      const task = tasks.get(resource.task_id)
      assert(task, `Resource ${resource.id} 引用了不存在的 Task`)
      assert(task.semester_id === resource.semester_id, `Resource ${resource.id} 的 Task 与 Semester 不一致`)
      if (task.course_id) assert(resource.course_id === task.course_id, `Resource ${resource.id} 的 Task 与 Course 不一致`)
      if (task.session_id && resource.session_id) assert(task.session_id === resource.session_id, `Resource ${resource.id} 的 Task 与 Session 不一致`)
    }
  }
}

export function validateBackup(input: unknown): BackupPayload {
  const parsed = backupEnvelopeSchema.parse(input) as unknown as BackupPayload
  validateEntityShapes(parsed)
  validateRelations(parsed)
  return parsed
}

export function summarizeBackup(payload: BackupPayload): BackupSummary {
  return {
    schema_version: payload.schema_version,
    exported_at: payload.exported_at,
    counts: {
      semesters: payload.semesters.length,
      teachers: payload.teachers.length,
      courses: payload.courses.length,
      course_teachers: payload.course_teachers.length,
      sessions: payload.sessions.length,
      tasks: payload.tasks.length,
      task_updates: payload.task_updates.length,
      resources: payload.resources.length,
    },
  }
}

export async function exportDatabase(): Promise<BackupPayload> {
  const [semesters, teachers, courses, course_teachers, sessions, tasks, task_updates, resources] = await Promise.all([
    db.semesters.toArray(), db.teachers.toArray(), db.courses.toArray(), db.course_teachers.toArray(), db.sessions.toArray(), db.tasks.toArray(), db.task_updates.toArray(), db.resources.toArray(),
  ])
  return { schema_version: BACKUP_SCHEMA_VERSION, exported_at: nowIso(), semesters, teachers, courses, course_teachers, sessions, tasks, task_updates, resources }
}

export async function restoreDatabase(input: unknown): Promise<BackupSummary> {
  const payload = validateBackup(input)
  await db.transaction('rw', db.tables, async () => {
    await db.semesters.clear()
    await db.teachers.clear()
    await db.courses.clear()
    await db.course_teachers.clear()
    await db.sessions.clear()
    await db.tasks.clear()
    await db.task_updates.clear()
    await db.resources.clear()
    await db.semesters.bulkPut(payload.semesters)
    await db.teachers.bulkPut(payload.teachers)
    await db.courses.bulkPut(payload.courses)
    await db.course_teachers.bulkPut(payload.course_teachers)
    await db.sessions.bulkPut(payload.sessions)
    await db.tasks.bulkPut(payload.tasks)
    await db.task_updates.bulkPut(payload.task_updates)
    await db.resources.bulkPut(payload.resources)
  })
  return summarizeBackup(payload)
}

export function downloadTextFile(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function parseBackupText(text: string): BackupPayload {
  let parsed: unknown
  try {
    parsed = JSON.parse(text) as unknown
  } catch {
    throw new Error('备份文件不是有效的 JSON')
  }
  return validateBackup(parsed)
}

export function relationName(value: unknown): string | undefined {
  return relationValue(value)
}
