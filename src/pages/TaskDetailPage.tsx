import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router-dom'
import { ZodError } from 'zod'
import { EmptyState } from '../components/EmptyState'
import { NotFound } from '../components/NotFound'
import { TaskForm } from '../components/TaskForm'
import { TaskProgressForm } from '../components/TaskProgressForm'
import { ResourceListItem } from '../components/ResourceListItem'
import { db } from '../db'
import { formatDateTime } from '../lib/date'
import { categorySlug, normaliseTaskCategory, taskCategoryLabel } from '../lib/category'
import { saveProgress, saveTask, type ProgressInput, type TaskInput } from '../lib/task'
import type { Course, Resource, Semester, Session, TaskUpdate, Teacher } from '../types'

type FieldErrors = Record<string, string>
type Feedback = { kind: 'success' | 'error'; message: string }
const EMPTY_COURSES: Course[] = []
const EMPTY_SESSIONS: Session[] = []
const EMPTY_SEMESTERS: Semester[] = []
const EMPTY_TEACHERS: Teacher[] = []
const EMPTY_UPDATES: TaskUpdate[] = []

function getErrors(error: unknown): FieldErrors {
  if (error instanceof ZodError) return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message]))
  return { form: error instanceof Error ? error.message : '保存失败，请稍后重试' }
}

