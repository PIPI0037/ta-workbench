import { beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase, db } from '../db'
import { exportDatabase, restoreDatabase, summarizeBackup, validateBackup } from './backup'
import { saveCourse } from './course'
import { saveResource } from './resource'
import { saveSemester } from './semester'
import { saveSession } from './session'
import { saveTask, saveProgress } from './task'
import { saveTeacher } from './teacher'

async function seed() {
  const semester = await saveSemester({ name: 'Autumn 2026', start_date: '2026-09-01', end_date: '2027-01-31', status: 'Active', is_current: true })
  const teacher = await saveTeacher({ name: 'Ms. Lee', email: 'lee@example.com', is_active: true })
  const course = await saveCourse({ semester_id: semester.id, code: 'EDU101', name: 'Learning Design', status: 'Active' })
  const session = await saveSession({ course_id: course.id, topic: 'Week 3', activity_type: 'Workshop', status: 'Tentative' })
  const task = await saveTask({ semester_id: semester.id, course_id: course.id, session_id: session.id, teacher_id: teacher.id, title: 'Prepare handout', category: 'Admin', status: 'Inbox', priority: 'High' })
  await saveProgress({ task_id: task.id, body: 'Preparation started.', status_after: 'In Progress', current_progress_after: 'Preparation started.' })
  await saveResource({ semester_id: semester.id, course_id: course.id, session_id: session.id, task_id: task.id, name: 'Official notes', resource_type: 'Website', status: 'Ready', url: 'https://example.com/notes', is_sensitive: false })
}

describe('versioned database backup', () => {
  beforeEach(async () => {
    await clearDatabase()
  })

  it('round-trips all tables with IDs and relationships intact', async () => {
    await seed()
    const backup = await exportDatabase()
    const before = summarizeBackup(backup)
    await clearDatabase()
    const restored = await restoreDatabase(backup)
    expect(restored.counts).toEqual(before.counts)
    expect(await db.semesters.toArray()).toEqual(backup.semesters)
    expect(await db.courses.toArray()).toEqual(backup.courses)
    expect(await db.sessions.toArray()).toEqual(backup.sessions)
    expect(await db.tasks.toArray()).toEqual(backup.tasks)
    expect(await db.task_updates.toArray()).toEqual(backup.task_updates)
    expect(await db.resources.toArray()).toEqual(backup.resources)
  })

  it('rejects unknown versions, duplicates and dangling relations before any write', async () => {
    await seed()
    const original = await exportDatabase()
    const invalidVersion = { ...original, schema_version: 99 }
    await expect(restoreDatabase(invalidVersion)).rejects.toThrow()
    await expect(db.tasks.count()).resolves.toBe(original.tasks.length)

    const dangling = structuredClone(original)
    dangling.courses[0].semester_id = 'missing-semester'
    await expect(restoreDatabase(dangling)).rejects.toThrow('does not exist')
    expect(await db.courses.toArray()).toEqual(original.courses)

    const duplicate = structuredClone(original)
    duplicate.teachers.push({ ...duplicate.teachers[0] })
    await expect(restoreDatabase(duplicate)).rejects.toThrow('Duplicate ID')
    expect(await db.teachers.toArray()).toEqual(original.teachers)
  })

  it('rejects malformed JSON and invalid enum values during validation', async () => {
    await seed()
    const original = await exportDatabase()
    expect(() => validateBackup(JSON.parse('{"schema_version":1}'))).toThrow()
    const invalid = structuredClone(original)
    invalid.resources[0].status = 'Unknown' as never
    await expect(restoreDatabase(invalid)).rejects.toThrow()
    expect(await db.resources.toArray()).toEqual(original.resources)
  })
})
