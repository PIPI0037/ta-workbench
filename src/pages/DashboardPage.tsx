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
      <div className="section-heading section-heading--compact"><div><p className="eyebrow">{status.toUpperCase()}</p><h2>{status}</h2></div><div className="dashboard-section-tools"><span className="section-count">{tasks.length}</span><Link className="text-link" to={taskUrl}>查看全部</Link></div></div>
      {tasks.length === 0 ? <p className="dashboard-empty-copy">当前状态没有任务。</p> : <div className="task-list">{tasks.slice(0, 5).map((task) => <TaskListItem key={task.id} task={task} course={task.course_id ? courses.get(task.course_id) : undefined} teacher={task.teacher_id ? teachers.get(task.teacher_id) : undefined} now={now} />)}</div>}
      {tasks.length > 5 && <Link className="dashboard-more-link" to={taskUrl}>还有 {tasks.length - 5} 条任务 →</Link>}
    </section>
  )
}

function DashboardUpcomingItem({ item, courses }: { item: ReturnType<typeof selectUpcomingItems>[number]; courses: Map<string, Course> }) {
  if (item.kind === 'session') {
    const course = courses.get(item.session.course_id)
    return <Link className="dashboard-upcoming-item dashboard-upcoming-item--session" to={`/sessions/${item.session.id}`}><span className="dashboard-upcoming-item__kind">课程</span><div className="dashboard-upcoming-item__content"><div className="dashboard-upcoming-item__title"><strong>{item.session.topic}</strong><span className="badge badge--active">{item.session.activity_type}</span></div><p>{course ? `${course.code} · ${course.name}` : '未知课程'}{item.session.venue ? ` · ${item.session.venue}` : ''}</p></div><time>{formatDateTime(item.at)}</time></Link>
  }

  const course = item.task.course_id ? courses.get(item.task.course_id) : undefined
  return <Link className="dashboard-upcoming-item dashboard-upcoming-item--task" to={`/tasks/${item.task.id}`}><span className="dashboard-upcoming-item__kind">任务</span><div className="dashboard-upcoming-item__content"><div className="dashboard-upcoming-item__title"><strong>{item.task.title}</strong><span className={`badge ${item.task.status === 'Waiting' ? 'badge--warning' : ''}`}>{item.task.status}</span></div><p>{course ? `${course.code} · ${course.name}` : '综合事务'} · {taskCategoryLabel(item.task.category)}</p></div><time>{formatDateTime(item.at)}</time></Link>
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
  const todayLabel = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeZone: 'Asia/Hong_Kong' }).format(now)

  if (!currentSemester) {
    return <section className="page-section"><div className="page-heading page-heading--dashboard"><div><p className="eyebrow">WEEKLY WORKBENCH</p><h1>今天，从这里开始。</h1><p className="page-description">把教学安排、执行任务和等待事项放在一个清晰的工作上下文里。</p></div><div className="date-badge"><span>本地时间</span><strong>{todayLabel}</strong></div></div><EmptyState title={semesters.length === 0 ? '先建立你的第一个学期' : '先设置当前学期'} description="学期是课程、日程、任务和资源的共同上下文。设置当前学期后，首页会开始汇总你的工作。" action={<Link className="button button--primary" to="/settings">前往设置</Link>} /></section>
  }

  const sessionProps = (session: Session) => ({ session, course: courseMap.get(session.course_id), semester: semesterMap.get(courseMap.get(session.course_id)?.semester_id ?? ''), now })
  return (
    <section className="page-section">
      <div className="page-heading page-heading--dashboard"><div><p className="eyebrow">WEEKLY WORKBENCH</p><h1>今天，从这里开始。</h1><p className="page-description">先看未来 7 天的课程与任务，再按任务状态处理工作。所有区块都来自当前学期的实时数据。</p></div><div className="date-badge"><span>本地时间</span><strong>{todayLabel}</strong><small>{currentSemester.name}</small></div></div>
      <div className="dashboard-metrics" aria-label="工作台指标">
        <Link className="dashboard-metric-card" to="/schedule"><span>今日活动</span><strong>{dashboard.todaySessions.length}</strong><small>打开周日程</small></Link>
        <Link className="dashboard-metric-card dashboard-metric-card--alert" to="/tasks?focus=overdue"><span>逾期任务</span><strong>{dashboard.taskSections.overdue.length}</strong><small>只看 Overdue</small></Link>
        <Link className="dashboard-metric-card" to="/tasks?focus=due-this-week"><span>本周到期</span><strong>{dashboard.taskSections.dueThisWeek.length}</strong><small>按优先级查看</small></Link>
        <Link className="dashboard-metric-card" to="/tasks?focus=waiting"><span>正在等待</span><strong>{dashboard.taskSections.waiting.length}</strong><small>查看 Waiting</small></Link>
        <Link className="dashboard-metric-card" to="/schedule?focus=unconfirmed"><span>待确认活动</span><strong>{dashboard.unconfirmedSessions.length}</strong><small>打开未确认列表</small></Link>
      </div>

      <section className="surface-card dashboard-upcoming-panel"><div className="section-heading section-heading--compact dashboard-upcoming-heading"><div><p className="eyebrow">UPCOMING · 7 DAYS</p><h2>接下来</h2><p>把未来 7 天的课程活动和任务事项放在同一条工作流中。</p></div><div className="dashboard-view-tabs" role="tablist" aria-label="Upcoming 视图"><button type="button" role="tab" aria-selected={upcomingView === 'all'} className={upcomingView === 'all' ? 'dashboard-view-tab dashboard-view-tab--active' : 'dashboard-view-tab'} onClick={() => setUpcomingView('all')}>全部 <span>{upcomingItems.length}</span></button><button type="button" role="tab" aria-selected={upcomingView === 'session'} className={upcomingView === 'session' ? 'dashboard-view-tab dashboard-view-tab--active' : 'dashboard-view-tab'} onClick={() => setUpcomingView('session')}>课程 <span>{upcomingItems.filter((item) => item.kind === 'session').length}</span></button><button type="button" role="tab" aria-selected={upcomingView === 'task'} className={upcomingView === 'task' ? 'dashboard-view-tab dashboard-view-tab--active' : 'dashboard-view-tab'} onClick={() => setUpcomingView('task')}>任务 <span>{upcomingItems.filter((item) => item.kind === 'task').length}</span></button></div></div>{visibleUpcomingItems.length === 0 ? <p className="dashboard-empty-copy">当前视图未来 7 天没有已排期事项。</p> : <div className="dashboard-upcoming-list">{visibleUpcomingItems.slice(0, 8).map((item) => <DashboardUpcomingItem key={`${item.kind}-${item.kind === 'task' ? item.task.id : item.session.id}`} item={item} courses={courseMap} />)}</div>}{visibleUpcomingItems.length > 8 && <p className="dashboard-upcoming-more">还有 {visibleUpcomingItems.length - 8} 条事项，请打开对应列表查看。</p>}</section>

      <div className="dashboard-secondary-grid"><section className="surface-card"><div className="section-heading section-heading--compact"><div><p className="eyebrow">UNCONFIRMED</p><h2>待确认 / 待排期</h2><p>有时间的在前，无时间的放在待排期末尾。</p></div><Link className="text-link" to="/schedule?focus=unconfirmed">查看日程 →</Link></div>{dashboard.unconfirmedSessions.length === 0 ? <p className="dashboard-empty-copy">没有待确认活动。</p> : <div className="session-list">{dashboard.unconfirmedSessions.slice(0, 5).map((session) => <SessionListItem key={session.id} {...sessionProps(session)} />)}</div>}</section><section id="recently-changed" className="surface-card"><div className="section-heading section-heading--compact"><div><p className="eyebrow">RECENTLY CHANGED</p><h2>近期变更</h2><p>只根据 Session 的时间、场地或状态变更记录判断。</p></div><span className="section-count">{dashboard.recentlyChangedSessions.length}</span></div>{dashboard.recentlyChangedSessions.length === 0 ? <p className="dashboard-empty-copy">过去 7 天没有相关变更。</p> : <div className="session-list">{dashboard.recentlyChangedSessions.slice(0, 5).map((session) => <SessionListItem key={session.id} {...sessionProps(session)} />)}</div>}</section></div>
      <section className="surface-card resource-attention-panel"><div className="section-heading section-heading--compact"><div><p className="eyebrow">RESOURCE ATTENTION</p><h2>资源风险</h2><p>Missing、Needs Update、Broken 或已到复核时间的来源入口。</p></div><div className="dashboard-section-tools"><span className="section-count">{resourceAttention.length}</span><Link className="text-link" to="/resources?attention=1">查看全部 →</Link></div></div>{resourceAttention.length === 0 ? <p className="dashboard-empty-copy">当前学期没有需要关注的资源。</p> : <div className="resource-list">{resourceAttention.slice(0, 5).map((resource) => <ResourceListItem key={resource.id} resource={resource} course={resource.course_id ? courseMap.get(resource.course_id) : undefined} />)}</div>}{resourceAttention.length > 5 && <Link className="dashboard-more-link" to="/resources?attention=1">还有 {resourceAttention.length - 5} 条资源 →</Link>}</section>

      <div className="section-heading dashboard-task-heading"><div><p className="eyebrow">TASK WORKBENCH</p><h2>任务状态分区</h2><p>任务按照当前状态归档；当前学期共 {taskCount} 条任务。</p></div><Link className="button button--small" to="/tasks">打开任务列表</Link></div><div className="dashboard-task-status-grid">{taskStatusOrder.map((status) => <DashboardTaskStatusSection key={status} status={status} tasks={taskStatusSections[status]} courses={courseMap} teachers={teacherMap} now={now} />)}</div>
      <p className="dashboard-footnote">数据计算时间：{formatDateTime(now.toISOString())} · 不持久化 Weekly Workbench</p>
    </section>
  )
}
