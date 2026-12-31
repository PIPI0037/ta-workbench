import { useState, type FormEvent } from 'react'
import { DropdownSelect } from './DropdownSelect'
import { fromDateTimeLocal, toDateTimeLocal } from '../lib/date'
import type { Course, Resource, ResourceStatus, ResourceType, Semester, Session, Task } from '../types'
import type { ResourceInput } from '../lib/resource'

type FieldErrors = Record<string, string>
type ResourceFormState = Omit<ResourceInput, 'last_review_at' | 'next_review_at'> & { last_review_at: string; next_review_at: string }
const resourceTypes: ResourceType[] = ['OneDrive', 'Moodle', 'Website', 'Document', 'Other']
const resourceStatuses: ResourceStatus[] = ['Ready', 'Needs Update', 'Broken', 'Missing', 'Archived']

function formStateFromResource(resource: Resource | undefined, defaultSemesterId: string | undefined, defaultCourseId?: string, defaultSessionId?: string, defaultTaskId?: string, courses: Course[] = [], sessions: Session[] = [], tasks: Task[] = []): ResourceFormState {
  if (resource) return { semester_id: resource.semester_id, course_id: resource.course_id ?? '', session_id: resource.session_id ?? '', task_id: resource.task_id ?? '', name: resource.name, resource_type: resource.resource_type, status: resource.status, url: resource.url ?? '', is_sensitive: resource.is_sensitive, last_review_at: toDateTimeLocal(resource.last_review_at), next_review_at: toDateTimeLocal(resource.next_review_at), notes: resource.notes ?? '' }
  const session = defaultSessionId ? sessions.find((item) => item.id === defaultSessionId) : undefined
  const task = defaultTaskId ? tasks.find((item) => item.id === defaultTaskId) : undefined
  const courseId = defaultCourseId ?? session?.course_id ?? task?.course_id ?? ''
  const course = courseId ? courses.find((item) => item.id === courseId) : undefined
  return { semester_id: session && course ? course.semester_id : task?.semester_id ?? course?.semester_id ?? defaultSemesterId ?? '', course_id: courseId, session_id: defaultSessionId ?? '', task_id: defaultTaskId ?? '', name: '', resource_type: 'Website', status: 'Missing', url: '', is_sensitive: false, last_review_at: '', next_review_at: '', notes: '' }
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="field-error" role="alert">{message}</p> : null
}

