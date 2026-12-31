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
  if (!semester) throw new Error('所属学期不存在')
  if (semester.status === 'Archived') throw new Error('Archived 学期中的课程为只读状态，请先恢复学期')
  return semester
}

export async function saveCourse(input: unknown, id?: string): Promise<Course> {
  const data = courseSchema.parse(input)
  await assertEditableCourseSemester(data.semester_id)
  const existing = id ? await db.courses.get(id) : undefined
  if (existing?.status === 'Archived') throw new Error('Archived 课程为只读状态，请先恢复后再编辑')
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
  if (!existing) throw new Error('找不到要更新的课程')
  await assertEditableCourseSemester(existing.semester_id)
  if (existing.status === 'Archived') throw new Error('Archived 课程为只读状态，请使用恢复操作')
  const updated = { ...existing, status, updated_at: nowIso() }
  courseSchema.parse(courseRecordInput(updated))
  await db.courses.put(updated)
  return updated
}

export async function restoreCourse(id: string): Promise<Course> {
  const existing = await db.courses.get(id)
  if (!existing) throw new Error('找不到要恢复的课程')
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
  if (!course) throw new Error('所属课程不存在')
  await assertEditableCourseSemester(course.semester_id)
  if (course.status === 'Archived') throw new Error('Archived 课程为只读状态')
  const teacher = await db.teachers.get(data.teacher_id)
  if (!teacher) throw new Error('所选教师不存在')
  const existing = id ? await db.course_teachers.get(id) : undefined
  const duplicate = await db.course_teachers.toCollection().filter((relation) => relation.course_id === data.course_id && relation.teacher_id === data.teacher_id && relation.course_role === data.course_role && relation.id !== id).first()
  if (duplicate) throw new Error('相同课程、教师和角色的关联已存在')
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
  if (!relation) throw new Error('找不到课程教师关联')
  const course = await db.courses.get(relation.course_id)
  if (!course) throw new Error('所属课程不存在')
  await assertEditableCourseSemester(course.semester_id)
  if (course.status === 'Archived') throw new Error('Archived 课程为只读状态')
  await db.course_teachers.delete(id)
}

export async function getCourseCoordinatorNames(courseId: string, teachers?: Teacher[]): Promise<string[]> {
  const relations = await db.course_teachers.toCollection().filter((relation) => relation.course_id === courseId && relation.course_role === 'Coordinator').toArray()
  const teacherMap = new Map((teachers ?? await db.teachers.toArray()).map((teacher) => [teacher.id, teacher.name]))
  return relations.map((relation) => teacherMap.get(relation.teacher_id) ?? '未知教师')
}
