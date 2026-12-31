import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { ZodError } from 'zod'
import { EmptyState } from '../components/EmptyState'
import { DropdownSelect } from '../components/DropdownSelect'
import { ResourceForm } from '../components/ResourceForm'
import { ResourceListItem } from '../components/ResourceListItem'
import { db } from '../db'
import { isResourceAttention, resourceIsReadOnly, saveResource, type ResourceInput } from '../lib/resource'
import type { Course, Resource, Semester, Session, Task } from '../types'

type FieldErrors = Record<string, string>
type Feedback = { kind: 'success' | 'error'; message: string }
const EMPTY_RESOURCES: Resource[] = []
const EMPTY_SEMESTERS: Semester[] = []
const EMPTY_COURSES: Course[] = []
const EMPTY_SESSIONS: Session[] = []
const EMPTY_TASKS: Task[] = []

function getErrors(error: unknown): FieldErrors {
  if (error instanceof ZodError) return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message]))
  return { form: error instanceof Error ? error.message : '保存失败，请稍后重试' }
}

export function ResourcesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const resources = useLiveQuery(() => db.resources.toArray(), [], EMPTY_RESOURCES) ?? EMPTY_RESOURCES
  const semesters = useLiveQuery(() => db.semesters.orderBy('start_date').reverse().toArray(), [], EMPTY_SEMESTERS) ?? EMPTY_SEMESTERS
  const courses = useLiveQuery(() => db.courses.orderBy('name').toArray(), [], EMPTY_COURSES) ?? EMPTY_COURSES
  const sessions = useLiveQuery(() => db.sessions.toArray(), [], EMPTY_SESSIONS) ?? EMPTY_SESSIONS
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], EMPTY_TASKS) ?? EMPTY_TASKS
  const currentSemester = useLiveQuery(() => db.semesters.toCollection().filter((semester) => semester.is_current).first(), [], undefined)
  const [scope, setScope] = useState('current')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [courseFilter, setCourseFilter] = useState('all')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const now = new Date()
  const semesterMap = useMemo(() => new Map(semesters.map((semester) => [semester.id, semester])), [semesters])
  const courseMap = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses])
  const filteredResources = resources.filter((resource) => {
    const query = search.trim().toLocaleLowerCase()
    const matchesScope = scope === 'all' ? true : scope === 'current' ? Boolean(currentSemester && resource.semester_id === currentSemester.id) : resource.semester_id === scope
    const matchesSearch = !query || resource.name.toLocaleLowerCase().includes(query) || (resource.notes ?? '').toLocaleLowerCase().includes(query)
    const matchesStatus = statusFilter === 'all' || resource.status === statusFilter
    const matchesType = typeFilter === 'all' || resource.resource_type === typeFilter
    const matchesCourse = courseFilter === 'all' || resource.course_id === courseFilter
    const matchesAttention = searchParams.get('attention') !== '1' || isResourceAttention(resource, now)
    return matchesScope && matchesSearch && matchesStatus && matchesType && matchesCourse && matchesAttention
  }).sort((left, right) => {
    if (left.next_review_at && right.next_review_at) return left.next_review_at.localeCompare(right.next_review_at)
    if (left.next_review_at) return -1
    if (right.next_review_at) return 1
    return right.updated_at.localeCompare(left.updated_at)
  })
  const editableResource = (resource: Resource) => !resourceIsReadOnly(resource, semesterMap, courseMap)

  async function handleSubmit(value: ResourceInput) {
    setErrors({})
    try {
      await saveResource(value, searchParams.get('edit') ?? undefined)
      setSearchParams({})
      setFeedback({ kind: 'success', message: '资源已保存。' })
    } catch (error) {
      setErrors(getErrors(error))
    }
  }

  function openNewResource() {
    setErrors({})
    setSearchParams({ new: '1' })
  }

  const editingResource = searchParams.get('edit') ? resources.find((resource) => resource.id === searchParams.get('edit')) : undefined
  const currentDefaultSemester = currentSemester?.id
  return (
    <section className="page-section">
      <div className="page-heading"><div><p className="eyebrow">RESOURCES</p><h1>资源复核</h1><p className="page-description">登记正式来源入口和复核状态；不上传文件、不抓取链接，只保留可回到来源的安全外链。</p></div><div className="current-context-card"><span>当前学期</span><strong>{currentSemester?.name ?? '未设置'}</strong></div></div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="关闭提示">×</button></div>}
      {(searchParams.get('new') === '1' || editingResource) && <ResourceForm key={`resource-${editingResource?.id ?? 'new'}-${currentDefaultSemester}-${searchParams.get('courseId') ?? ''}-${searchParams.get('sessionId') ?? ''}-${searchParams.get('taskId') ?? ''}`} resource={editingResource} semesters={semesters} courses={courses} sessions={sessions} tasks={tasks} defaultSemesterId={currentDefaultSemester} defaultCourseId={searchParams.get('courseId') ?? undefined} defaultSessionId={searchParams.get('sessionId') ?? undefined} defaultTaskId={searchParams.get('taskId') ?? undefined} errors={errors} onCancel={() => setSearchParams({})} onSubmit={handleSubmit} />}
      <div className="resource-toolbar"><label className="search-field">搜索资源<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="按名称或备注搜索" /></label><label className="toolbar-field">学期<DropdownSelect value={scope} onChange={(event) => setScope(event.target.value)}><option value="current">当前学期</option><option value="all">所有学期</option>{semesters.filter((semester) => semester.id !== currentSemester?.id).map((semester) => <option value={semester.id} key={semester.id}>{semester.name}</option>)}</DropdownSelect></label><label className="toolbar-field">状态<DropdownSelect value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">全部状态</option>{['Ready', 'Needs Update', 'Broken', 'Missing', 'Archived'].map((item) => <option value={item} key={item}>{item}</option>)}</DropdownSelect></label><label className="toolbar-field">类型<DropdownSelect value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="all">全部类型</option>{['OneDrive', 'Moodle', 'Website', 'Document', 'Other'].map((item) => <option value={item} key={item}>{item}</option>)}</DropdownSelect></label><label className="toolbar-field">课程<DropdownSelect value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}><option value="all">全部课程</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.code} · {course.name}</option>)}</DropdownSelect></label><button className="button button--primary" type="button" onClick={openNewResource}>＋ 新建资源</button></div>
      {!currentSemester && scope === 'current' ? <EmptyState title="先设置当前学期" description="资源默认属于当前学期；设置后可登记课程、Session 或 Task 的正式来源。" action={<Link className="button button--primary" to="/settings">前往设置</Link>} /> : filteredResources.length === 0 ? <EmptyState title="当前筛选下还没有资源" description={resources.length === 0 ? '从 Quick Add Resource 建立第一条来源记录。' : '尝试清除搜索或筛选条件。'} action={resources.length === 0 ? <button className="button button--primary" type="button" onClick={openNewResource}>新建资源</button> : undefined} /> : <div className="resource-list">{filteredResources.map((resource) => <ResourceListItem key={resource.id} resource={resource} course={resource.course_id ? courseMap.get(resource.course_id) : undefined} readOnly={!editableResource(resource)} onEdit={() => { setErrors({}); setSearchParams({ edit: resource.id }) }} />)}</div>}
    </section>
  )
}
