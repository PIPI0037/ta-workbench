import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { ZodError } from 'zod'
import { EmptyState } from '../components/EmptyState'
import { DropdownSelect } from '../components/DropdownSelect'
import { TaskForm } from '../components/TaskForm'
import { TaskListItem } from '../components/TaskListItem'
import { TaskStatusMultiSelect } from '../components/TaskStatusMultiSelect'
import { db } from '../db'
import { categorySlug, taskCategories, taskCategoryLabel, taskCategoryMatches } from '../lib/category'
import { selectTaskSections, type TaskSectionKey } from '../lib/dashboard'
import { saveTask, type TaskInput } from '../lib/task'
import { sortTasks, taskSortOptions, taskStatuses, type TaskListSort } from '../lib/taskList'
import type { Course, Semester, Session, Task, Teacher } from '../types'

type FieldErrors = Record<string, string>
type Feedback = { kind: 'success' | 'error'; message: string }
const EMPTY_SEMESTERS: Semester[] = []
const EMPTY_COURSES: Course[] = []
const EMPTY_SESSIONS: Session[] = []
const EMPTY_TASKS: Task[] = []
const EMPTY_TEACHERS: Teacher[] = []

function getErrors(error: unknown): FieldErrors {
  if (error instanceof ZodError) return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message]))
  return { form: error instanceof Error ? error.message : '保存失败，请稍后重试' }
}

