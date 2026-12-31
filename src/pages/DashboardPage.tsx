import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { SessionListItem } from '../components/SessionListItem'
import { TaskListItem } from '../components/TaskListItem'
import { ResourceListItem } from '../components/ResourceListItem'
import { db } from '../db'
import { formatDateTime } from '../lib/date'
import { taskCategoryLabel } from '../lib/category'
import { selectDashboardData, selectTaskStatusSections, selectUpcomingItems, taskStatusOrder } from '../lib/dashboard'
import { selectResourceAttention } from '../lib/resource'
import type { Course, Resource, Semester, Session, Task, TaskUpdate, Teacher } from '../types'

const EMPTY_SEMESTERS: Semester[] = []
const EMPTY_COURSES: Course[] = []
const EMPTY_SESSIONS: Session[] = []
const EMPTY_TASKS: Task[] = []
const EMPTY_TEACHERS: Teacher[] = []
const EMPTY_UPDATES: TaskUpdate[] = []
const EMPTY_RESOURCES: Resource[] = []

function DashboardTaskStatusSection({ status, tasks, courses, teachers, now }: { status: Task['status']; tasks: Task[]; courses: Map<string, Course>; teachers: Map<string, Teacher>; now: Date }) {
  const taskUrl = `/tasks?status=${encodeURIComponent(status)}`
  return (
    <section className="dashboard-task-section surface-card">
      <div className="section-heading section-heading--compact"><div><h2>{status}</h2></div><div className="dashboard-section-tools"><span className="section-count">{tasks.length}</span><Link className="text-link" to={taskUrl}>View all</Link></div></div>
      {tasks.length === 0 ? <p className="dashboard-empty-copy">No tasks with this status.</p> : <div className="task-list">{tasks.slice(0, 5).map((task) => <TaskListItem key={task.id} task={task} course={task.course_id ? courses.get(task.course_id) : undefined} teacher={task.teacher_id ? teachers.get(task.teacher_id) : undefined} now={now} />)}</div>}
      {tasks.length > 5 && <Link className="dashboard-more-link" to={taskUrl}>View {tasks.length - 5} more →</Link>}
    </section>
  )
}

function DashboardUpcomingItem({ item, courses }: { item: ReturnType<typeof selectUpcomingItems>[number]; courses: Map<string, Course> }) {
  if (item.kind === 'session') {
    const course = courses.get(item.session.course_id)
    return <Link className="dashboard-upcoming-item dashboard-upcoming-item--session" to={`/sessions/${item.session.id}`}><span className="dashboard-upcoming-item__kind">Session</span><div className="dashboard-upcoming-item__content"><div className="dashboard-upcoming-item__title"><strong>{item.session.topic}</strong><span className="badge badge--active">{item.session.activity_type}</span></div><p>{course ? `${course.code} · ${course.name}` : 'Unknown course'}{item.session.venue ? ` · ${item.session.venue}` : ''}</p></div><time>{formatDateTime(item.at)}</time></Link>
  }

  const course = item.task.course_id ? courses.get(item.task.course_id) : undefined
  return <Link className="dashboard-upcoming-item dashboard-upcoming-item--task" to={`/tasks/${item.task.id}`}><span className="dashboard-upcoming-item__kind">Task</span><div className="dashboard-upcoming-item__content"><div className="dashboard-upcoming-item__title"><strong>{item.task.title}</strong><span className={`badge ${item.task.status === 'Waiting' ? 'badge--warning' : ''}`}>{item.task.status}</span></div><p>{course ? `${course.code} · ${course.name}` : 'General admin'} · {taskCategoryLabel(item.task.category)}</p></div><time>{formatDateTime(item.at)}</time></Link>
}

