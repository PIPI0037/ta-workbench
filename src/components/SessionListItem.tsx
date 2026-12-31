import { Link } from 'react-router-dom'
import { displayWeekNumber, formatDateTime, isPastConfirmed } from '../lib/date'
import type { Course, Semester, Session } from '../types'
import type { ScheduleItem } from '../lib/schedule'

const statusLabels: Record<Session['status'], string> = {
  Tentative: 'Tentative', Confirmed: 'Confirmed', Completed: 'Completed', Cancelled: 'Cancelled',
}

export function SessionListItem({ session, course, semester, now }: { session: ScheduleItem; course?: Course; semester?: Semester; now: Date }) {
  if (session.taskId) {
    return <Link className={`session-list-item ${session.status === 'Cancelled' ? 'session-list-item--cancelled' : ''}`} to={`/tasks/${session.taskId}`}>
      <div className="session-list-item__date"><strong>{formatDateTime(session.start_at)}</strong></div>
      <div className="session-list-item__main">
        <div className="session-list-item__title"><h3>{session.topic}</h3><span className="category-label category-label--activity-assignment">Assignment</span></div>
        <p>{course ? `${course.code} · ${course.name}` : 'General admin'}</p>
      </div>
      <div className="session-list-item__meta">{session.status === 'Confirmed' ? 'Submission due' : session.status}</div>
    </Link>
  }
  const pastConfirmed = isPastConfirmed(session, now)
  const weekNumber = displayWeekNumber(session.week_number_override, semester?.teaching_start_date, session.start_at)
  return (
    <Link className={`session-list-item ${session.status === 'Cancelled' ? 'session-list-item--cancelled' : ''}`} to={`/sessions/${session.id}`}>
      <div className="session-list-item__date"><strong>{session.start_at ? formatDateTime(session.start_at) : 'Unscheduled'}</strong>{session.end_at && <small>to {formatDateTime(session.end_at)}</small>}</div>
      <div className="session-list-item__main"><div className="session-list-item__title"><h3>{session.topic}</h3><span className={`badge ${session.status === 'Confirmed' ? 'badge--active' : session.status === 'Cancelled' ? 'badge--muted' : ''}`}>{statusLabels[session.status]}</span>{pastConfirmed && <span className="badge badge--warning">Past session · Check status</span>}{session.last_change_at && <span className="badge badge--changed">Changed</span>}</div><p>{course ? `${course.code} · ${course.name}` : 'Unknown course'} · {session.activity_type}</p></div>
      <div className="session-list-item__meta"><span>{session.venue ?? (session.online_url ? 'Online session' : 'No venue')}</span><span>{weekNumber ? `Week ${weekNumber}` : 'Week not set'}</span></div>
    </Link>
  )
}
