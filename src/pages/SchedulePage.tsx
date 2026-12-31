import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { ZodError } from 'zod'
import { EmptyState } from '../components/EmptyState'
import { DropdownSelect } from '../components/DropdownSelect'
import { SessionForm } from '../components/SessionForm'
import { SessionListItem } from '../components/SessionListItem'
import { db } from '../db'
import { categorySlug, sessionActivityTypes } from '../lib/category'
import { addCalendarDays, calendarDateFromKey, calendarDateKey, compareDeadlines, dateKeyInHongKong, isDateOnly, formatCalendarDay, formatCalendarMonth, formatTime, monthCalendarDates, weekCalendarDates } from '../lib/date'
import { scheduleItems, type ScheduleItem } from '../lib/schedule'
import { isUnconfirmed } from '../lib/dashboard'
import { saveSession, type SessionInput } from '../lib/session'
import type { Course, Semester, Session, Task } from '../types'

type FieldErrors = Record<string, string>
type Feedback = { kind: 'success' | 'error'; message: string }
type ScheduleView = 'week' | 'month' | 'list'
const EMPTY_SEMESTERS: Semester[] = []
const EMPTY_COURSES: Course[] = []
const EMPTY_SESSIONS: Session[] = []
const EMPTY_TASKS: Task[] = []
const scheduleTypes = [...sessionActivityTypes, 'Assignment']

function getErrors(error: unknown): FieldErrors {
  if (error instanceof ZodError) return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message]))
  return { form: error instanceof Error ? error.message : 'Could not save changes. Try again.' }
}

function moveMonth(value: Date, amount: number) {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + amount, 1))
}

function CalendarDay({ date, month, sessions, courseMap, onAdd }: { date: Date; month?: number; sessions: ScheduleItem[]; courseMap: Map<string, Course>; onAdd: (date: string) => void }) {
  const dateKey = calendarDateKey(date)
  const isOutsideMonth = month !== undefined && date.getUTCMonth() !== month
  return (
    <section className={`calendar-day ${isOutsideMonth ? 'calendar-day--outside' : ''}`} data-date={dateKey}>
      <header className="calendar-day__header">
        <div><strong>{date.getUTCDate()}</strong><span>{formatCalendarDay(date).split(' ').at(-1)}</span></div>
        <button className="calendar-day__add" type="button" onClick={() => onAdd(dateKey)} aria-label={`Add session on ${dateKey}`}>+</button>
      </header>
      <div className="calendar-day__sessions">
        {sessions.length === 0 ? <span className="calendar-day__empty">No sessions</span> : sessions.map((session) => {
          const course = courseMap.get(session.course_id)
          const type = session.activity_type || 'Other'
          return <Link className={`calendar-session calendar-session--${session.status.toLowerCase()} calendar-session--activity-${categorySlug(type)}`} to={session.taskId ? `/tasks/${session.taskId}` : `/sessions/${session.id}`} key={session.id}>
            <span className="calendar-session__time">{isDateOnly(session.start_at) ? 'Submission due' : session.start_at ? formatTime(session.start_at) : 'Unscheduled'}</span>
            <strong>{session.topic}</strong>
            <small><span className={`calendar-session__category category-label category-label--activity-${categorySlug(type)}`}>{type}</span> · {course?.code ?? 'General admin'}{!session.taskId && ` · ${session.venue ?? (session.online_url ? 'Online session' : 'No venue')}`}</small>
          </Link>
        })}
      </div>
    </section>
  )
}

function CalendarView({ view, anchorDate, sessions, courseMap, onAdd }: { view: 'week' | 'month'; anchorDate: Date; sessions: Map<string, ScheduleItem[]>; courseMap: Map<string, Course>; onAdd: (date: string) => void }) {
  const dates = view === 'week' ? weekCalendarDates(anchorDate) : monthCalendarDates(anchorDate)
  const month = view === 'month' ? anchorDate.getUTCMonth() : undefined
  return (
    <div className={`calendar-shell calendar-shell--${view}`}>
      <div className="calendar-weekdays" aria-hidden="true">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <span key={day}>{day}</span>)}</div>
      <div className="calendar-grid">
        {dates.map((date) => <CalendarDay date={date} month={month} sessions={sessions.get(calendarDateKey(date)) ?? []} courseMap={courseMap} onAdd={onAdd} key={calendarDateKey(date)} />)}
      </div>
    </div>
  )
}

