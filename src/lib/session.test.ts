import { beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase, db } from '../db'
import { saveSemester } from './semester'
import { saveCourse } from './course'
import { saveSession } from './session'

async function seedCourse() {
  const semester = await saveSemester({ name: 'Autumn 2026', start_date: '2026-09-01', end_date: '2027-01-31', teaching_start_date: '2026-09-01', status: 'Active', is_current: true })
  const course = await saveCourse({ semester_id: semester.id, code: 'EDU101', name: 'Learning Design', status: 'Active' })
  return { semester, course }
}

const baseSession = (courseId: string) => ({
  course_id: courseId,
  topic: 'Week 3 Studio Crit',
  activity_type: 'Workshop',
  status: 'Tentative' as const,
})

describe('session persistence rules', () => {
  beforeEach(async () => {
    await clearDatabase()
  })

  it('enforces Confirmed, time ordering, arrival and Cancelled constraints', async () => {
    const { course } = await seedCourse()
    await expect(saveSession({ ...baseSession(course.id), status: 'Confirmed' })).rejects.toThrow('start time')
    await expect(saveSession({ ...baseSession(course.id), status: 'Confirmed', start_at: '2026-09-10T02:00:00.000Z' })).rejects.toThrow('venue or meeting link')
    await expect(saveSession({ ...baseSession(course.id), start_at: '2026-09-10T03:00:00.000Z', end_at: '2026-09-10T02:00:00.000Z' })).rejects.toThrow('end time')
    await expect(saveSession({ ...baseSession(course.id), start_at: '2026-09-10T02:00:00.000Z', ta_arrival_at: '2026-09-10T03:00:00.000Z' })).rejects.toThrow('TA arrival')
    await expect(saveSession({ ...baseSession(course.id), status: 'Cancelled' })).rejects.toThrow('cancel a session')
  })

  it('records only the latest relevant change and requires a change note', async () => {
    const { course } = await seedCourse()
    const created = await saveSession({ ...baseSession(course.id), status: 'Confirmed', start_at: '2026-09-10T02:00:00.000Z', end_at: '2026-09-10T04:00:00.000Z', venue: 'Room 302' })
    const topicOnly = await saveSession({ ...baseSession(course.id), topic: 'Renamed Studio Crit', status: 'Confirmed', start_at: created.start_at, end_at: created.end_at, venue: created.venue }, created.id)
    expect(topicOnly.last_change_at).toBeUndefined()
    await expect(saveSession({ ...baseSession(course.id), topic: topicOnly.topic, status: 'Confirmed', start_at: created.start_at, end_at: created.end_at, venue: 'Room 405' }, created.id)).rejects.toThrow('Reason for change')
    const changed = await saveSession({ ...baseSession(course.id), topic: topicOnly.topic, status: 'Confirmed', start_at: created.start_at, end_at: created.end_at, venue: 'Room 405', change_note: 'The instructor moved the session to Room 405' }, created.id)
    expect(changed.previous_venue).toBe('Room 302')
    expect(changed.last_change_at).toBeTruthy()
    expect(changed.change_note).toBe('The instructor moved the session to Room 405')
  })

  it('does not allow writing sessions under archived courses or semesters', async () => {
    const { semester, course } = await seedCourse()
    await db.semesters.put({ ...semester, status: 'Archived', is_current: false })
    await expect(saveSession(baseSession(course.id))).rejects.toThrow('read-only')
  })
})