export function ResourceForm({ resource, semesters, courses, sessions, tasks, defaultSemesterId, defaultCourseId, defaultSessionId, defaultTaskId, errors, onCancel, onSubmit }: { resource?: Resource; semesters: Semester[]; courses: Course[]; sessions: Session[]; tasks: Task[]; defaultSemesterId?: string; defaultCourseId?: string; defaultSessionId?: string; defaultTaskId?: string; errors: FieldErrors; onCancel: () => void; onSubmit: (value: ResourceInput) => void }) {
  const [value, setValue] = useState<ResourceFormState>(() => formStateFromResource(resource, defaultSemesterId, defaultCourseId, defaultSessionId, defaultTaskId, courses, sessions, tasks))
  const courseMap = new Map(courses.map((course) => [course.id, course]))
  const taskMap = new Map(tasks.map((task) => [task.id, task]))
  const selectableCourses = courses.filter((course) => course.status !== 'Archived' && semesters.find((semester) => semester.id === course.semester_id)?.status !== 'Archived')
  const selectableSessions = sessions.filter((session) => session.status !== 'Cancelled' && session.course_id === value.course_id)

  function update<Key extends keyof ResourceFormState>(key: Key, nextValue: ResourceFormState[Key]) {
    setValue((current) => ({ ...current, [key]: nextValue }))
  }

  function selectCourse(courseId: string) {
    const course = courseMap.get(courseId)
    setValue((current) => ({ ...current, course_id: courseId, session_id: '', task_id: '', semester_id: course?.semester_id ?? current.semester_id }))
  }

  function selectSession(sessionId: string) {
    const session = sessions.find((item) => item.id === sessionId)
    const course = session ? courseMap.get(session.course_id) : undefined
    setValue((current) => ({ ...current, session_id: sessionId, task_id: '', course_id: session?.course_id ?? current.course_id, semester_id: course?.semester_id ?? current.semester_id }))
  }

  function selectTask(taskId: string) {
    const task = taskMap.get(taskId)
    setValue((current) => ({ ...current, task_id: taskId, session_id: '', course_id: task?.course_id ?? current.course_id, semester_id: task?.semester_id ?? current.semester_id }))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit({ ...value, url: value.url?.trim() || undefined, last_review_at: fromDateTimeLocal(value.last_review_at), next_review_at: fromDateTimeLocal(value.next_review_at) })
  }

  const selectedTask = value.task_id ? taskMap.get(value.task_id) : undefined
  const courseLocked = Boolean(value.session_id || (selectedTask?.course_id))
  const semesterLocked = Boolean(value.course_id || value.session_id || value.task_id)
  return (
    <form className="editor-card" onSubmit={submit} noValidate>
      <div className="editor-card__heading"><div><p className="eyebrow">{resource ? 'EDIT RESOURCE' : 'NEW RESOURCE'}</p><h2>{resource ? 'Edit resource' : 'Add resource'}</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Close form">×</button></div>
      <FieldError message={errors.form} />
      <div className="form-grid"><label>Resource name<input autoFocus value={value.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Week 4 handout" aria-invalid={Boolean(errors.name)} /><FieldError message={errors.name} /></label><label>Resource type<DropdownSelect value={value.resource_type} onChange={(event) => update('resource_type', event.target.value as ResourceType)}>{resourceTypes.map((item) => <option value={item} key={item}>{item}</option>)}</DropdownSelect></label><label>Review status<DropdownSelect value={value.status} onChange={(event) => update('status', event.target.value as ResourceStatus)}>{resourceStatuses.map((item) => <option value={item} key={item}>{item}</option>)}</DropdownSelect><FieldError message={errors.status} /></label><label className="checkbox-label"><input type="checkbox" checked={value.is_sensitive} onChange={(event) => update('is_sensitive', event.target.checked)} /><span>Sensitive source<small>The list shows only the name and domain. Query parameters stay hidden.</small></span></label></div>
      <div className="form-grid"><label>Semester<DropdownSelect value={value.semester_id} disabled={semesterLocked} onChange={(event) => update('semester_id', event.target.value)} aria-invalid={Boolean(errors.semester_id)}><option value="">Select a semester</option>{semesters.filter((semester) => semester.status !== 'Archived').map((semester) => <option value={semester.id} key={semester.id}>{semester.name}</option>)}</DropdownSelect><FieldError message={errors.semester_id} /></label><label>Course (optional)<DropdownSelect value={value.course_id ?? ''} disabled={courseLocked} onChange={(event) => selectCourse(event.target.value)} aria-invalid={Boolean(errors.course_id)}><option value="">No course</option>{selectableCourses.map((course) => <option value={course.id} key={course.id}>{course.code} · {course.name}</option>)}</DropdownSelect><FieldError message={errors.course_id} /></label><label>Session (optional)<DropdownSelect value={value.session_id ?? ''} disabled={!value.course_id || Boolean(value.task_id)} onChange={(event) => selectSession(event.target.value)} aria-invalid={Boolean(errors.session_id)}><option value="">No session</option>{selectableSessions.map((session) => <option value={session.id} key={session.id}>{session.topic}</option>)}</DropdownSelect><FieldError message={errors.session_id} /></label><label>Task (optional)<DropdownSelect value={value.task_id ?? ''} onChange={(event) => selectTask(event.target.value)} aria-invalid={Boolean(errors.task_id)}><option value="">No task</option>{tasks.map((task) => <option value={task.id} key={task.id}>{task.title}</option>)}</DropdownSelect><FieldError message={errors.task_id} /></label></div>
      <label>Source URL<input type="url" value={value.url} onChange={(event) => update('url', event.target.value)} placeholder={value.status === 'Missing' ? 'Leave blank if the status is Missing' : 'https://...'} aria-invalid={Boolean(errors.url)} /><FieldError message={errors.url} /></label>
      <div className="form-grid"><label>Last reviewed (optional)<input type="datetime-local" step="900" value={value.last_review_at} onChange={(event) => update('last_review_at', event.target.value)} /></label><label>Next review (optional)<input type="datetime-local" step="900" value={value.next_review_at} onChange={(event) => update('next_review_at', event.target.value)} /></label></div>
      <label>Notes<textarea rows={3} value={value.notes} onChange={(event) => update('notes', event.target.value)} placeholder="How to use this resource, review findings or access instructions" /></label>
      <div className="form-actions"><button type="button" className="button" onClick={onCancel}>Cancel</button><button type="submit" className="button button--primary">Save resource</button></div>
    </form>
  )
}