export function SchedulePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const semesters = useLiveQuery(() => db.semesters.toArray(), [], EMPTY_SEMESTERS) ?? EMPTY_SEMESTERS
  const courses = useLiveQuery(() => db.courses.orderBy('name').toArray(), [], EMPTY_COURSES) ?? EMPTY_COURSES
  const sessions = useLiveQuery(() => db.sessions.toArray(), [], EMPTY_SESSIONS) ?? EMPTY_SESSIONS
  const tasks = useLiveQuery(() => db.tasks.filter((task) => Boolean(task.show_on_schedule)).toArray(), [], EMPTY_TASKS) ?? EMPTY_TASKS
  const currentSemester = useLiveQuery(() => db.semesters.toCollection().filter((semester) => semester.is_current).first(), [], undefined)
  const [view, setView] = useState<ScheduleView>(searchParams.get('view') === 'list' ? 'list' : 'week')
  const [anchorDate, setAnchorDate] = useState<Date | undefined>()
  const [semesterScope, setSemesterScope] = useState(searchParams.get('semester') ?? 'current')
  const [courseFilter, setCourseFilter] = useState('all')
  const [activityFilter, setActivityFilter] = useState(searchParams.get('type') ?? 'all')
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? 'all')
  const [focusFilter, setFocusFilter] = useState(searchParams.get('focus') ?? 'all')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  const courseMap = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses])
  const semesterMap = useMemo(() => new Map(semesters.map((semester) => [semester.id, semester])), [semesters])
  const selectedSemester = semesterScope === 'current' || semesterScope === 'all' ? currentSemester : semesterMap.get(semesterScope)
  const scopedCourses = courses.filter((course) => semesterScope === 'all' || course.semester_id === selectedSemester?.id)
  const defaultCourseId = searchParams.get('courseId') ?? scopedCourses.find((course) =>
    course.semester_id === selectedSemester?.id && course.status !== 'Archived' && selectedSemester.status !== 'Archived',
  )?.id
  const editableCourses = courses.filter((course) => semesterMap.get(course.semester_id)?.status !== 'Archived' && course.status !== 'Archived')
  const visibleSessions = scheduleItems(sessions, tasks).filter((session) => {
    const course = courseMap.get(session.course_id)
    const semesterId = session.semesterId ?? course?.semester_id
    const inScope = semesterScope === 'all' || Boolean(selectedSemester && semesterId === selectedSemester.id)
    const matchesCourse = courseFilter === 'all' || session.course_id === courseFilter
    const matchesActivity = activityFilter === 'all' || session.activity_type === activityFilter
    const matchesStatus = statusFilter === 'all' || session.status === statusFilter
    const matchesFocus = focusFilter !== 'unconfirmed' || (!session.taskId && isUnconfirmed(session))
    return inScope && matchesCourse && matchesActivity && matchesStatus && matchesFocus
  })
  const now = new Date()
  const initialDate = calendarDateFromKey(selectedSemester?.teaching_start_date || selectedSemester?.start_date || dateKeyInHongKong(now.toISOString()))
  const effectiveAnchorDate = anchorDate ?? initialDate
  const calendarSessions = useMemo(() => {
    const grouped = new Map<string, ScheduleItem[]>()
    visibleSessions.filter((session) => Boolean(session.start_at)).forEach((session) => {
      const key = dateKeyInHongKong(session.start_at!)
      const list = grouped.get(key) ?? []
      list.push(session)
      grouped.set(key, list.sort((left, right) => compareDeadlines(left.start_at!, right.start_at!)))
    })
    return grouped
  }, [visibleSessions])
  const unscheduledSessions = visibleSessions.filter((session) => !session.start_at).sort((left, right) => left.updated_at.localeCompare(right.updated_at))
  const allSessions = [...visibleSessions].sort((left, right) => {
    if (left.start_at && right.start_at) return compareDeadlines(left.start_at, right.start_at)
    if (left.start_at) return -1
    if (right.start_at) return 1
    return right.updated_at.localeCompare(left.updated_at)
  })
  const activityTypes = [...new Set([...scheduleTypes, ...sessions.map((session) => session.activity_type)])].sort()
  const week = weekCalendarDates(effectiveAnchorDate)
  const periodLabel = view === 'week' ? `${formatCalendarDay(week[0])} – ${formatCalendarDay(week[6])}` : formatCalendarMonth(effectiveAnchorDate)

  async function handleSubmit(value: SessionInput) {
    setErrors({})
    try {
      await saveSession(value)
      setSearchParams({})
      setFeedback({ kind: 'success', message: 'Session saved.' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  function openNewSession(date?: string) {
    setErrors({})
    setSearchParams(date ? { new: '1', date } : { new: '1' })
  }

  function moveCalendar(amount: number) {
    setAnchorDate(view === 'week' ? addCalendarDays(effectiveAnchorDate, amount * 7) : moveMonth(effectiveAnchorDate, amount))
  }

  function resetCalendar() {
    setAnchorDate(undefined)
  }

  function selectSemester(value: string) {
    setSemesterScope(value)
    setCourseFilter('all')
    resetCalendar()
  }

  function closeEditor() {
    setSearchParams({})
  }

  const calendarStart = view === 'week' ? week[0] : new Date(Date.UTC(effectiveAnchorDate.getUTCFullYear(), effectiveAnchorDate.getUTCMonth(), 1))
  const calendarEnd = view === 'week' ? week[6] : new Date(Date.UTC(effectiveAnchorDate.getUTCFullYear(), effectiveAnchorDate.getUTCMonth() + 1, 0))

  return (
    <section className="page-section">
      <div className="category-legend" aria-label="Session type legend">{scheduleTypes.map((type) => <span key={type}><i className={`category-swatch category-swatch--activity-${categorySlug(type)}`} />{type}</span>)}</div>
      <div className="page-heading"><div><p className="eyebrow">SEMESTER CALENDAR</p><h1>Schedule</h1><p className="page-description">Select a date to add a session. Open a session to view, edit or delete it.</p></div><div className="current-context-card"><span>Semester</span><strong>{semesterScope === 'all' ? 'All semesters' : selectedSemester?.name ?? 'Not set'}</strong></div></div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notification">×</button></div>}
      {searchParams.get('new') === '1' && <SessionForm key={`new-${defaultCourseId ?? ''}-${searchParams.get('date') ?? ''}`} courses={editableCourses} defaultCourseId={defaultCourseId} defaultDate={searchParams.get('date') ?? undefined} errors={errors} onCancel={closeEditor} onSubmit={handleSubmit} />}
      <div className="schedule-toolbar">
        <div className="view-switch" role="tablist" aria-label="Schedule view"><button type="button" className={view === 'week' ? 'view-switch__active' : ''} onClick={() => setView('week')}>Week</button><button type="button" className={view === 'month' ? 'view-switch__active' : ''} onClick={() => setView('month')}>Month</button><button type="button" className={view === 'list' ? 'view-switch__active' : ''} onClick={() => setView('list')}>List</button></div>
        <div className="calendar-navigation"><button type="button" className="button button--small" onClick={() => moveCalendar(-1)} aria-label="Previous period">←</button><strong>{periodLabel}</strong><button type="button" className="button button--small" onClick={() => moveCalendar(1)} aria-label="Next period">→</button><button type="button" className="button button--small" onClick={resetCalendar}>Semester start</button></div>
        <label className="toolbar-field">Semester<DropdownSelect value={semesterScope} onChange={(event) => selectSemester(event.target.value)}>
          <option value="current">Current semester</option><option value="all">All semesters</option>
          {semesters.map((semester) => <option value={semester.id} key={semester.id}>{semester.name}</option>)}
        </DropdownSelect></label>
        <label className="toolbar-field">Show<DropdownSelect value={focusFilter} onChange={(event) => setFocusFilter(event.target.value)}><option value="all">All activities</option><option value="unconfirmed">Pending sessions</option></DropdownSelect></label>
        <label className="toolbar-field">Course<DropdownSelect value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}><option value="all">All courses</option>{scopedCourses.map((course) => <option value={course.id} key={course.id}>{course.code} · {course.name}</option>)}</DropdownSelect></label>
        <label className="toolbar-field">Type<DropdownSelect value={activityFilter} onChange={(event) => setActivityFilter(event.target.value)}><option value="all">All types</option>{activityTypes.map((type) => <option value={type} key={type}>{type}</option>)}</DropdownSelect></label>
        <label className="toolbar-field">Status<DropdownSelect value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="Tentative">Tentative</option><option value="Confirmed">Confirmed</option><option value="Completed">Completed</option><option value="Cancelled">Cancelled</option></DropdownSelect></label>
        <button className="button button--primary" type="button" onClick={() => openNewSession()}>+ New session</button>
      </div>
      {!currentSemester && semesterScope === 'current' ? <EmptyState title="Select a current semester" description="The schedule opens on the current semester. Select All semesters to see past sessions." action={<Link className="button button--primary" to="/settings">Go to settings</Link>} /> : view === 'list' ? allSessions.length === 0 ? <EmptyState title="No sessions yet" description="Select a date or use New session to add your first session." action={<button className="button button--primary" type="button" onClick={() => openNewSession()}>New session</button>} /> : <div className="session-list">{allSessions.map((session) => <SessionListItem key={session.id} session={session} course={courseMap.get(session.course_id)} semester={semesterMap.get(courseMap.get(session.course_id)?.semester_id ?? '')} now={now} />)}</div> : <><div className="calendar-period-note">{calendarStart.toISOString().slice(0, 10)} to {calendarEnd.toISOString().slice(0, 10)} · {view === 'week' ? 7 : 42} days</div><CalendarView view={view} anchorDate={effectiveAnchorDate} sessions={calendarSessions} courseMap={courseMap} onAdd={openNewSession} /><section className="schedule-unscheduled"><div className="section-heading section-heading--compact"><div><p className="eyebrow">UNSCHEDULED</p><h2>Unscheduled sessions</h2><p>Tentative sessions without a start time appear here.</p></div><span className="section-count">{unscheduledSessions.length}</span></div>{unscheduledSessions.length === 0 ? <p className="dashboard-empty-copy">No unscheduled sessions match these filters.</p> : <div className="session-list">{unscheduledSessions.map((session) => <SessionListItem key={session.id} session={session} course={courseMap.get(session.course_id)} semester={semesterMap.get(courseMap.get(session.course_id)?.semester_id ?? '')} now={now} />)}</div>}</section></>}
    </section>
  )
}
