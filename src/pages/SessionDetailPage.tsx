import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ZodError } from 'zod'
import { SessionForm } from '../components/SessionForm'
import { NotFound } from '../components/NotFound'
import { EmptyState } from '../components/EmptyState'
import { TaskListItem } from '../components/TaskListItem'
import { ResourceListItem } from '../components/ResourceListItem'
import { db } from '../db'
import { formatDateTime, displayWeekNumber } from '../lib/date'
import { deleteSession, saveSession, type SessionInput } from '../lib/session'
import type { Resource, Task } from '../types'

type FieldErrors = Record<string, string>
type Feedback = { kind: 'success' | 'error'; message: string }

function getErrors(error: unknown): FieldErrors {
  if (error instanceof ZodError) return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message]))
  return { form: error instanceof Error ? error.message : '保存失败，请稍后重试' }
}

export function SessionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const session = useLiveQuery(() => id ? db.sessions.get(id) : undefined, [id], null)
  const courses = useLiveQuery(() => db.courses.orderBy('name').toArray(), [], []) ?? []
  const semesters = useLiveQuery(() => db.semesters.toArray(), [], []) ?? []
  const tasks = useLiveQuery((): Promise<Task[]> => id ? db.tasks.toCollection().filter((task) => task.session_id === id).toArray() : Promise.resolve([] as Task[]), [id]) ?? []
  const resources = useLiveQuery((): Promise<Resource[]> => id ? db.resources.toCollection().filter((resource) => resource.session_id === id).toArray() : Promise.resolve([] as Resource[]), [id]) ?? []
  const [editing, setEditing] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  if (session === null) return <section className="page-section"><p className="page-description">正在加载活动…</p></section>
  if (!session) return <NotFound />
  const sessionData = session
  const course = courses.find((item) => item.id === sessionData.course_id)
  const semester = semesters.find((item) => item.id === course?.semester_id)
  const readOnly = course?.status === 'Archived' || semester?.status === 'Archived'
  const weekNumber = displayWeekNumber(sessionData.week_number_override, semester?.teaching_start_date, sessionData.start_at)
  const now = new Date()

  async function handleSubmit(value: SessionInput) {
    setErrors({})
    try {
      await saveSession(value, sessionData.id)
      setEditing(false)
      setFeedback({ kind: 'success', message: '教学活动已保存。' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  async function handleDelete() {
    if (!window.confirm('确定删除这条教学活动吗？删除后不可恢复。')) return
    setErrors({})
    try {
      await deleteSession(sessionData.id)
      navigate('/schedule')
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : '删除失败，请稍后重试' })
    }
  }

  return (
    <section className="page-section">
      <Link className="back-link" to="/schedule">← 返回日程</Link>
      <div className="detail-heading"><div><p className="eyebrow">SESSION DETAIL</p><div className="detail-title-row"><h1>{sessionData.topic}</h1><span className={`badge ${sessionData.status === 'Confirmed' ? 'badge--active' : sessionData.status === 'Cancelled' ? 'badge--muted' : ''}`}>{sessionData.status}</span></div><p className="page-description">{course ? `${course.code} · ${course.name}` : '未知课程'} · {sessionData.activity_type}</p></div>{!readOnly && !editing && <div className="detail-heading__actions"><button className="button button--primary" type="button" onClick={() => { setErrors({}); setEditing(true) }}>编辑活动</button><button className="button button--quiet-danger" type="button" onClick={() => void handleDelete()}>删除活动</button></div>}</div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="关闭提示">×</button></div>}
      {editing ? <SessionForm key={sessionData.id} session={sessionData} courses={courses} errors={errors} onCancel={() => setEditing(false)} onSubmit={handleSubmit} /> : <>
        <div className="session-detail-grid"><article className="surface-card overview-card"><div className="card-label">SCHEDULE</div><h2>活动信息</h2><dl className="detail-dl"><div><dt>开始</dt><dd>{formatDateTime(sessionData.start_at)}</dd></div><div><dt>结束</dt><dd>{formatDateTime(sessionData.end_at)}</dd></div><div><dt>TA 到场</dt><dd>{formatDateTime(sessionData.ta_arrival_at)}</dd></div><div><dt>场地</dt><dd>{sessionData.venue ?? '未设置'}</dd></div><div><dt>线上链接</dt><dd>{sessionData.online_url ? <a href={sessionData.online_url} target="_blank" rel="noopener noreferrer">打开线上入口</a> : '未设置'}</dd></div><div><dt>教学周</dt><dd>{weekNumber ? `Week ${weekNumber}` : '未排周次'}</dd></div></dl></article><article className="surface-card overview-card"><div className="card-label">CHANGE TRACKING</div><h2>最近一次变更</h2>{sessionData.last_change_at ? <><p className="prose">{sessionData.change_note || '未记录变更说明。'}</p><dl className="detail-dl"><div><dt>变更时间</dt><dd>{formatDateTime(sessionData.last_change_at)}</dd></div>{sessionData.previous_start_at && <div><dt>旧时间</dt><dd>{formatDateTime(sessionData.previous_start_at)}</dd></div>}{sessionData.previous_venue && <div><dt>旧场地</dt><dd>{sessionData.previous_venue}</dd></div>}{sessionData.previous_status && <div><dt>旧状态</dt><dd>{sessionData.previous_status}</dd></div>}</dl></> : <p className="muted-copy">这条活动还没有时间、场地或状态变更记录。</p>}</article></div>
        <article className="surface-card related-tasks-panel"><div className="section-heading"><div><p className="eyebrow">RELATED TASKS</p><h2>关联任务</h2><p>与该 Session 关联的任务会同时出现在任务列表中。</p></div>{!readOnly && <Link className="button button--primary" to={`/tasks?new=1&sessionId=${sessionData.id}`}>＋ 新建任务</Link>}</div>{tasks.length === 0 ? <EmptyState title="还没有关联任务" description="可以从这里建立一个跟进活动的任务。" action={!readOnly ? <Link className="button button--primary" to={`/tasks?new=1&sessionId=${sessionData.id}`}>新建任务</Link> : undefined} /> : <div className="task-list">{tasks.map((task) => <TaskListItem key={task.id} task={task} course={course} now={now} />)}</div>}</article>
        <article className="surface-card related-resources-panel"><div className="section-heading"><div><p className="eyebrow">RELATED RESOURCES</p><h2>关联资源</h2><p>从这里回到该活动对应的正式来源。</p></div>{!readOnly && <Link className="button button--primary" to={`/resources?new=1&sessionId=${sessionData.id}`}>＋ 新建资源</Link>}</div>{resources.length === 0 ? <EmptyState title="还没有关联资源" description="可以登记本次活动使用的正式资料入口。" action={!readOnly ? <Link className="button button--primary" to={`/resources?new=1&sessionId=${sessionData.id}`}>新建资源</Link> : undefined} /> : <div className="resource-list">{resources.map((resource) => <ResourceListItem key={resource.id} resource={resource} course={course} readOnly={readOnly} />)}</div>}</article>
        {readOnly && <p className="read-only-note">该活动属于归档课程或归档学期，当前只读。恢复上级上下文后才可编辑。</p>}
      </>}
    </section>
  )
}