export function DashboardPage() {
  const semesters = useLiveQuery(() => db.semesters.toArray(), [], EMPTY_SEMESTERS) ?? EMPTY_SEMESTERS
  const courses = useLiveQuery(() => db.courses.toArray(), [], EMPTY_COURSES) ?? EMPTY_COURSES
  const sessions = useLiveQuery(() => db.sessions.toArray(), [], EMPTY_SESSIONS) ?? EMPTY_SESSIONS
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], EMPTY_TASKS) ?? EMPTY_TASKS
  const teachers = useLiveQuery(() => db.teachers.toArray(), [], EMPTY_TEACHERS) ?? EMPTY_TEACHERS
  const updates = useLiveQuery(() => db.task_updates.toArray(), [], EMPTY_UPDATES) ?? EMPTY_UPDATES
  const resources = useLiveQuery(() => db.resources.toArray(), [], EMPTY_RESOURCES) ?? EMPTY_RESOURCES
  const [upcomingView, setUpcomingView] = useState<'all' | 'session' | 'task'>('all')
  const currentSemester = useLiveQuery(() => db.semesters.toCollection().filter((semester) => semester.is_current).first(), [], undefined)
  const now = new Date()
  const currentSemesterId = currentSemester?.id
  const currentTasks = useMemo(() => currentSemesterId ? tasks.filter((task) => task.semester_id === currentSemesterId) : [], [tasks, currentSemesterId])
  const currentCourses = useMemo(() => currentSemesterId ? courses.filter((course) => course.semester_id === currentSemesterId) : [], [courses, currentSemesterId])
  const currentCourseIds = useMemo(() => new Set(currentCourses.map((course) => course.id)), [currentCourses])
  const currentSessions = sessions.filter((session) => currentCourseIds.has(session.course_id))
  const currentResources = currentSemester ? resources.filter((resource) => resource.semester_id === currentSemester.id) : []
  const currentTaskIds = useMemo(() => new Set(currentTasks.map((task) => task.id)), [currentTasks])
  const latestUpdateAt = useMemo(() => {
    const result = new Map<string, string>()
    for (const update of updates) {
      if (!currentTaskIds.has(update.task_id)) continue
      const previous = result.get(update.task_id)
      if (!previous || update.created_at > previous) result.set(update.task_id, update.created_at)
    }
    return result
  }, [updates, currentTaskIds])
  const dashboard = selectDashboardData(currentTasks, currentSessions, now, latestUpdateAt)
  const upcomingItems = selectUpcomingItems(currentTasks, currentSessions, now)
  const taskStatusSections = selectTaskStatusSections(currentTasks)
  const resourceAttention = selectResourceAttention(currentResources, now)
  const courseMap = useMemo(() => new Map(currentCourses.map((course) => [course.id, course])), [currentCourses])
  const teacherMap = useMemo(() => new Map(teachers.map((teacher) => [teacher.id, teacher])), [teachers])
  const semesterMap = useMemo(() => new Map(semesters.map((semester) => [semester.id, semester])), [semesters])
  const taskCount = currentTasks.length
  const visibleUpcomingItems = upcomingItems.filter((item) => upcomingView === 'all' || item.kind === upcomingView)
  const todayLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Hong_Kong' }).format(now)

  if (!currentSemester) {
    return <section className="page-section"><div className="page-heading page-heading--dashboard"><div><p className="eyebrow">WEEKLY WORKBENCH</p><h1>Your teaching week</h1><p className="page-description">See upcoming sessions, due dates and outstanding replies in one place.</p></div><div className="date-badge"><span>Hong Kong time</span><strong>{todayLabel}</strong></div></div><EmptyState title={semesters.length === 0 ? 'Create your first semester' : 'Select a current semester'} description="Choose a current semester to see its courses, schedule, tasks and resources here." action={<Link className="button button--primary" to="/settings">Go to settings</Link>} /></section>
  }

  const sessionProps = (session: Session) => ({ session, course: courseMap.get(session.course_id), semester: semesterMap.get(courseMap.get(session.course_id)?.semester_id ?? ''), now })
  return (
    <section className="page-section">
      <div className="page-heading page-heading--dashboard"><div><p className="eyebrow">WEEKLY WORKBENCH</p><h1>Your teaching week</h1><p className="page-description">Review the next seven days, then check tasks by status for the current semester.</p></div><div className="date-badge"><span>Hong Kong time</span><strong>{todayLabel}</strong><small>{currentSemester.name}</small></div></div>
      <div className="dashboard-metrics" aria-label="Weekly summary">
        <Link className="dashboard-metric-card" to="/schedule"><span>Today’s sessions</span><strong>{dashboard.todaySessions.length}</strong><small>View week</small></Link>
        <Link className="dashboard-metric-card dashboard-metric-card--alert" to="/tasks?focus=overdue"><span>Overdue tasks</span><strong>{dashboard.taskSections.overdue.length}</strong><small>Show overdue tasks</small></Link>
        <Link className="dashboard-metric-card" to="/tasks?focus=due-this-week"><span>Due this week</span><strong>{dashboard.taskSections.dueThisWeek.length}</strong><small>View by priority</small></Link>
        <Link className="dashboard-metric-card" to="/tasks?focus=waiting"><span>Waiting</span><strong>{dashboard.taskSections.waiting.length}</strong><small>Show waiting tasks</small></Link>
        <Link className="dashboard-metric-card" to="/schedule?focus=unconfirmed"><span>Unconfirmed</span><strong>{dashboard.unconfirmedSessions.length}</strong><small>Review sessions</small></Link>
      </div>

      <section className="surface-card dashboard-upcoming-panel"><div className="section-heading section-heading--compact dashboard-upcoming-heading"><div><p className="eyebrow">NEXT 7 DAYS</p><h2>Coming up</h2><p>Sessions and deadlines for the next seven days.</p></div><div className="dashboard-view-tabs" role="tablist" aria-label="Upcoming items"><button type="button" role="tab" aria-selected={upcomingView === 'all'} className={upcomingView === 'all' ? 'dashboard-view-tab dashboard-view-tab--active' : 'dashboard-view-tab'} onClick={() => setUpcomingView('all')}>All <span>{upcomingItems.length}</span></button><button type="button" role="tab" aria-selected={upcomingView === 'session'} className={upcomingView === 'session' ? 'dashboard-view-tab dashboard-view-tab--active' : 'dashboard-view-tab'} onClick={() => setUpcomingView('session')}>Sessions <span>{upcomingItems.filter((item) => item.kind === 'session').length}</span></button><button type="button" role="tab" aria-selected={upcomingView === 'task'} className={upcomingView === 'task' ? 'dashboard-view-tab dashboard-view-tab--active' : 'dashboard-view-tab'} onClick={() => setUpcomingView('task')}>Tasks <span>{upcomingItems.filter((item) => item.kind === 'task').length}</span></button></div></div>{visibleUpcomingItems.length === 0 ? <p className="dashboard-empty-copy">Nothing scheduled in this view for the next seven days.</p> : <div className="dashboard-upcoming-list">{visibleUpcomingItems.slice(0, 8).map((item) => <DashboardUpcomingItem key={`${item.kind}-${item.kind === 'task' ? item.task.id : item.session.id}`} item={item} courses={courseMap} />)}</div>}{visibleUpcomingItems.length > 8 && <p className="dashboard-upcoming-more">View {visibleUpcomingItems.length - 8} more in the full list.</p>}</section>

      <div className="dashboard-secondary-grid"><section className="surface-card"><div className="section-heading section-heading--compact"><div><p className="eyebrow">UNCONFIRMED</p><h2>Pending sessions</h2><p>Sessions with a time appear first, followed by unscheduled sessions.</p></div><Link className="text-link" to="/schedule?focus=unconfirmed">View schedule →</Link></div>{dashboard.unconfirmedSessions.length === 0 ? <p className="dashboard-empty-copy">No sessions awaiting confirmation.</p> : <div className="session-list">{dashboard.unconfirmedSessions.slice(0, 5).map((session) => <SessionListItem key={session.id} {...sessionProps(session)} />)}</div>}</section><section id="recently-changed" className="surface-card"><div className="section-heading section-heading--compact"><div><p className="eyebrow">RECENTLY CHANGED</p><h2>Recent changes</h2><p>Changes to session times, venues and statuses.</p></div><span className="section-count">{dashboard.recentlyChangedSessions.length}</span></div>{dashboard.recentlyChangedSessions.length === 0 ? <p className="dashboard-empty-copy">No changes in the last seven days.</p> : <div className="session-list">{dashboard.recentlyChangedSessions.slice(0, 5).map((session) => <SessionListItem key={session.id} {...sessionProps(session)} />)}</div>}</section></div>
      <section className="surface-card resource-attention-panel"><div className="section-heading section-heading--compact"><div><p className="eyebrow">RESOURCE ATTENTION</p><h2>Resources to review</h2><p>Links that are missing, broken, out of date or due for review.</p></div><div className="dashboard-section-tools"><span className="section-count">{resourceAttention.length}</span><Link className="text-link" to="/resources?attention=1">View all →</Link></div></div>{resourceAttention.length === 0 ? <p className="dashboard-empty-copy">All resources are up to date for this semester.</p> : <div className="resource-list">{resourceAttention.slice(0, 5).map((resource) => <ResourceListItem key={resource.id} resource={resource} course={resource.course_id ? courseMap.get(resource.course_id) : undefined} />)}</div>}{resourceAttention.length > 5 && <Link className="dashboard-more-link" to="/resources?attention=1">View {resourceAttention.length - 5} more →</Link>}</section>

      <div className="section-heading dashboard-task-heading"><div><p className="eyebrow">TASK WORKBENCH</p><h2>Tasks by status</h2><p>Current semester · {taskCount} {taskCount === 1 ? 'task' : 'tasks'}</p></div><Link className="button button--small" to="/tasks">Open tasks</Link></div><div className="dashboard-task-status-grid">{taskStatusOrder.map((status) => <DashboardTaskStatusSection key={status} status={status} tasks={taskStatusSections[status]} courses={courseMap} teachers={teacherMap} now={now} />)}</div>
      <p className="dashboard-footnote">Updated {formatDateTime(now.toISOString())} · Calculated from current records</p>
    </section>
  )
}
