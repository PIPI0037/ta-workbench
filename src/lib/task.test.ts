import { beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase, db } from '../db'
import { saveCourse } from './course'
import { saveSemester } from './semester'
import { saveSession } from './session'
import { deleteTask, saveProgress, saveTask } from './task'

async function seed() {
  const semester = await saveSemester({ name: 'Autumn 2026', start_date: '2026-09-01', end_date: '2027-01-31', status: 'Active', is_current: true })
  const course = await saveCourse({ semester_id: semester.id, code: 'EDU101', name: 'Learning Design', status: 'Active' })
  const session = await saveSession({ course_id: course.id, topic: 'Week 3 Crit', activity_type: 'Workshop', status: 'Tentative' })
  return { semester, course, session }
}

const taskInput = (semesterId: string, extra: Record<string, unknown> = {}) => ({
  semester_id: semesterId,
  title: 'Confirm handout',
  category: 'Admin' as const,
  status: 'Inbox' as const,
  priority: 'Medium' as const,
  ...extra,
})

describe('task state machine and transaction rules', () => {
  beforeEach(async () => {
    await clearDatabase()
  })

  it('enforces status-specific fields and Session → Course → Semester consistency', async () => {
    const { semester, course, session } = await seed()
    await expect(saveTask(taskInput(semester.id, { status: 'Not Started' }))).rejects.toThrow('Next action')
    await expect(saveTask(taskInput(semester.id, { status: 'Waiting' }))).rejects.toThrow('Waiting for')
    await expect(saveTask(taskInput(semester.id, { status: 'In Progress' }))).rejects.toThrow('Current progress')
    const task = await saveTask(taskInput(semester.id, { session_id: session.id, course_id: course.id, next_action: 'Send it' }))
    expect(task.course_id).toBe(course.id)
    await expect(saveTask(taskInput(semester.id, { session_id: session.id, course_id: 'wrong-course', next_action: 'Send it' }))).rejects.toThrow('do not match')
  })

  it('writes Task and one immutable TaskUpdate together when saving progress', async () => {
    const { semester } = await seed()
    const task = await saveTask(taskInput(semester.id))
    const result = await saveProgress({ task_id: task.id, body: 'Draft ready. Waiting for a reply from the coordinator.', status_after: 'Waiting', waiting_for_after: 'Course coordinator', next_action_after: 'Follow up on Friday' })
    expect(result.task.status).toBe('Waiting')
    expect(result.update.update_type).toBe('Status Change')
    expect(result.update.status_after).toBe('Waiting')
    expect(await db.task_updates.where('task_id').equals(task.id).count()).toBe(1)
    await saveProgress({ task_id: task.id, body: 'Reply received. Revisions started.', status_after: 'In Progress', current_progress_after: '', next_action_after: 'Finish revisions' })
    expect((await db.tasks.get(task.id))?.current_progress).toContain('Reply received')
    expect(await db.task_updates.where('task_id').equals(task.id).count()).toBe(2)
  })

  it('creates exactly one Status Change update for a direct task status edit', async () => {
    const { semester } = await seed()
    const task = await saveTask(taskInput(semester.id))
    await saveTask(taskInput(semester.id, { status: 'Not Started', next_action: 'Send an email' }), task.id)
    const updates = await db.task_updates.where('task_id').equals(task.id).toArray()
    expect(updates).toHaveLength(1)
    expect(updates[0].update_type).toBe('Status Change')
    expect(updates[0].status_after).toBe('Not Started')
  })

  it('sets and clears completed_at when completing and reopening', async () => {
    const { semester } = await seed()
    const task = await saveTask(taskInput(semester.id))
    const completed = await saveProgress({ task_id: task.id, body: 'Delivered.', status_after: 'Completed' })
    expect(completed.task.completed_at).toBeTruthy()
    const reopened = await saveProgress({ task_id: task.id, body: 'Reopened to add a missing item.', status_after: 'In Progress', current_progress_after: 'More detail needed' })
    expect(reopened.task.completed_at).toBeUndefined()
    expect(await db.task_updates.where('task_id').equals(task.id).count()).toBe(2)
  })

  it('does not physically delete a task that has updates', async () => {
    const { semester } = await seed()
    const task = await saveTask(taskInput(semester.id))
    await saveProgress({ task_id: task.id, body: 'Record a progress update.' })
    await expect(deleteTask(task.id)).rejects.toThrow('cannot be deleted')
  })
})
