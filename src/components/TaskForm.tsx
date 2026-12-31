import { useState, type FormEvent } from 'react'
import { DropdownSelect } from './DropdownSelect'
import { fromDateTimeLocal, isDateOnly, toDateTimeLocal } from '../lib/date'
import { normaliseTaskCategory, taskCategories, taskCategoryLabel } from '../lib/category'
import type { Course, Semester, Session, Task, TaskStatus, Teacher } from '../types'
import type { TaskInput } from '../lib/task'

type FieldErrors = Record<string, string>
type TaskFormState = Omit<TaskInput, 'due_at' | 'follow_up_at'> & { due_at: string; follow_up_at: string }

function formStateFromTask(task?: Task, defaultSemesterId?: string, defaultCourseId?: string, defaultSessionId?: string, courses: Course[] = [], sessions: Session[] = []): TaskFormState {
  return task ? {
    semester_id: task.semester_id, course_id: task.course_id ?? '', session_id: task.session_id ?? '', teacher_id: task.teacher_id ?? '', title: task.title, category: normaliseTaskCategory(task.category), status: task.status, priority: task.priority, due_at: toDateTimeLocal(task.due_at), show_on_schedule: task.show_on_schedule, next_action: task.next_action ?? '', current_progress: task.current_progress ?? '', waiting_for: task.waiting_for ?? '', follow_up_at: toDateTimeLocal(task.follow_up_at), deliverable_url: task.deliverable_url ?? '', cancel_reason: task.cancel_reason ?? '',
  } : {
    semester_id: (defaultSessionId ? courses.find((course) => course.id === sessions.find((session) => session.id === defaultSessionId)?.course_id)?.semester_id : defaultCourseId ? courses.find((course) => course.id === defaultCourseId)?.semester_id : undefined) ?? defaultSemesterId ?? '', course_id: defaultCourseId ?? (defaultSessionId ? sessions.find((session) => session.id === defaultSessionId)?.course_id ?? '' : ''), session_id: defaultSessionId ?? '', teacher_id: '', title: '', category: 'General Admin', status: 'Inbox', priority: 'Medium', due_at: '', next_action: '', current_progress: '', waiting_for: '', follow_up_at: '', deliverable_url: '', cancel_reason: '',
  }
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="field-error" role="alert">{message}</p> : null
}

