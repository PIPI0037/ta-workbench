import { beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase } from '../db'
import { saveCourse } from './course'
import { saveSemester } from './semester'
import { saveSession } from './session'
import { saveTask } from './task'
import { isResourceAttention, resourceDisplayUrl, saveResource, selectResourceAttention } from './resource'

async function seed() {
  const semesterA = await saveSemester({ name: 'Semester A', start_date: '2026-09-01', end_date: '2027-01-31', status: 'Active', is_current: true })
  const semesterB = await saveSemester({ name: 'Semester B', start_date: '2027-02-01', end_date: '2027-06-30', status: 'Planning', is_current: false })
  const courseA = await saveCourse({ semester_id: semesterA.id, code: 'EDU101', name: 'Learning Design', status: 'Active' })
  const courseB = await saveCourse({ semester_id: semesterB.id, code: 'EDU201', name: 'Assessment', status: 'Planning' })
  const session = await saveSession({ course_id: courseA.id, topic: 'Week 2', activity_type: 'Workshop', status: 'Tentative' })
  const task = await saveTask({ semester_id: semesterA.id, course_id: courseA.id, title: 'Prepare handout', category: 'Admin', status: 'Inbox', priority: 'Medium' })
  return { semesterA, semesterB, courseA, courseB, session, task }
}

describe('resource rules and attention', () => {
  beforeEach(async () => {
    await clearDatabase()
  })

  it('allows Missing without a URL but requires a valid URL for other statuses', async () => {
    const { semesterA } = await seed()
    const missing = await saveResource({ semester_id: semesterA.id, name: 'Not published yet', resource_type: 'Document', status: 'Missing', is_sensitive: false })
    expect(missing.url).toBeUndefined()
    await expect(saveResource({ semester_id: semesterA.id, name: 'Ready source', resource_type: 'Website', status: 'Ready', is_sensitive: false })).rejects.toThrow('Source URL')
    await expect(saveResource({ semester_id: semesterA.id, name: 'Unsafe source', resource_type: 'Website', status: 'Ready', url: 'javascript:alert(1)', is_sensitive: false })).rejects.toThrow()
  })

  it('derives and validates Session, Task, Course and Semester relationships', async () => {
    const { semesterA, semesterB, courseA, courseB, session, task } = await seed()
    const resource = await saveResource({ semester_id: semesterA.id, session_id: session.id, name: 'Workshop notes', resource_type: 'Document', status: 'Ready', url: 'https://example.com/notes', is_sensitive: false })
    expect(resource.course_id).toBe(courseA.id)
    await expect(saveResource({ semester_id: semesterB.id, session_id: session.id, name: 'Wrong term', resource_type: 'Website', status: 'Ready', url: 'https://example.com/wrong', is_sensitive: false })).rejects.toThrow('do not match')
    await expect(saveResource({ semester_id: semesterA.id, session_id: session.id, course_id: courseB.id, name: 'Wrong course', resource_type: 'Website', status: 'Ready', url: 'https://example.com/wrong', is_sensitive: false })).rejects.toThrow('do not match')
    const taskResource = await saveResource({ semester_id: semesterA.id, task_id: task.id, name: 'Task source', resource_type: 'Website', status: 'Ready', url: 'https://example.com/task', is_sensitive: false })
    expect(taskResource.course_id).toBe(courseA.id)
  })

  it('hides sensitive query parameters and selects resource attention deterministically', async () => {
    const { semesterA } = await seed()
    const sensitive = await saveResource({ semester_id: semesterA.id, name: 'Private link', resource_type: 'Website', status: 'Ready', url: 'https://example.com/resource?token=secret', is_sensitive: true })
    const broken = await saveResource({ semester_id: semesterA.id, name: 'Broken link', resource_type: 'Website', status: 'Broken', url: 'https://example.com/broken', is_sensitive: false })
    const due = await saveResource({ semester_id: semesterA.id, name: 'Due for review', resource_type: 'Moodle', status: 'Ready', url: 'https://moodle.example.com/course', is_sensitive: false, next_review_at: '2026-08-19T00:00:00.000Z' })
    const now = new Date('2026-08-20T04:00:00.000Z')
    expect(resourceDisplayUrl(sensitive)).toBe('example.com')
    expect(resourceDisplayUrl({ ...sensitive, is_sensitive: false })).toBe('example.com/resource')
    expect(isResourceAttention(broken, now)).toBe(true)
    expect(selectResourceAttention([sensitive, broken, due], now).map((resource) => resource.name)).toEqual(['Due for review', 'Broken link'])
  })
})
