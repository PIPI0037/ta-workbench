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
  return { form: error instanceof Error ? error.message : '保存失败，请稍后重试' }
}

const roles: Array<{ value: CourseRole; label: string }> = [
  { value: 'Coordinator', label: 'Coordinator' },
  { value: 'Teacher', label: 'Teacher' },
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
      setFeedback({ kind: 'success', message: '课程已保存。' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  async function handleAddTeacher() {
    setRelationError('')
    if (!teacherId) {
      setRelationError('请选择教师')
      return
    }
    try {
      await saveCourseTeacher({ course_id: courseData.id, teacher_id: teacherId, course_role: role })
      setTeacherId('')
      setRole('Teacher')
      setFeedback({ kind: 'success', message: '课程教师关联已添加。' })
    } catch (error) {
      setRelationError(getErrors(error).form)
    }
  }

  async function handleRoleChange(relationId: string, teacher: Teacher, nextRole: CourseRole) {
    setRelationError('')
    try {
      await saveCourseTeacher({ course_id: courseData.id, teacher_id: teacher.id, course_role: nextRole }, relationId)
      setFeedback({ kind: 'success', message: '教师角色已更新。' })
    } catch (error) {
      setRelationError(getErrors(error).form)
    }
  }

  async function handleRemoveTeacher(relationId: string) {
    setRelationError('')
    try {
      await removeCourseTeacher(relationId)
      setFeedback({ kind: 'success', message: '课程教师关联已移除。' })
    } catch (error) {
      setRelationError(getErrors(error).form)
    }
  }

  return (
    <section className="page-section">
      <Link className="back-link" to="/courses">← 返回课程</Link>
      <div className="detail-heading"><div><p className="eyebrow">COURSE DETAIL · OVERVIEW</p><div className="detail-title-row"><h1>{courseData.name}</h1><span className={`badge ${courseData.status === 'Active' ? 'badge--active' : courseData.status === 'Archived' ? 'badge--muted' : ''}`}>{courseData.status}</span></div><p className="page-description">{courseData.code} · {semester?.name ?? '未知学期'}{semester?.status === 'Archived' && ' · 学期已归档，当前只读'}</p></div>{!readOnly && !editing && <button className="button button--primary" type="button" onClick={() => { setErrors({}); setEditing(true) }}>编辑课程</button>}</div>
      <nav className="detail-tabs" aria-label="课程详情标签"><button type="button" className={`detail-tab ${activeTab === 'overview' ? 'detail-tab--active' : ''}`} onClick={() => setActiveTab('overview')}>Overview</button><button type="button" className={`detail-tab ${activeTab === 'sessions' ? 'detail-tab--active' : ''}`} onClick={() => setActiveTab('sessions')}>Sessions <span className="tab-count">{sessions.length}</span></button><button type="button" className={`detail-tab ${activeTab === 'tasks' ? 'detail-tab--active' : ''}`} onClick={() => setActiveTab('tasks')}>Tasks <span className="tab-count">{tasks.length}</span></button><button type="button" className={`detail-tab ${activeTab === 'resources' ? 'detail-tab--active' : ''}`} onClick={() => setActiveTab('resources')}>Resources <span className="tab-count">{resources.length}</span></button></nav>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="关闭提示">×</button></div>}
      {editing ? <CourseForm key={courseData.id} course={courseData} semesters={semesters} errors={errors} onCancel={() => setEditing(false)} onSubmit={handleCourseSubmit} /> : activeTab === 'overview' ? <>
        <div className="overview-grid">
          <article className="surface-card overview-card"><div className="card-label">课程理解</div><h2>教学上下文</h2><p className="prose">{courseData.understanding || '还没有记录课程理解。'}</p><div className="overview-subgrid"><div><span>教学结构</span><p>{courseData.teaching_structure || '未记录'}</p></div><div><span>考核概览</span><p>{courseData.assessment_overview || '未记录'}</p></div><div><span>本人职责</span><p>{courseData.responsibilities || '未记录'}</p></div><div><span>注意事项</span><p>{courseData.notes || '未记录'}</p></div></div></article>
          <article className="surface-card overview-card"><div className="card-label">正式入口</div><h2>回到来源</h2>{courseData.onedrive_url || courseData.moodle_url ? <div className="official-links">{courseData.onedrive_url && <a href={courseData.onedrive_url} target="_blank" rel="noopener noreferrer"><span>OneDrive</span><small>{new URL(courseData.onedrive_url).hostname}</small></a>}{courseData.moodle_url && <a href={courseData.moodle_url} target="_blank" rel="noopener noreferrer"><span>Moodle</span><small>{new URL(courseData.moodle_url).hostname}</small></a>}</div> : <p className="muted-copy">还没有登记正式课程入口。</p>}</article>
        </div>
        <article className="surface-card teacher-panel"><div className="panel-heading"><div><div className="card-label">COURSE TEACHERS</div><h2>课程教师</h2><p>Coordinator 只从下方关联派生，不在 Course 中重复保存。</p></div><div className="coordinator-summary"><span>Coordinator</span><strong>{coordinatorRelations.length === 0 ? '未分配' : coordinatorRelations.map((relation) => teacherMap.get(relation.teacher_id)?.name ?? '未知教师').join('、')}</strong></div></div>
          {relationError && <p className="field-error" role="alert">{relationError}</p>}
          {readOnly ? <p className="read-only-note">当前课程只读，无法修改教师关联。</p> : <div className="teacher-add-row"><label>教师<DropdownSelect value={teacherId} onChange={(event) => setTeacherId(event.target.value)}><option value="">选择启用中的教师</option>{selectableTeachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}{teacher.is_active ? '' : ' · 已停用'}</option>)}</DropdownSelect></label><label>角色<DropdownSelect value={role} onChange={(event) => setRole(event.target.value as CourseRole)}>{roles.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</DropdownSelect></label><button className="button button--primary" type="button" onClick={() => void handleAddTeacher()}>添加关联</button></div>}
          {relations.length === 0 ? <EmptyState title="还没有课程教师" description="添加 Coordinator 或合作教师，课程列表会自动显示 Coordinator。" /> : <div className="relation-list">{relations.map((relation) => { const teacher = teacherMap.get(relation.teacher_id); return <div className="relation-row" key={relation.id}><div><strong>{teacher?.name ?? '未知教师'}</strong><small>{teacher?.email ?? '未填写邮箱'}{teacher?.is_active === false && ' · 已停用'}</small></div>{readOnly ? <span className="badge">{relation.course_role}</span> : <><DropdownSelect aria-label={`${teacher?.name ?? '教师'}角色`} value={relation.course_role} onChange={(event) => teacher && void handleRoleChange(relation.id, teacher, event.target.value as CourseRole)}>{roles.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</DropdownSelect><button className="button button--small button--quiet-danger" type="button" onClick={() => void handleRemoveTeacher(relation.id)}>移除</button></>}</div> })}</div>}
        </article>
      </> : activeTab === 'sessions' ? <section className="course-sessions-panel"><div className="section-heading"><div><p className="eyebrow">SESSIONS</p><h2>课程活动</h2><p>同一条 Session 会同时出现在课程详情与周日程中。</p></div>{!readOnly && <Link className="button button--primary" to={`/schedule?new=1&courseId=${courseData.id}`}>＋ 新建活动</Link>}</div>{sessions.length === 0 ? <EmptyState title="还没有课程活动" description="添加第一条教学活动后，它会出现在课程详情和周日程中。" action={!readOnly ? <Link className="button button--primary" to={`/schedule?new=1&courseId=${courseData.id}`}>新建活动</Link> : undefined} /> : <div className="session-list">{sessions.slice().sort((left, right) => (left.start_at ?? '9999').localeCompare(right.start_at ?? '9999')).map((session) => <SessionListItem key={session.id} session={session} course={courseData} semester={semester} now={now} />)}</div>}</section> : activeTab === 'tasks' ? <section className="course-sessions-panel"><div className="section-heading"><div><p className="eyebrow">TASKS</p><h2>课程任务</h2><p>与课程关联的 Task 会在任务列表和任务时间线中保持一致。</p></div>{!readOnly && <Link className="button button--primary" to={`/tasks?new=1&courseId=${courseData.id}`}>＋ 新建任务</Link>}</div>{tasks.length === 0 ? <EmptyState title="还没有课程任务" description="添加第一条课程任务，开始记录下一步和等待事项。" action={!readOnly ? <Link className="button button--primary" to={`/tasks?new=1&courseId=${courseData.id}`}>新建任务</Link> : undefined} /> : <div className="task-list">{tasks.slice().sort((left, right) => (left.due_at ?? '9999').localeCompare(right.due_at ?? '9999')).map((task) => <TaskListItem key={task.id} task={task} course={courseData} now={now} />)}</div>}</section> : <section className="course-sessions-panel"><div className="section-heading"><div><p className="eyebrow">RESOURCES</p><h2>课程资源</h2><p>登记正式来源入口，复核状态与全局资源列表保持一致。</p></div>{!readOnly && <Link className="button button--primary" to={`/resources?new=1&courseId=${courseData.id}`}>＋ 新建资源</Link>}</div>{resources.length === 0 ? <EmptyState title="还没有课程资源" description="从这里登记课程的 OneDrive、Moodle 或其他正式来源。" action={!readOnly ? <Link className="button button--primary" to={`/resources?new=1&courseId=${courseData.id}`}>新建资源</Link> : undefined} /> : <div className="resource-list">{resources.map((resource) => <ResourceListItem key={resource.id} resource={resource} course={courseData} readOnly={readOnly} />)}</div>}</section>}
    </section>
  )
}
