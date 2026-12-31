import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router-dom'
import { ZodError } from 'zod'
import { CourseForm, type CourseDraft } from '../components/CourseForm'
import { DropdownSelect } from '../components/DropdownSelect'
import { EmptyState } from '../components/EmptyState'
import { NotFound } from '../components/NotFound'
import { SessionListItem } from '../components/SessionListItem'
import { TaskListItem } from '../components/TaskListItem'
import { ResourceListItem } from '../components/ResourceListItem'
import { db } from '../db'
import { removeCourseTeacher, saveCourse, saveCourseTeacher } from '../lib/course'
import type { CourseRole, CourseTeacher, Resource, Session, Task, Teacher } from '../types'

type FieldErrors = Record<string, string>
type Feedback = { kind: 'success' | 'error'; message: string }

function getErrors(error: unknown): FieldErrors {
  if (error instanceof ZodError) return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message]))
  return { form: error instanceof Error ? error.message : 'Could not save changes. Try again.' }
}

const roles: Array<{ value: CourseRole; label: string }> = [
  { value: 'Coordinator', label: 'Coordinator' },
  { value: 'Teacher', label: 'Instructor' },
  { value: 'Tutor', label: 'Tutor' },
  { value: 'Other', label: 'Other' },
]

export function CourseDetailPage() {
  const { id } = useParams()
  const course = useLiveQuery(() => id ? db.courses.get(id) : undefined, [id])
  const semesters = useLiveQuery(() => db.semesters.orderBy('start_date').reverse().toArray(), [], []) ?? []
  const teachers = useLiveQuery(() => db.teachers.orderBy('name').toArray(), [], []) ?? []
  const relations = useLiveQuery((): Promise<CourseTeacher[]> => id ? db.course_teachers.toCollection().filter((relation) => relation.course_id === id).toArray() : Promise.resolve([] as CourseTeacher[]), [id]) ?? []
  const sessions = useLiveQuery((): Promise<Session[]> => id ? db.sessions.toCollection().filter((session) => session.course_id === id).toArray() : Promise.resolve([] as Session[]), [id]) ?? []
  const tasks = useLiveQuery((): Promise<Task[]> => id ? db.tasks.toCollection().filter((task) => task.course_id === id).toArray() : Promise.resolve([] as Task[]), [id]) ?? []
  const resources = useLiveQuery((): Promise<Resource[]> => id ? db.resources.toCollection().filter((resource) => resource.course_id === id).toArray() : Promise.resolve([] as Resource[]), [id]) ?? []
  const [editing, setEditing] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'sessions' | 'tasks' | 'resources'>('overview')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [teacherId, setTeacherId] = useState('')
  const [role, setRole] = useState<CourseRole>('Teacher')
  const [relationError, setRelationError] = useState('')

  if (!course) return <NotFound />
  const courseData = course
  const semester = semesters.find((item) => item.id === courseData.semester_id)
  const readOnly = semester?.status === 'Archived' || courseData.status === 'Archived'
  const now = new Date()
  const coordinatorRelations = relations.filter((relation) => relation.course_role === 'Coordinator')
  const teacherMap = new Map(teachers.map((teacher) => [teacher.id, teacher]))
  const selectableTeachers = teachers.filter((teacher) => teacher.is_active || relations.some((relation) => relation.teacher_id === teacher.id))

  async function handleCourseSubmit(value: CourseDraft) {
    setErrors({})
    try {
      await saveCourse(value, courseData.id)
      setEditing(false)
      setFeedback({ kind: 'success', message: 'Course saved.' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  async function handleAddTeacher() {
    setRelationError('')
    if (!teacherId) {
      setRelationError('Select an instructor.')
      return
    }
    try {
      await saveCourseTeacher({ course_id: courseData.id, teacher_id: teacherId, course_role: role })
      setTeacherId('')
      setRole('Teacher')
      setFeedback({ kind: 'success', message: 'Instructor assigned.' })
    } catch (error) {
      setRelationError(getErrors(error).form)
    }
  }

  async function handleRoleChange(relationId: string, teacher: Teacher, nextRole: CourseRole) {
    setRelationError('')
    try {
      await saveCourseTeacher({ course_id: courseData.id, teacher_id: teacher.id, course_role: nextRole }, relationId)
      setFeedback({ kind: 'success', message: 'Instructor role updated.' })
    } catch (error) {
      setRelationError(getErrors(error).form)
    }
  }

  async function handleRemoveTeacher(relationId: string) {
    setRelationError('')
    try {
      await removeCourseTeacher(relationId)
      setFeedback({ kind: 'success', message: 'Instructor removed from course.' })
    } catch (error) {
      setRelationError(getErrors(error).form)
    }
  }

  return (
    <section className="page-section">
      <Link className="back-link" to="/courses">← Back to courses</Link>
      <div className="detail-heading"><div><p className="eyebrow">COURSE DETAIL · OVERVIEW</p><div className="detail-title-row"><h1>{courseData.name}</h1><span className={`badge ${courseData.status === 'Active' ? 'badge--active' : courseData.status === 'Archived' ? 'badge--muted' : ''}`}>{courseData.status}</span></div><p className="page-description">{courseData.code} · {semester?.name ?? 'Unknown semester'}{semester?.status === 'Archived' && ' · Archived semester · Read-only'}</p></div>{!readOnly && !editing && <button className="button button--primary" type="button" onClick={() => { setErrors({}); setEditing(true) }}>Edit course</button>}</div>
      <nav className="detail-tabs" aria-label="Course details"><button type="button" className={`detail-tab ${activeTab === 'overview' ? 'detail-tab--active' : ''}`} onClick={() => setActiveTab('overview')}>Overview</button><button type="button" className={`detail-tab ${activeTab === 'sessions' ? 'detail-tab--active' : ''}`} onClick={() => setActiveTab('sessions')}>Sessions <span className="tab-count">{sessions.length}</span></button><button type="button" className={`detail-tab ${activeTab === 'tasks' ? 'detail-tab--active' : ''}`} onClick={() => setActiveTab('tasks')}>Tasks <span className="tab-count">{tasks.length}</span></button><button type="button" className={`detail-tab ${activeTab === 'resources' ? 'detail-tab--active' : ''}`} onClick={() => setActiveTab('resources')}>Resources <span className="tab-count">{resources.length}</span></button></nav>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notification">×</button></div>}
      {editing ? <CourseForm key={courseData.id} course={courseData} semesters={semesters} errors={errors} onCancel={() => setEditing(false)} onSubmit={handleCourseSubmit} /> : activeTab === 'overview' ? <>
        <div className="overview-grid">
          <article className="surface-card overview-card"><div className="card-label">Course overview</div><h2>Course overview</h2><p className="prose">{courseData.understanding || 'No overview yet.'}</p><div className="overview-subgrid"><div><span>Teaching format</span><p>{courseData.teaching_structure || 'Not recorded'}</p></div><div><span>Assessment overview</span><p>{courseData.assessment_overview || 'Not recorded'}</p></div><div><span>My responsibilities</span><p>{courseData.responsibilities || 'Not recorded'}</p></div><div><span>Notes</span><p>{courseData.notes || 'Not recorded'}</p></div></div></article>
          <article className="surface-card overview-card"><div className="card-label">Course links</div><h2>Open source</h2>{courseData.onedrive_url || courseData.moodle_url ? <div className="official-links">{courseData.onedrive_url && <a href={courseData.onedrive_url} target="_blank" rel="noopener noreferrer"><span>OneDrive</span><small>{new URL(courseData.onedrive_url).hostname}</small></a>}{courseData.moodle_url && <a href={courseData.moodle_url} target="_blank" rel="noopener noreferrer"><span>Moodle</span><small>{new URL(courseData.moodle_url).hostname}</small></a>}</div> : <p className="muted-copy">No course links yet.</p>}</article>
        </div>
        <article className="surface-card teacher-panel"><div className="panel-heading"><div><div className="card-label">INSTRUCTORS</div><h2>Teaching team</h2><p>Assign the Coordinator role below to display a course coordinator.</p></div><div className="coordinator-summary"><span>Coordinator</span><strong>{coordinatorRelations.length === 0 ? 'Unassigned' : coordinatorRelations.map((relation) => teacherMap.get(relation.teacher_id)?.name ?? 'Unknown instructor').join(', ')}</strong></div></div>
          {relationError && <p className="field-error" role="alert">{relationError}</p>}
          {readOnly ? <p className="read-only-note">This course is read-only. Teaching assignments cannot be changed.</p> : <div className="teacher-add-row"><label>Instructor<DropdownSelect value={teacherId} onChange={(event) => setTeacherId(event.target.value)}><option value="">Select an active instructor</option>{selectableTeachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}{teacher.is_active ? '' : ' · Inactive'}</option>)}</DropdownSelect></label><label>Role<DropdownSelect value={role} onChange={(event) => setRole(event.target.value as CourseRole)}>{roles.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</DropdownSelect></label><button className="button button--primary" type="button" onClick={() => void handleAddTeacher()}>Assign role</button></div>}
          {relations.length === 0 ? <EmptyState title="No instructors assigned" description="Add an instructor and choose a role. Coordinators also appear in the course list." /> : <div className="relation-list">{relations.map((relation) => { const teacher = teacherMap.get(relation.teacher_id); return <div className="relation-row" key={relation.id}><div><strong>{teacher?.name ?? 'Unknown instructor'}</strong><small>{teacher?.email ?? 'No email address'}{teacher?.is_active === false && ' · Inactive'}</small></div>{readOnly ? <span className="badge">{relation.course_role}</span> : <><DropdownSelect aria-label={`${teacher?.name ?? 'Instructor'} role`} value={relation.course_role} onChange={(event) => teacher && void handleRoleChange(relation.id, teacher, event.target.value as CourseRole)}>{roles.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</DropdownSelect><button className="button button--small button--quiet-danger" type="button" onClick={() => void handleRemoveTeacher(relation.id)}>Remove</button></>}</div> })}</div>}
        </article>
      </> : activeTab === 'sessions' ? <section className="course-sessions-panel"><div className="section-heading"><div><p className="eyebrow">SESSIONS</p><h2>Course sessions</h2><p>Changes here also appear on the calendar.</p></div>{!readOnly && <Link className="button button--primary" to={`/schedule?new=1&courseId=${courseData.id}`}>+ New session</Link>}</div>{sessions.length === 0 ? <EmptyState title="No sessions yet" description="Schedule a session to see it here and on the calendar." action={!readOnly ? <Link className="button button--primary" to={`/schedule?new=1&courseId=${courseData.id}`}>New session</Link> : undefined} /> : <div className="session-list">{sessions.slice().sort((left, right) => (left.start_at ?? '9999').localeCompare(right.start_at ?? '9999')).map((session) => <SessionListItem key={session.id} session={session} course={courseData} semester={semester} now={now} />)}</div>}</section> : activeTab === 'tasks' ? <section className="course-sessions-panel"><div className="section-heading"><div><p className="eyebrow">TASKS</p><h2>Course tasks</h2><p>Track tasks for this course and open a task to see its history.</p></div>{!readOnly && <Link className="button button--primary" to={`/tasks?new=1&courseId=${courseData.id}`}>+ New task</Link>}</div>{tasks.length === 0 ? <EmptyState title="No course tasks yet" description="Add a task to track your next action or a reply you need." action={!readOnly ? <Link className="button button--primary" to={`/tasks?new=1&courseId=${courseData.id}`}>New task</Link> : undefined} /> : <div className="task-list">{tasks.slice().sort((left, right) => (left.due_at ?? '9999').localeCompare(right.due_at ?? '9999')).map((task) => <TaskListItem key={task.id} task={task} course={courseData} now={now} />)}</div>}</section> : <section className="course-sessions-panel"><div className="section-heading"><div><p className="eyebrow">RESOURCES</p><h2>Course resources</h2><p>Links and review statuses also appear in Resources.</p></div>{!readOnly && <Link className="button button--primary" to={`/resources?new=1&courseId=${courseData.id}`}>+ New resource</Link>}</div>{resources.length === 0 ? <EmptyState title="No resources yet" description="Add a OneDrive folder, Moodle page or another course link." action={!readOnly ? <Link className="button button--primary" to={`/resources?new=1&courseId=${courseData.id}`}>New resource</Link> : undefined} /> : <div className="resource-list">{resources.map((resource) => <ResourceListItem key={resource.id} resource={resource} course={courseData} readOnly={readOnly} />)}</div>}</section>}
    </section>
  )
}
