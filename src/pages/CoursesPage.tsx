import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { ZodError } from 'zod'
import { CourseForm, type CourseDraft } from '../components/CourseForm'
import { DropdownSelect } from '../components/DropdownSelect'
import { EmptyState } from '../components/EmptyState'
import { db } from '../db'
import { restoreCourse, saveCourse, setCourseStatus } from '../lib/course'
import type { Course, Teacher } from '../types'

type FieldErrors = Record<string, string>
type Feedback = { kind: 'success' | 'error'; message: string }

function getErrors(error: unknown): FieldErrors {
  if (error instanceof ZodError) return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message]))
  return { form: error instanceof Error ? error.message : '保存失败，请稍后重试' }
}

function coordinatorNames(courseId: string, relations: { course_id: string; teacher_id: string; course_role: string }[], teachers: Teacher[]) {
  const teacherMap = new Map(teachers.map((teacher) => [teacher.id, teacher.name]))
  return relations.filter((relation) => relation.course_id === courseId && relation.course_role === 'Coordinator').map((relation) => teacherMap.get(relation.teacher_id) ?? '未知教师')
}

function safeLinkLabel(url: string) {
  try { return new URL(url).hostname }
  catch { return url }
}

export function CoursesPage() {
  const semesters = useLiveQuery(() => db.semesters.orderBy('start_date').reverse().toArray(), [], []) ?? []
  const currentSemester = useLiveQuery(() => db.semesters.toCollection().filter((semester) => semester.is_current).first(), [], undefined)
  const courses = useLiveQuery(() => db.courses.orderBy('name').toArray(), [], []) ?? []
  const teachers = useLiveQuery(() => db.teachers.toArray(), [], []) ?? []
  const relations = useLiveQuery(() => db.course_teachers.toArray(), [], []) ?? []
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [semesterFilter, setSemesterFilter] = useState('current')
  const [courseEditor, setCourseEditor] = useState<Course | 'new' | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  const editableSemesters = semesters.filter((semester) => semester.status !== 'Archived')
  const visibleCourses = courses.filter((course) => {
    const matchesSemester = semesterFilter === 'current' ? Boolean(currentSemester && course.semester_id === currentSemester.id) : semesterFilter === 'all' || course.semester_id === semesterFilter
    const query = search.trim().toLocaleLowerCase()
    const matchesSearch = !query || `${course.code} ${course.name}`.toLocaleLowerCase().includes(query)
    const matchesStatus = statusFilter === 'all' || course.status === statusFilter
    return matchesSemester && matchesSearch && matchesStatus
  })

  async function handleSubmit(value: CourseDraft) {
    setErrors({})
    try {
      await saveCourse(value, courseEditor !== 'new' && courseEditor ? courseEditor.id : undefined)
      setCourseEditor(null)
      setFeedback({ kind: 'success', message: '课程已保存，课程老师关联可在详情页维护。' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  async function handleArchive(course: Course) {
    try {
      await setCourseStatus(course.id, 'Archived')
      setFeedback({ kind: 'success', message: `「${course.name}」已归档。` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  async function handleRestore(course: Course) {
    try {
      await restoreCourse(course.id)
      setFeedback({ kind: 'success', message: `「${course.name}」已恢复为 Active。` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading"><div><p className="eyebrow">COURSES</p><h1>课程</h1><p className="page-description">建立当前学期的课程脉络、教师关系和正式课程入口。</p></div><div className="current-context-card"><span>当前学期</span><strong>{currentSemester?.name ?? '未设置'}</strong></div></div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="关闭提示">×</button></div>}
      {!currentSemester ? <EmptyState title="先设置当前学期" description="课程必须归属于一个学期。请先在设置中建立并选择当前学期。" action={<Link className="button button--primary" to="/settings">前往设置</Link>} /> : <>
        <div className="toolbar"><label className="search-field">搜索课程<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="按代码或名称搜索" /></label><label className="toolbar-field">学期<DropdownSelect value={semesterFilter} onChange={(event) => setSemesterFilter(event.target.value)}><option value="current">当前学期 · {currentSemester.name}</option><option value="all">所有学期</option>{semesters.filter((semester) => semester.id !== currentSemester.id).map((semester) => <option value={semester.id} key={semester.id}>{semester.name}</option>)}</DropdownSelect></label><label className="toolbar-field">状态<DropdownSelect value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">全部状态</option><option value="Planning">Planning</option><option value="Active">Active</option><option value="Completed">Completed</option><option value="Archived">Archived</option></DropdownSelect></label><button className="button button--primary toolbar__action" type="button" onClick={() => { setErrors({}); setCourseEditor('new') }}>＋ 新建课程</button></div>
        {courseEditor && <CourseForm key={courseEditor === 'new' ? 'new' : courseEditor.id} course={courseEditor === 'new' ? undefined : courseEditor} semesters={editableSemesters} defaultSemesterId={currentSemester.id} errors={errors} onCancel={() => setCourseEditor(null)} onSubmit={handleSubmit} />}
        {visibleCourses.length === 0 ? <EmptyState title="当前筛选下还没有课程" description={courses.length === 0 ? '创建第一门课程，开始建立你的教学工作上下文。' : '尝试清除搜索或状态筛选。'} action={courses.length === 0 ? <button className="button button--primary" type="button" onClick={() => setCourseEditor('new')}>新建课程</button> : undefined} /> : <div className="course-grid">{visibleCourses.map((course) => {
          const courseSemester = semesters.find((semester) => semester.id === course.semester_id)
          const coordinators = coordinatorNames(course.id, relations, teachers)
          const readOnly = courseSemester?.status === 'Archived' || course.status === 'Archived'
          return <article className={`course-card ${readOnly ? 'course-card--readonly' : ''}`} key={course.id}>
            <div className="course-card__top"><span className="course-code">{course.code}</span><div className="course-card__badges"><span className={`category-label category-label--${(course.category ?? 'Course').toLowerCase().replaceAll(' ', '-')}`}>{course.category ?? 'Course'}</span><span className={`badge ${course.status === 'Active' ? 'badge--active' : course.status === 'Archived' ? 'badge--muted' : ''}`}>{course.status}</span></div></div>
            <h2><Link to={`/courses/${course.id}`}>{course.name}</Link></h2>
            <p className="course-card__semester">{courseSemester?.name ?? '未知学期'}{courseSemester?.status === 'Archived' && ' · 只读'}</p>
            <div className="course-card__meta"><span>Coordinator</span><strong>{coordinators.length === 0 ? '未分配' : coordinators.length === 1 ? coordinators[0] : `${coordinators[0]} 等 ${coordinators.length} 人`}</strong></div>
            {(course.onedrive_url || course.moodle_url) && <div className="course-links">{course.onedrive_url && <a href={course.onedrive_url} target="_blank" rel="noopener noreferrer">OneDrive · {safeLinkLabel(course.onedrive_url)}</a>}{course.moodle_url && <a href={course.moodle_url} target="_blank" rel="noopener noreferrer">Moodle · {safeLinkLabel(course.moodle_url)}</a>}</div>}
            <div className="course-card__actions"><Link className="button button--small" to={`/courses/${course.id}`}>查看详情</Link>{readOnly ? course.status === 'Archived' && courseSemester?.status !== 'Archived' ? <button className="button button--small" type="button" onClick={() => void handleRestore(course)}>恢复编辑</button> : <span className="read-only-label">只读</span> : <><button className="button button--small" type="button" onClick={() => { setErrors({}); setCourseEditor(course) }}>编辑</button><button className="button button--small button--quiet-danger" type="button" onClick={() => void handleArchive(course)}>归档</button></>}</div>
          </article>
        })}</div>}
      </>}
    </section>
  )
}