export function TaskForm({
  task,
  semesters,
  courses,
  sessions,
  teachers,
  defaultSemesterId,
  defaultCourseId,
  defaultSessionId,
  errors,
  onCancel,
  onSubmit,
}: {
  task?: Task
  semesters: Semester[]
  courses: Course[]
  sessions: Session[]
  teachers: Teacher[]
  defaultSemesterId?: string
  defaultCourseId?: string
  defaultSessionId?: string
  errors: FieldErrors
  onCancel: () => void
  onSubmit: (value: TaskInput) => void
}) {
  const [value, setValue] = useState<TaskFormState>(() => formStateFromTask(task, defaultSemesterId, defaultCourseId, defaultSessionId, courses, sessions))
  const [dateOnly, setDateOnly] = useState(isDateOnly(task?.due_at))
  const selectableCourses = courses.filter((course) => semesters.find((semester) => semester.id === course.semester_id)?.status !== 'Archived' && course.status !== 'Archived')
  const selectableSessions = sessions.filter((session) => session.course_id === value.course_id && session.status !== 'Cancelled')

  function update<Key extends keyof TaskFormState>(key: Key, nextValue: TaskFormState[Key]) {
    setValue((current) => ({ ...current, [key]: nextValue }))
  }

  function selectCourse(courseId: string) {
    const course = courses.find((item) => item.id === courseId)
    setValue((current) => ({ ...current, course_id: courseId, session_id: '', semester_id: course?.semester_id ?? current.semester_id }))
  }

  function selectSession(sessionId: string) {
    const session = sessions.find((item) => item.id === sessionId)
    const course = session ? courses.find((item) => item.id === session.course_id) : undefined
    setValue((current) => ({ ...current, session_id: sessionId, course_id: session?.course_id ?? current.course_id, semester_id: course?.semester_id ?? current.semester_id }))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit({ ...value, due_at: fromDateTimeLocal(value.due_at), follow_up_at: fromDateTimeLocal(value.follow_up_at) })
  }

  return (
    <form className="editor-card" onSubmit={submit} noValidate>
      <div className="editor-card__heading"><div><p className="eyebrow">{task ? 'EDIT TASK' : 'NEW TASK'}</p><h2>{task ? 'Edit task' : 'New task'}</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Close form">×</button></div>
      <FieldError message={errors.form} />
      <div className="form-grid"><label>Task name<input autoFocus value={value.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Confirm the Week 4 handout" aria-invalid={Boolean(errors.title)} /><FieldError message={errors.title} /></label><label>Task category<DropdownSelect value={normaliseTaskCategory(value.category)} onChange={(event) => update('category', event.target.value as Task['category'])}>{taskCategories.map((category) => <option value={category} key={category}>{taskCategoryLabel(category)}</option>)}</DropdownSelect></label><label>Priority<DropdownSelect value={value.priority} onChange={(event) => update('priority', event.target.value as Task['priority'])}><option value="High">High</option><option value="Medium">Medium</option><option value="Low">Low</option></DropdownSelect></label><label>Status<DropdownSelect value={value.status} onChange={(event) => update('status', event.target.value as TaskStatus)}><option value="Inbox">Inbox</option><option value="Not Started">Not Started</option><option value="In Progress">In Progress</option><option value="Waiting">Waiting</option><option value="Completed">Completed</option><option value="Cancelled">Cancelled</option></DropdownSelect></label></div>
      <div className="form-grid"><label>Semester<DropdownSelect value={value.semester_id} disabled={Boolean(value.course_id || value.session_id)} onChange={(event) => update('semester_id', event.target.value)} aria-invalid={Boolean(errors.semester_id)}><option value="">Select a semester</option>{semesters.filter((semester) => semester.status !== 'Archived').map((semester) => <option value={semester.id} key={semester.id}>{semester.name}</option>)}</DropdownSelect><FieldError message={errors.semester_id} /></label><label>Course (optional)<DropdownSelect value={value.course_id ?? ''} onChange={(event) => selectCourse(event.target.value)} aria-invalid={Boolean(errors.course_id)}><option value="">No course · General admin</option>{selectableCourses.map((course) => <option value={course.id} key={course.id}>{course.code} · {course.name}</option>)}</DropdownSelect><FieldError message={errors.course_id} /></label><label>Session (optional)<DropdownSelect value={value.session_id ?? ''} disabled={!value.course_id} onChange={(event) => selectSession(event.target.value)} aria-invalid={Boolean(errors.session_id)}><option value="">No session</option>{selectableSessions.map((session) => <option value={session.id} key={session.id}>{session.topic}</option>)}</DropdownSelect><FieldError message={errors.session_id} /></label><label>Instructor (optional)<DropdownSelect value={value.teacher_id ?? ''} onChange={(event) => update('teacher_id', event.target.value)}><option value="">No instructor</option>{teachers.filter((teacher) => teacher.is_active || teacher.id === task?.teacher_id).map((teacher) => <option value={teacher.id} key={teacher.id}>{teacher.name}{teacher.is_active ? '' : ' · Inactive'}</option>)}</DropdownSelect></label></div>
      <div className="form-grid">
        <label className="checkbox-label"><input type="checkbox" checked={dateOnly} onChange={(event) => {
          setDateOnly(event.target.checked)
          update('due_at', event.target.checked ? value.due_at.slice(0, 10) : '')
        }} />Date only</label>
        <label className="checkbox-label"><input type="checkbox" checked={value.show_on_schedule ?? false} onChange={(event) => update('show_on_schedule', event.target.checked)} />Show deadline on calendar</label>
      </div>
      <div className="form-grid"><label>Due date (optional)<input type={dateOnly ? 'date' : 'datetime-local'} step={dateOnly ? 1 : 900} value={value.due_at} onChange={(event) => update('due_at', event.target.value)} aria-invalid={Boolean(errors.due_at)} /><FieldError message={errors.due_at} /></label><label>Next action<input value={value.next_action} onChange={(event) => update('next_action', event.target.value)} placeholder="e.g. Email the coordinator" aria-invalid={Boolean(errors.next_action)} /><FieldError message={errors.next_action} /></label><label>Current progress<textarea rows={2} value={value.current_progress} onChange={(event) => update('current_progress', event.target.value)} placeholder="Required for In Progress" aria-invalid={Boolean(errors.current_progress)} /><FieldError message={errors.current_progress} /></label><label>Waiting for<textarea rows={2} value={value.waiting_for} onChange={(event) => update('waiting_for', event.target.value)} placeholder="Required for Waiting" aria-invalid={Boolean(errors.waiting_for)} /><FieldError message={errors.waiting_for} /></label></div>
      <div className="form-grid"><label>Follow-up time (optional)<input type="datetime-local" step="900" value={value.follow_up_at} onChange={(event) => update('follow_up_at', event.target.value)} /></label><label>Deliverable link (optional)<input type="url" value={value.deliverable_url} onChange={(event) => update('deliverable_url', event.target.value)} placeholder="https://..." aria-invalid={Boolean(errors.deliverable_url)} /><FieldError message={errors.deliverable_url} /></label></div>
      {value.status === 'Cancelled' && <label>Reason for cancellation<textarea rows={2} value={value.cancel_reason} onChange={(event) => update('cancel_reason', event.target.value)} aria-invalid={Boolean(errors.cancel_reason)} /><FieldError message={errors.cancel_reason} /></label>}
      <div className="form-actions"><button type="button" className="button" onClick={onCancel}>Cancel</button><button type="submit" className="button button--primary">Save task</button></div>
    </form>
  )
}
