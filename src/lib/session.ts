import { db } from '../db'
import { sessionSchema } from '../schemas'
import { createId, nowIso } from './id'
import type { Course, Session, SessionStatus } from '../types'

export type SessionInput = {
  course_id: string
  topic: string
  activity_type: string
  status: SessionStatus
  start_at?: string
  end_at?: string
  venue?: string
  online_url?: string
  ta_arrival_at?: string
  change_note?: string
  week_number_override?: number
  cancel_reason?: string
}

function sessionRecordInput(session: Session) {
  return {
    course_id: session.course_id,
    topic: session.topic,
    activity_type: session.activity_type,
    status: session.status,
    start_at: session.start_at,
    end_at: session.end_at,
    venue: session.venue,
    online_url: session.online_url,
    ta_arrival_at: session.ta_arrival_at,
    change_note: session.change_note,
    week_number_override: session.week_number_override,
    cancel_reason: session.cancel_reason,
  }
}

async function assertEditableCourse(courseId: string): Promise<Course> {
  const course = await db.courses.get(courseId)
  if (!course) throw new Error('The course does not exist.')
  const semester = await db.semesters.get(course.semester_id)
  if (!semester) throw new Error('The semester does not exist.')
  if (semester.status === 'Archived') throw new Error('Sessions in archived semesters are read-only. Restore the semester first.')
  if (course.status === 'Archived') throw new Error('Sessions in archived courses are read-only. Restore the course first.')
  return course
}

export async function saveSession(input: unknown, id?: string): Promise<Session> {
  const data = sessionSchema.parse(input)
  await assertEditableCourse(data.course_id)
  const existing = id ? await db.sessions.get(id) : undefined
  if (existing) await assertEditableCourse(existing.course_id)

  const timestamp = nowIso()
  const relevantChange = Boolean(existing && (
    existing.start_at !== data.start_at ||
    (existing.venue ?? '') !== (data.venue ?? '') ||
    existing.status !== data.status
  ))
  if (relevantChange && !data.change_note?.trim()) {
    throw new Error('Reason for change is required when you edit the time, venue or status.')
  }

  const session: Session = {
    ...data,
    venue: data.venue?.trim() || undefined,
    online_url: data.online_url || undefined,
    cancel_reason: data.cancel_reason?.trim() || undefined,
    id: existing?.id ?? id ?? createId(),
    created_at: existing?.created_at ?? timestamp,
    updated_at: timestamp,
    previous_start_at: relevantChange && existing?.start_at !== data.start_at ? existing?.start_at : existing?.previous_start_at,
    previous_venue: relevantChange && (existing?.venue ?? '') !== (data.venue ?? '') ? existing?.venue : existing?.previous_venue,
    previous_status: relevantChange && existing?.status !== data.status ? existing?.status : existing?.previous_status,
    last_change_at: relevantChange ? timestamp : existing?.last_change_at,
    change_note: relevantChange ? data.change_note?.trim() : existing?.change_note,
  }

  sessionSchema.parse(sessionRecordInput(session))
  await db.sessions.put(session)
  return session
}

export async function getSessionWithCourse(id: string): Promise<{ session: Session; course: Course } | undefined> {
  const session = await db.sessions.get(id)
  if (!session) return undefined
  const course = await db.courses.get(session.course_id)
  if (!course) return undefined
  return { session, course }
}

export async function deleteSession(id: string): Promise<void> {
  const session = await db.sessions.get(id)
  if (!session) throw new Error('Could not find the session to delete.')
  await assertEditableCourse(session.course_id)

  const [taskCount, resourceCount] = await Promise.all([
    db.tasks.where('session_id').equals(id).count(),
    db.resources.where('session_id').equals(id).count(),
  ])
  if (taskCount || resourceCount) {
    throw new Error('Unlink the tasks and resources attached to this session before deleting it.')
  }
  await db.sessions.delete(id)
}