export function TaskDetailPage() {
  const { id } = useParams()
  const task = useLiveQuery(() => id ? db.tasks.get(id) : undefined, [id], null)
  const courses = useLiveQuery(() => db.courses.orderBy('name').toArray(), [], EMPTY_COURSES) ?? EMPTY_COURSES
  const sessions = useLiveQuery(() => db.sessions.toArray(), [], EMPTY_SESSIONS) ?? EMPTY_SESSIONS
  const semesters = useLiveQuery(() => db.semesters.toArray(), [], EMPTY_SEMESTERS) ?? EMPTY_SEMESTERS
  const teachers = useLiveQuery(() => db.teachers.orderBy('name').toArray(), [], EMPTY_TEACHERS) ?? EMPTY_TEACHERS
  const updates = useLiveQuery((): Promise<TaskUpdate[]> => id ? db.task_updates.where('task_id').equals(id).toArray().then((items) => items.sort((left, right) => right.created_at.localeCompare(left.created_at))) : Promise.resolve([] as TaskUpdate[]), [id]) ?? EMPTY_UPDATES
  const resources = useLiveQuery((): Promise<Resource[]> => id ? db.resources.toCollection().filter((resource) => resource.task_id === id).toArray() : Promise.resolve([] as Resource[]), [id]) ?? []
  const [editing, setEditing] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  if (task === null) return <section className="page-section"><p className="page-description">正在加载任务…</p></section>
  if (!task) return <NotFound />
  const taskData = task
  const course = courses.find((item) => item.id === taskData.course_id)
  const session = sessions.find((item) => item.id === taskData.session_id)
  const semester = semesters.find((item) => item.id === taskData.semester_id)
  const teacher = teachers.find((item) => item.id === taskData.teacher_id)
  const readOnly = semester?.status === 'Archived' || course?.status === 'Archived'

  async function handleTaskSubmit(value: TaskInput) {
    setErrors({})
    try {
      await saveTask(value, taskData.id)
      setEditing(false)
      setFeedback({ kind: 'success', message: '任务已保存。' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  async function handleProgressSubmit(value: ProgressInput) {
    setErrors({})
    try {
      await saveProgress(value)
      setFeedback({ kind: 'success', message: '进展已保存，并已追加时间线记录。' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  return <section className="page-section"><Link className="back-link" to="/tasks">← 返回任务</Link><div className="detail-heading"><div><p className="eyebrow">TASK DETAIL</p><div className="detail-title-row"><h1>{taskData.title}</h1><span className={`category-label category-label--${categorySlug(normaliseTaskCategory(taskData.category))}`}>{taskCategoryLabel(taskData.category)}</span><span className={`badge ${taskData.status === 'Completed' ? 'badge--active' : taskData.status === 'Waiting' ? 'badge--warning' : taskData.status === 'Cancelled' ? 'badge--muted' : ''}`}>{taskData.status}</span><span className={`badge badge--priority-${taskData.priority.toLowerCase()}`}>{taskData.priority}</span></div><p className="page-description">{course ? `${course.code} · ${course.name}` : '综合事务'}{session ? ` · ${session.topic}` : ''}</p></div>{!readOnly && !editing && <button className="button button--primary" type="button" onClick={() => { setErrors({}); setEditing(true) }}>编辑任务</button>}</div>{feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="关闭提示">×</button></div>}{editing ? <TaskForm key={taskData.id} task={taskData} semesters={semesters} courses={courses} sessions={sessions} teachers={teachers} errors={errors} onCancel={() => setEditing(false)} onSubmit={handleTaskSubmit} /> : <><div className="task-detail-grid"><article className="surface-card overview-card"><div className="card-label">CURRENT EXECUTION</div><h2>当前执行信息</h2><dl className="detail-dl"><div><dt>学期</dt><dd>{semester?.name ?? '未知学期'}</dd></div><div><dt>截止</dt><dd>{taskData.due_at ? formatDateTime(taskData.due_at) : '未设置'}</dd></div><div><dt>下一步</dt><dd>{taskData.next_action ?? '未设置'}</dd></div><div><dt>当前进展</dt><dd>{taskData.current_progress ?? '未记录'}</dd></div><div><dt>等待对象</dt><dd>{taskData.waiting_for ?? '未设置'}</dd></div><div><dt>跟进时间</dt><dd>{taskData.follow_up_at ? formatDateTime(taskData.follow_up_at) : '未设置'}</dd></div><div><dt>相关教师</dt><dd>{teacher?.name ?? '未指定'}</dd></div>{taskData.completed_at && <div><dt>完成时间</dt><dd>{formatDateTime(taskData.completed_at)}</dd></div>}</dl></article><article className="surface-card overview-card"><div className="card-label">TASK UPDATES</div><h2>进展时间线</h2>{updates.length === 0 ? <EmptyState title="还没有进展记录" description="保存第一条进展后，状态和下一步会与历史快照一起保存。" /> : <div className="task-timeline">{updates.map((update) => <div className="timeline-item" key={update.id}><div className="timeline-item__dot" aria-hidden="true" /><div><div className="timeline-item__heading"><strong>{update.update_type}</strong><time>{formatDateTime(update.created_at)}</time></div><p>{update.body}</p>{(update.status_after || update.next_action_after) && <small>{update.status_after && `状态：${update.status_after}`}{update.next_action_after && ` · 下一步：${update.next_action_after}`}</small>}</div></div>)}</div>}</article></div><article className="surface-card related-resources-panel"><div className="section-heading"><div><p className="eyebrow">RELATED RESOURCES</p><h2>关联资源</h2><p>从这里回到该任务对应的正式来源。</p></div>{!readOnly && <Link className="button button--primary" to={`/resources?new=1&taskId=${taskData.id}`}>＋ 新建资源</Link>}</div>{resources.length === 0 ? <EmptyState title="还没有关联资源" description="可以登记该任务使用的正式资料入口。" action={!readOnly ? <Link className="button button--primary" to={`/resources?new=1&taskId=${taskData.id}`}>新建资源</Link> : undefined} /> : <div className="resource-list">{resources.map((resource) => <ResourceListItem key={resource.id} resource={resource} course={course} readOnly={readOnly} />)}</div>}</article>{!readOnly && <TaskProgressForm task={taskData} errors={errors} onSubmit={handleProgressSubmit} />}{readOnly && <p className="read-only-note">该任务属于归档学期或归档课程，当前只读。</p>}</>}</section>
}
