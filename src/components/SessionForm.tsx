import { useState, type FormEvent } from 'react'
import { DropdownSelect } from './DropdownSelect'
import { fromDateTimeLocal, toDateTimeLocal } from '../lib/date'
import { sessionActivityTypes } from '../lib/category'
import type { Course, Session, SessionStatus } from '../types'
import type { SessionInput } from '../lib/session'

type FieldErrors = Record<string, string>
type SessionFormState = Omit<SessionInput, 'start_at' | 'end_at' | 'ta_arrival_at' | 'week_number_override'> & {
  start_at: string
  end_at: string
  ta_arrival_at: string
  week_number_override: string
}


function formStateFromSession(session?: Session, defaultCourseId?: string, defaultDate?: string): SessionFormState {
  return session ? {
    course_id: session.course_id,
    topic: session.topic,
    activity_type: session.activity_type,
    status: session.status,
    start_at: toDateTimeLocal(session.start_at),
    end_at: toDateTimeLocal(session.end_at),
    venue: session.venue ?? '',
    online_url: session.online_url ?? '',
    ta_arrival_at: toDateTimeLocal(session.ta_arrival_at),
    change_note: '',
    week_number_override: session.week_number_override ? String(session.week_number_override) : '',
    cancel_reason: session.cancel_reason ?? '',
  } : {
    course_id: defaultCourseId ?? '', topic: '', activity_type: 'Lecture', status: 'Tentative', start_at: defaultDate ? `${defaultDate}T09:00` : '', end_at: defaultDate ? `${defaultDate}T10:00` : '', venue: '', online_url: '', ta_arrival_at: '', change_note: '', week_number_override: '', cancel_reason: '',
  }
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="field-error" role="alert">{message}</p> : null
}

export function SessionForm({
  session,
  courses,
  defaultCourseId,
  defaultDate,
  errors,
  onCancel,
  onSubmit,
}: {
  session?: Session
  courses: Course[]
  defaultCourseId?: string
  defaultDate?: string
  errors: FieldErrors
  onCancel: () => void
  onSubmit: (value: SessionInput) => void
}) {
  const [value, setValue] = useState<SessionFormState>(() => formStateFromSession(session, defaultCourseId, defaultDate))

  function update<Key extends keyof SessionFormState>(key: Key, nextValue: SessionFormState[Key]) {
    setValue((current) => ({ ...current, [key]: nextValue }))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit({
      ...value,
      start_at: fromDateTimeLocal(value.start_at),
      end_at: fromDateTimeLocal(value.end_at),
      ta_arrival_at: fromDateTimeLocal(value.ta_arrival_at),
      week_number_override: value.week_number_override ? Number(value.week_number_override) : undefined,
    })
  }

  return (
    <form className="editor-card" onSubmit={submit} noValidate>
      <div className="editor-card__heading"><div><p className="eyebrow">{session ? 'EDIT SESSION' : 'NEW SESSION'}</p><h2>{session ? 'Edit session' : 'Add session'}</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Close form">×</button></div>
      <FieldError message={errors.form} />
      <div className="form-grid">
        <label>Course<DropdownSelect autoFocus value={value.course_id} onChange={(event) => update('course_id', event.target.value)} aria-invalid={Boolean(errors.course_id)}><option value="">Select a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.name}</option>)}</DropdownSelect><FieldError message={errors.course_id} /></label>
        <label>Session title<input value={value.topic} onChange={(event) => update('topic', event.target.value)} placeholder="e.g. Week 3 studio critique" aria-invalid={Boolean(errors.topic)} /><FieldError message={errors.topic} /></label>
        <label>Session type<DropdownSelect value={value.activity_type} onChange={(event) => update('activity_type', event.target.value)}>{sessionActivityTypes.map((type) => <option value={type} key={type}>{type}</option>)}</DropdownSelect></label>
        <label>Status<DropdownSelect value={value.status} onChange={(event) => update('status', event.target.value as SessionStatus)}><option value="Tentative">Tentative</option><option value="Confirmed">Confirmed</option><option value="Completed">Completed</option><option value="Cancelled">Cancelled</option></DropdownSelect></label>
      </div>
      <div className="form-grid">
        <label>Start time (Hong Kong)<input type="datetime-local" step="900" value={value.start_at} onChange={(event) => update('start_at', event.target.value)} aria-invalid={Boolean(errors.start_at)} /><FieldError message={errors.start_at} /></label>
        <label>End time (Hong Kong)<input type="datetime-local" step="900" value={value.end_at} onChange={(event) => update('end_at', event.target.value)} aria-invalid={Boolean(errors.end_at)} /><FieldError message={errors.end_at} /></label>
        <label>TA arrival time (optional)<input type="datetime-local" step="900" value={value.ta_arrival_at} onChange={(event) => update('ta_arrival_at', event.target.value)} aria-invalid={Boolean(errors.ta_arrival_at)} /><FieldError message={errors.ta_arrival_at} /></label>
        <label>Teaching week override (optional)<input type="number" min="1" step="1" value={value.week_number_override} onChange={(event) => update('week_number_override', event.target.value)} placeholder="Automatic" aria-invalid={Boolean(errors.week_number_override)} /><FieldError message={errors.week_number_override} /></label>
      </div>
      <div className="form-grid">
        <label>Venue<input value={value.venue} onChange={(event) => update('venue', event.target.value)} placeholder="e.g. Room 302" aria-invalid={Boolean(errors.venue)} /><FieldError message={errors.venue} /></label>
        <label>Online meeting link (optional)<input type="url" value={value.online_url} onChange={(event) => update('online_url', event.target.value)} placeholder="https://..." aria-invalid={Boolean(errors.online_url)} /><FieldError message={errors.online_url} /></label>
      </div>
      {value.status === 'Cancelled' && <label>Reason for cancellation<textarea rows={2} value={value.cancel_reason} onChange={(event) => update('cancel_reason', event.target.value)} aria-invalid={Boolean(errors.cancel_reason)} /><FieldError message={errors.cancel_reason} /></label>}
      {session && <label>Reason for change<span className="field-hint">Required only for changes to the time, venue or status. Editing the title, link or week does not count as a recent change.</span><textarea rows={2} value={value.change_note} onChange={(event) => update('change_note', event.target.value)} placeholder="e.g. The instructor moved the session to Room 405" aria-invalid={Boolean(errors.change_note)} /><FieldError message={errors.change_note} /></label>}
      <div className="form-actions"><button type="button" className="button" onClick={onCancel}>Cancel</button><button type="submit" className="button button--primary">Save session</button></div>
    </form>
  )
}
