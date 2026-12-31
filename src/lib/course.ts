import { db } from '../db'
import { courseSchema, courseTeacherSchema } from '../schemas'
import { createId, nowIso } from './id'
import type { Course, CourseRole, CourseTeacher, CourseStatus, Teacher } from '../types'

export type CourseInput = {
  semester_id: string
  code: string
  name: string
  category?: Course['category']
  status: CourseStatus
  onedrive_url?: string
  moodle_url?: string
  understanding?: string
  teaching_structure?: string
  assessment_overview?: string
  responsibilities?: string
  notes?: string
}

export type CourseTeacherInput = {
  course_id: string
  teacher_id: string
  course_role: CourseRole
}

function courseRecordInput(course: Course) {
  return {
    semester_id: course.semester_id,
    code: course.code,
    name: course.name,
    category: course.category,
    status: course.status,
    onedrive_url: course.onedrive_url,
    moodle_url: course.moodle_url,
    understanding: course.understanding,
    teaching_structure: course.teaching_structure,
    assessment_overview: course.assessment_overview,
    responsibilities: course.responsibilities,
    notes: course.notes,
  }
}

async function assertEditableCourseSemester(semesterId: string) {
  const semester = await db.semesters.get(semesterId)
  if (!semester) throw new Error('The semester does not exist.')
  if (semester.status === 'Archived') throw new Error('Courses in archived semesters are read-only. Restore the semester first.')
  return semester
}

export async function saveCourse(input: unknown, id?: string): Promise<Course> {
  const data = courseSchema.parse(input)
  await assertEditableCourseSemester(data.semester_id)
  const existing = id ? await db.courses.get(id) : undefined
  if (existing?.status === 'Archived') throw new Error('Archived courses are read-only. Restore the course before editing.')
  const timestamp = nowIso()
  const course: Course = {
    ...data,
    onedrive_url: data.onedrive_url || undefined,
    moodle_url: data.moodle_url || undefined,
    id: existing?.id ?? id ?? createId(),
    created_at: existing?.created_at ?? timestamp,
    updated_at: timestamp,
  }
  await db.courses.put(course)
  return course
}

export async function setCourseStatus(id: string, status: CourseStatus): Promise<Course> {
  const existing = await db.courses.get(id)
  if (!existing) throw new Error('Could not find the course to update.')
  await assertEditableCourseSemester(existing.semester_id)
  if (existing.status === 'Archived') throw new Error('Archived courses are read-only. Use Restore to make changes.')
  const updated = { ...existing, status, updated_at: nowIso() }
  courseSchema.parse(courseRecordInput(updated))
  await db.courses.put(updated)
  return updated
}

export async function restoreCourse(id: string): Promise<Course> {
  const existing = await db.courses.get(id)
  if (!existing) throw new Error('Could not find the course to restore.')
  await assertEditableCourseSemester(existing.semester_id)
  if (existing.status !== 'Archived') return existing
  const restored = { ...existing, status: 'Active' as const, updated_at: nowIso() }
  courseSchema.parse(courseRecordInput(restored))
  await db.courses.put(restored)
  return restored
}

export async function saveCourseTeacher(input: unknown, id?: string): Promise<CourseTeacher> {
  const data = courseTeacherSchema.parse(input)
  const course = await db.courses.get(data.course_id)
  if (!course) throw new Error('The course does not exist.')
  await assertEditableCourseSemester(course.semester_id)
  if (course.status === 'Archived') throw new Error('Archived courses are read-only.')
  const teacher = await db.teachers.get(data.teacher_id)
  if (!teacher) throw new Error('The selected instructor does not exist.')
  const existing = id ? await db.course_teachers.get(id) : undefined
  const duplicate = await db.course_teachers.toCollection().filter((relation) => relation.course_id === data.course_id && relation.teacher_id === data.teacher_id && relation.course_role === data.course_role && relation.id !== id).first()
  if (duplicate) throw new Error('This instructor is already assigned to this role on this course.')
  const timestamp = nowIso()
  const relation: CourseTeacher = {
    ...data,
    id: existing?.id ?? id ?? createId(),
    created_at: existing?.created_at ?? timestamp,
    updated_at: timestamp,
  }
  await db.course_teachers.put(relation)
  return relation
}

export async function removeCourseTeacher(id: string): Promise<void> {
  const relation = await db.course_teachers.get(id)
  if (!relation) throw new Error('Teaching assignment not found.')
  const course = await db.courses.get(relation.course_id)
  if (!course) throw new Error('The course does not exist.')
  await assertEditableCourseSemester(course.semester_id)
  if (course.status === 'Archived') throw new Error('Archived courses are read-only.')
  await db.course_teachers.delete(id)
}

export async function getCourseCoordinatorNames(courseId: string, teachers?: Teacher[]): Promise<string[]> {
  const relations = await db.course_teachers.toCollection().filter((relation) => relation.course_id === courseId && relation.course_role === 'Coordinator').toArray()
  const teacherMap = new Map((teachers ?? await db.teachers.toArray()).map((teacher) => [teacher.id, teacher.name]))
  return relations.map((relation) => teacherMap.get(relation.teacher_id) ?? 'Unknown instructor')
}
