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
  return { form: error instanceof Error ? error.message : 'Could not save changes. Try again.' }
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
      setFeedback({ kind: 'success', message: 'Task saved.' })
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
      <div className="page-heading"><div><p className="eyebrow">WORK QUEUE</p><h1>Tasks</h1><p className="page-description">Track deadlines, next actions and replies. Each update stays in the task history.</p></div><div className="current-context-card"><span>Current semester</span><strong>{currentSemester?.name ?? 'Not set'}</strong></div></div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notification">×</button></div>}
      <div className="category-legend" aria-label="Task category legend">{taskCategories.map((category) => <span key={category}><i className={`category-swatch category-swatch--${categorySlug(category)}`} />{taskCategoryLabel(category)}</span>)}</div>
      {searchParams.get('new') === '1' && currentSemester !== null && <TaskForm key={`new-task-${currentSemester?.id ?? ''}-${searchParams.get('courseId') ?? ''}-${searchParams.get('sessionId') ?? ''}`} semesters={semesters} courses={courses} sessions={sessions} teachers={teachers} defaultSemesterId={currentSemester?.id} defaultCourseId={searchParams.get('courseId') ?? undefined} defaultSessionId={searchParams.get('sessionId') ?? undefined} errors={errors} onCancel={() => setSearchParams({})} onSubmit={handleSubmit} />}
      <div className="task-toolbar"><label className="search-field">Search tasks<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by task name" /></label><label className="toolbar-field">Semester<DropdownSelect value={scope} onChange={(event) => setScope(event.target.value)}><option value="current">Current semester</option><option value="all">All semesters</option>{semesters.map((semester) => <option value={semester.id} key={semester.id}>{semester.name}</option>)}</DropdownSelect></label><label className="toolbar-field">Show<DropdownSelect value={focusFilter} onChange={(event) => setFocusFilter(event.target.value)}><option value="all">All tasks</option><option value="overdue">Overdue</option><option value="due-this-week">Due This Week</option><option value="waiting">Waiting</option><option value="in-progress">In Progress</option><option value="general-work">General Work</option><option value="inbox">Inbox / Not Started</option></DropdownSelect></label><TaskStatusMultiSelect statuses={taskStatuses} value={statusFilter} onChange={setStatusFilter} /><label className="toolbar-field">Sort by<DropdownSelect aria-label="Sort by" value={sortBy} onChange={(event) => setSortBy(event.target.value as TaskListSort)}>{taskSortOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</DropdownSelect></label><label className="toolbar-field">Course<DropdownSelect value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}><option value="all">All courses</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.code} · {course.name}</option>)}</DropdownSelect></label><label className="toolbar-field">Instructor<DropdownSelect value={teacherFilter} onChange={(event) => setTeacherFilter(event.target.value)}><option value="all">All instructors</option>{teachers.map((teacher) => <option value={teacher.id} key={teacher.id}>{teacher.name}</option>)}</DropdownSelect></label><label className="toolbar-field">Category<DropdownSelect value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="all">All categories</option>{taskCategories.map((category) => <option value={category} key={category}>{taskCategoryLabel(category)}</option>)}</DropdownSelect></label><button className="button button--primary" type="button" onClick={openNewTask}>+ New task</button></div>
      {!currentSemester && scope === 'current' ? <EmptyState title="Select a current semester" description="Select a semester for your tasks, including general administrative work." action={<Link className="button button--primary" to="/settings">Go to settings</Link>} /> : filteredTasks.length === 0 ? <EmptyState title="No matching tasks" description={tasks.length === 0 ? 'Choose New task to add your first task.' : 'Try clearing the search or filters.'} action={tasks.length === 0 ? <button className="button button--primary" type="button" onClick={openNewTask}>New task</button> : undefined} /> : <div className="task-list">{filteredTasks.map((task) => <TaskListItem key={task.id} task={task} course={task.course_id ? courseMap.get(task.course_id) : undefined} teacher={task.teacher_id ? teacherMap.get(task.teacher_id) : undefined} now={now} />)}</div>}
    </section>
  )
}
