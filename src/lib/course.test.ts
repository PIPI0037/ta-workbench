import { beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase, db } from '../db'
import { getCourseCoordinatorNames, restoreCourse, saveCourse, saveCourseTeacher, setCourseStatus } from './course'
import { saveSemester } from './semester'
import { saveTeacher } from './teacher'

describe('course and course teacher rules', () => {
  beforeEach(async () => {
    await clearDatabase()
  })

  it('derives coordinators from CourseTeacher relations and rejects duplicates', async () => {
    const semester = await saveSemester({ name: 'Autumn 2026', start_date: '2026-09-01', end_date: '2027-01-31', status: 'Active', is_current: true })
    const teacher = await saveTeacher({ name: 'Ms. Lee', email: '', is_active: true })
    const course = await saveCourse({ semester_id: semester.id, code: 'EDU101', name: 'Learning Design', status: 'Planning' })

    await saveCourseTeacher({ course_id: course.id, teacher_id: teacher.id, course_role: 'Coordinator' })
    await expect(saveCourseTeacher({ course_id: course.id, teacher_id: teacher.id, course_role: 'Coordinator' })).rejects.toThrow('already assigned')
    expect(await getCourseCoordinatorNames(course.id)).toEqual(['Ms. Lee'])
  })

  it('rejects courses in archived semesters and unsafe official links', async () => {
    const semester = await saveSemester({ name: 'Archived', start_date: '2026-01-01', end_date: '2026-06-30', status: 'Archived', is_current: false })
    await expect(saveCourse({ semester_id: semester.id, code: 'EDU101', name: 'History', status: 'Planning' })).rejects.toThrow('read-only')

    const active = await saveSemester({ name: 'Active', start_date: '2026-09-01', end_date: '2027-01-31', status: 'Active', is_current: true })
    await expect(saveCourse({ semester_id: active.id, code: 'EDU102', name: 'Design', status: 'Planning', moodle_url: 'javascript:alert(1)' })).rejects.toThrow('HTTP or HTTPS')
  })

  it('archives a course and allows restoring it while keeping its relation', async () => {
    const semester = await saveSemester({ name: 'Autumn 2026', start_date: '2026-09-01', end_date: '2027-01-31', status: 'Active', is_current: true })
    const course = await saveCourse({ semester_id: semester.id, code: 'EDU101', name: 'Learning Design', status: 'Active' })
    await setCourseStatus(course.id, 'Archived')
    expect((await db.courses.get(course.id))?.status).toBe('Archived')
    await expect(setCourseStatus(course.id, 'Active')).rejects.toThrow('read-only')
    await expect(restoreCourse(course.id)).resolves.toMatchObject({ status: 'Active' })
  })
})
