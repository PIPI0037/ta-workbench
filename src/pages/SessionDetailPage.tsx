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
  return { form: error instanceof Error ? error.message : 'Could not save changes. Try again.' }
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

  if (session === null) return <section className="page-section"><p className="page-description">Loading session…</p></section>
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
      setFeedback({ kind: 'success', message: 'Session saved.' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  async function handleDelete() {
    if (!window.confirm('Delete this session? This action cannot be undone.')) return
    setErrors({})
    try {
      await deleteSession(sessionData.id)
      navigate('/schedule')
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : 'Could not delete the session. Try again.' })
    }
  }

  return (
    <section className="page-section">
      <Link className="back-link" to="/schedule">← Back to schedule</Link>
      <div className="detail-heading"><div><p className="eyebrow">SESSION DETAIL</p><div className="detail-title-row"><h1>{sessionData.topic}</h1><span className={`badge ${sessionData.status === 'Confirmed' ? 'badge--active' : sessionData.status === 'Cancelled' ? 'badge--muted' : ''}`}>{sessionData.status}</span></div><p className="page-description">{course ? `${course.code} · ${course.name}` : 'Unknown course'} · {sessionData.activity_type}</p></div>{!readOnly && !editing && <div className="detail-heading__actions"><button className="button button--primary" type="button" onClick={() => { setErrors({}); setEditing(true) }}>Edit session</button><button className="button button--quiet-danger" type="button" onClick={() => void handleDelete()}>Delete session</button></div>}</div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notification">×</button></div>}
      {editing ? <SessionForm key={sessionData.id} session={sessionData} courses={courses} errors={errors} onCancel={() => setEditing(false)} onSubmit={handleSubmit} /> : <>
        <div className="session-detail-grid"><article className="surface-card overview-card"><div className="card-label">SCHEDULE</div><h2>Session details</h2><dl className="detail-dl"><div><dt>Start</dt><dd>{formatDateTime(sessionData.start_at)}</dd></div><div><dt>End</dt><dd>{formatDateTime(sessionData.end_at)}</dd></div><div><dt>TA arrival</dt><dd>{formatDateTime(sessionData.ta_arrival_at)}</dd></div><div><dt>Venue</dt><dd>{sessionData.venue ?? 'Not set'}</dd></div><div><dt>Meeting link</dt><dd>{sessionData.online_url ? <a href={sessionData.online_url} target="_blank" rel="noopener noreferrer">Join online</a> : 'Not set'}</dd></div><div><dt>Teaching week</dt><dd>{weekNumber ? `Week ${weekNumber}` : 'Week not set'}</dd></div></dl></article><article className="surface-card overview-card"><div className="card-label">CHANGE TRACKING</div><h2>Latest change</h2>{sessionData.last_change_at ? <><p className="prose">{sessionData.change_note || 'No reason recorded.'}</p><dl className="detail-dl"><div><dt>Changed on</dt><dd>{formatDateTime(sessionData.last_change_at)}</dd></div>{sessionData.previous_start_at && <div><dt>Previous time</dt><dd>{formatDateTime(sessionData.previous_start_at)}</dd></div>}{sessionData.previous_venue && <div><dt>Previous venue</dt><dd>{sessionData.previous_venue}</dd></div>}{sessionData.previous_status && <div><dt>Previous status</dt><dd>{sessionData.previous_status}</dd></div>}</dl></> : <p className="muted-copy">No changes to the time, venue or status yet.</p>}</article></div>
        <article className="surface-card related-tasks-panel"><div className="section-heading"><div><p className="eyebrow">RELATED TASKS</p><h2>Linked tasks</h2><p>Tasks for this session also appear in Tasks.</p></div>{!readOnly && <Link className="button button--primary" to={`/tasks?new=1&sessionId=${sessionData.id}`}>+ New task</Link>}</div>{tasks.length === 0 ? <EmptyState title="No linked tasks" description="Create a task to follow up on this session." action={!readOnly ? <Link className="button button--primary" to={`/tasks?new=1&sessionId=${sessionData.id}`}>New task</Link> : undefined} /> : <div className="task-list">{tasks.map((task) => <TaskListItem key={task.id} task={task} course={course} now={now} />)}</div>}</article>
        <article className="surface-card related-resources-panel"><div className="section-heading"><div><p className="eyebrow">RELATED RESOURCES</p><h2>Linked resources</h2><p>Open the materials for this session.</p></div>{!readOnly && <Link className="button button--primary" to={`/resources?new=1&sessionId=${sessionData.id}`}>+ New resource</Link>}</div>{resources.length === 0 ? <EmptyState title="No linked resources" description="Add a link to the materials for this session." action={!readOnly ? <Link className="button button--primary" to={`/resources?new=1&sessionId=${sessionData.id}`}>New resource</Link> : undefined} /> : <div className="resource-list">{resources.map((resource) => <ResourceListItem key={resource.id} resource={resource} course={course} readOnly={readOnly} />)}</div>}</article>
        {readOnly && <p className="read-only-note">This session is read-only. Restore the archived course or semester to edit it.</p>}
      </>}
    </section>
  )
}
