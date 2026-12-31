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
  return { form: error instanceof Error ? error.message : 'Could not save changes. Try again.' }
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
      setFeedback({ kind: 'success', message: 'Resource saved.' })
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
      <div className="page-heading"><div><p className="eyebrow">RESOURCES</p><h1>Resource review</h1><p className="page-description">Save links and track reviews. Files stay at their original locations.</p></div><div className="current-context-card"><span>Current semester</span><strong>{currentSemester?.name ?? 'Not set'}</strong></div></div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notification">×</button></div>}
      {(searchParams.get('new') === '1' || editingResource) && <ResourceForm key={`resource-${editingResource?.id ?? 'new'}-${currentDefaultSemester}-${searchParams.get('courseId') ?? ''}-${searchParams.get('sessionId') ?? ''}-${searchParams.get('taskId') ?? ''}`} resource={editingResource} semesters={semesters} courses={courses} sessions={sessions} tasks={tasks} defaultSemesterId={currentDefaultSemester} defaultCourseId={searchParams.get('courseId') ?? undefined} defaultSessionId={searchParams.get('sessionId') ?? undefined} defaultTaskId={searchParams.get('taskId') ?? undefined} errors={errors} onCancel={() => setSearchParams({})} onSubmit={handleSubmit} />}
      <div className="resource-toolbar"><label className="search-field">Search resources<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or notes" /></label><label className="toolbar-field">Semester<DropdownSelect value={scope} onChange={(event) => setScope(event.target.value)}><option value="current">Current semester</option><option value="all">All semesters</option>{semesters.filter((semester) => semester.id !== currentSemester?.id).map((semester) => <option value={semester.id} key={semester.id}>{semester.name}</option>)}</DropdownSelect></label><label className="toolbar-field">Status<DropdownSelect value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option>{['Ready', 'Needs Update', 'Broken', 'Missing', 'Archived'].map((item) => <option value={item} key={item}>{item}</option>)}</DropdownSelect></label><label className="toolbar-field">Type<DropdownSelect value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="all">All types</option>{['OneDrive', 'Moodle', 'Website', 'Document', 'Other'].map((item) => <option value={item} key={item}>{item}</option>)}</DropdownSelect></label><label className="toolbar-field">Course<DropdownSelect value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}><option value="all">All courses</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.code} · {course.name}</option>)}</DropdownSelect></label><button className="button button--primary" type="button" onClick={openNewResource}>+ New resource</button></div>
      {!currentSemester && scope === 'current' ? <EmptyState title="Select a current semester" description="Select a semester to link resources to courses, sessions and tasks." action={<Link className="button button--primary" to="/settings">Go to settings</Link>} /> : filteredResources.length === 0 ? <EmptyState title="No matching resources" description={resources.length === 0 ? 'Choose New resource to add your first link.' : 'Try clearing the search or filters.'} action={resources.length === 0 ? <button className="button button--primary" type="button" onClick={openNewResource}>New resource</button> : undefined} /> : <div className="resource-list">{filteredResources.map((resource) => <ResourceListItem key={resource.id} resource={resource} course={resource.course_id ? courseMap.get(resource.course_id) : undefined} readOnly={!editableResource(resource)} onEdit={() => { setErrors({}); setSearchParams({ edit: resource.id }) }} />)}</div>}
    </section>
  )
}