export function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const semesters = useLiveQuery(() => db.semesters.toArray(), [], EMPTY_SEMESTERS) ?? EMPTY_SEMESTERS
  const courses = useLiveQuery(() => db.courses.orderBy('name').toArray(), [], EMPTY_COURSES) ?? EMPTY_COURSES
  const sessions = useLiveQuery(() => db.sessions.toArray(), [], EMPTY_SESSIONS) ?? EMPTY_SESSIONS
  const teachers = useLiveQuery(() => db.teachers.orderBy('name').toArray(), [], EMPTY_TEACHERS) ?? EMPTY_TEACHERS
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], EMPTY_TASKS) ?? EMPTY_TASKS
  const currentSemester = useLiveQuery(() => db.semesters.toCollection().filter((semester) => semester.is_current).first(), [], null)
  const statusFromQuery = searchParams.get('status') as Task['status'] | null
  const [scope, setScope] = useState(searchParams.get('semester') ?? 'current')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<Task['status'][]>(() => statusFromQuery && taskStatuses.includes(statusFromQuery) ? [statusFromQuery] : [])
  const [sortBy, setSortBy] = useState<TaskListSort>('due-asc')
  const [courseFilter, setCourseFilter] = useState('all')
  const [teacherFilter, setTeacherFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [focusFilter, setFocusFilter] = useState(searchParams.get('focus') ?? 'all')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const courseMap = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses])
  const teacherMap = useMemo(() => new Map(teachers.map((teacher) => [teacher.id, teacher])), [teachers])
  const now = new Date()
  const focusMap: Record<string, TaskSectionKey> = { overdue: 'overdue', 'due-this-week': 'dueThisWeek', waiting: 'waiting', 'in-progress': 'inProgress', 'general-work': 'generalWork', inbox: 'inbox' }
  const focusedIds = focusFilter === 'all' ? undefined : new Set(selectTaskSections(tasks, now)[focusMap[focusFilter] ?? 'inbox'].map((task) => task.id))
  const filteredTasks = sortTasks(tasks.filter((task) => {
    const query = search.trim().toLocaleLowerCase()
    const matchesScope = scope === 'all' ? true : scope === 'current' ? Boolean(currentSemester && task.semester_id === currentSemester.id) : task.semester_id === scope
    const matchesSearch = !query || task.title.toLocaleLowerCase().includes(query)
    const matchesStatus = statusFilter.length === 0 || statusFilter.includes(task.status)
    const matchesCourse = courseFilter === 'all' || task.course_id === courseFilter
    const matchesTeacher = teacherFilter === 'all' || task.teacher_id === teacherFilter
    const matchesCategory = categoryFilter === 'all' || taskCategoryMatches(task.category, categoryFilter as Task['category'])
    const matchesFocus = !focusedIds || focusedIds.has(task.id)
    return matchesScope && matchesSearch && matchesStatus && matchesCourse && matchesTeacher && matchesCategory && matchesFocus
  }), sortBy)

  async function handleSubmit(value: TaskInput) {
    setErrors({})
    try {
      await saveTask(value)
      setSearchParams({})
      setFeedback({ kind: 'success', message: '任务已保存。' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  function openNewTask() {
    setErrors({})
    setSearchParams({ new: '1' })
  }

  return (
    <section className="page-section">
      <div className="page-heading"><div><p className="eyebrow">TASKS</p><h1>任务</h1><p className="page-description">把收到的事项推进为下一步、进行中、等待回复或完成；每次进展都会留下不可变时间线。</p></div><div className="current-context-card"><span>当前学期</span><strong>{currentSemester?.name ?? '未设置'}</strong></div></div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="关闭提示">×</button></div>}
      <div className="category-legend" aria-label="任务分类颜色图例">{taskCategories.map((category) => <span key={category}><i className={`category-swatch category-swatch--${categorySlug(category)}`} />{taskCategoryLabel(category)}</span>)}</div>
      {searchParams.get('new') === '1' && currentSemester !== null && <TaskForm key={`new-task-${currentSemester?.id ?? ''}-${searchParams.get('courseId') ?? ''}-${searchParams.get('sessionId') ?? ''}`} semesters={semesters} courses={courses} sessions={sessions} teachers={teachers} defaultSemesterId={currentSemester?.id} defaultCourseId={searchParams.get('courseId') ?? undefined} defaultSessionId={searchParams.get('sessionId') ?? undefined} errors={errors} onCancel={() => setSearchParams({})} onSubmit={handleSubmit} />}
      <div className="task-toolbar"><label className="search-field">搜索任务<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="按任务名称搜索" /></label><label className="toolbar-field">学期<DropdownSelect value={scope} onChange={(event) => setScope(event.target.value)}><option value="current">当前学期</option><option value="all">所有学期</option>{semesters.map((semester) => <option value={semester.id} key={semester.id}>{semester.name}</option>)}</DropdownSelect></label><label className="toolbar-field">工作台分区<DropdownSelect value={focusFilter} onChange={(event) => setFocusFilter(event.target.value)}><option value="all">全部任务</option><option value="overdue">Overdue</option><option value="due-this-week">Due This Week</option><option value="waiting">Waiting</option><option value="in-progress">In Progress</option><option value="general-work">General Work</option><option value="inbox">Inbox / Not Started</option></DropdownSelect></label><TaskStatusMultiSelect statuses={taskStatuses} value={statusFilter} onChange={setStatusFilter} /><label className="toolbar-field">排序<DropdownSelect aria-label="排序" value={sortBy} onChange={(event) => setSortBy(event.target.value as TaskListSort)}>{taskSortOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</DropdownSelect></label><label className="toolbar-field">课程<DropdownSelect value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}><option value="all">全部课程</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.code} · {course.name}</option>)}</DropdownSelect></label><label className="toolbar-field">教师<DropdownSelect value={teacherFilter} onChange={(event) => setTeacherFilter(event.target.value)}><option value="all">全部教师</option>{teachers.map((teacher) => <option value={teacher.id} key={teacher.id}>{teacher.name}</option>)}</DropdownSelect></label><label className="toolbar-field">分类<DropdownSelect value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="all">全部分类</option>{taskCategories.map((category) => <option value={category} key={category}>{taskCategoryLabel(category)}</option>)}</DropdownSelect></label><button className="button button--primary" type="button" onClick={openNewTask}>＋ 新建任务</button></div>
      {!currentSemester && scope === 'current' ? <EmptyState title="先设置当前学期" description="任务默认属于当前学期；综合事务也必须有学期上下文。" action={<Link className="button button--primary" to="/settings">前往设置</Link>} /> : filteredTasks.length === 0 ? <EmptyState title="当前筛选下还没有任务" description={tasks.length === 0 ? '从 Quick Add Task 建立第一条任务。' : '尝试清除搜索或筛选条件。'} action={tasks.length === 0 ? <button className="button button--primary" type="button" onClick={openNewTask}>新建任务</button> : undefined} /> : <div className="task-list">{filteredTasks.map((task) => <TaskListItem key={task.id} task={task} course={task.course_id ? courseMap.get(task.course_id) : undefined} teacher={task.teacher_id ? teacherMap.get(task.teacher_id) : undefined} now={now} />)}</div>}
    </section>
  )
}
