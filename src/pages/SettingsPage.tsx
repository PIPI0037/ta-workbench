import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ZodError } from 'zod'
import { EmptyState } from '../components/EmptyState'
import { DropdownSelect } from '../components/DropdownSelect'
import { DataPortabilityPanel } from '../components/DataPortabilityPanel'
import { db } from '../db'
import { archiveSemester, restoreSemester, saveSemester, setCurrentSemester } from '../lib/semester'
import { saveTeacher, setTeacherActive } from '../lib/teacher'
import type { Semester, Teacher } from '../types'

type FieldErrors = Record<string, string>
type Feedback = { kind: 'success' | 'error'; message: string }
type SemesterDraft = Pick<Semester, 'name' | 'start_date' | 'end_date' | 'teaching_start_date' | 'status' | 'is_current' | 'notes'>
type TeacherDraft = Pick<Teacher, 'name' | 'email' | 'is_active' | 'notes'>

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Hong_Kong' }).format(new Date())

function getErrors(error: unknown): FieldErrors {
  if (error instanceof ZodError) {
    return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] ?? 'form'), issue.message]))
  }
  return { form: error instanceof Error ? error.message : 'Could not save changes. Try again.' }
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="field-error" role="alert">{message}</p> : null
}

function SemesterForm({
  semester,
  errors,
  onCancel,
  onSubmit,
}: {
  semester?: Semester
  errors: FieldErrors
  onCancel: () => void
  onSubmit: (value: SemesterDraft) => void
}) {
  const [value, setValue] = useState<SemesterDraft>(() => semester ? {
    name: semester.name,
    start_date: semester.start_date,
    end_date: semester.end_date,
    teaching_start_date: semester.teaching_start_date ?? '',
    status: semester.status,
    is_current: semester.is_current,
    notes: semester.notes ?? '',
  } : {
    name: '', start_date: today, end_date: '', teaching_start_date: '', status: 'Planning', is_current: false, notes: '',
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(value)
  }

  return (
    <form className="editor-card" onSubmit={submit} noValidate>
      <div className="editor-card__heading"><div><p className="eyebrow">{semester ? 'EDIT SEMESTER' : 'NEW SEMESTER'}</p><h2>{semester ? 'Edit semester' : 'New semester'}</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Close form">×</button></div>
      <FieldError message={errors.form} />
      <div className="form-grid">
        <label>Semester name<input autoFocus value={value.name} onChange={(event) => setValue({ ...value, name: event.target.value })} placeholder="e.g. Autumn 2026" aria-invalid={Boolean(errors.name)} /> <FieldError message={errors.name} /></label>
        <label>Status<DropdownSelect value={value.status} onChange={(event) => setValue({ ...value, status: event.target.value as Semester['status'] })} aria-invalid={Boolean(errors.status)}><option value="Planning">Planning</option><option value="Active">Active</option><option value="Archived">Archived</option></DropdownSelect><FieldError message={errors.status} /></label>
        <label>Start date<input type="date" value={value.start_date} onChange={(event) => setValue({ ...value, start_date: event.target.value })} aria-invalid={Boolean(errors.start_date)} /><FieldError message={errors.start_date} /></label>
        <label>End date<input type="date" value={value.end_date} onChange={(event) => setValue({ ...value, end_date: event.target.value })} aria-invalid={Boolean(errors.end_date)} /><FieldError message={errors.end_date} /></label>
        <label>First teaching week starts (optional)<input type="date" value={value.teaching_start_date} onChange={(event) => setValue({ ...value, teaching_start_date: event.target.value })} aria-invalid={Boolean(errors.teaching_start_date)} /><FieldError message={errors.teaching_start_date} /></label>
      </div>
      <label className="checkbox-label"><input type="checkbox" checked={value.is_current} onChange={(event) => setValue({ ...value, is_current: event.target.checked })} />Set as current semester<span>Saving makes this the only current semester.</span></label>
      <FieldError message={errors.is_current} />
      <label>Notes<textarea value={value.notes} onChange={(event) => setValue({ ...value, notes: event.target.value })} rows={3} placeholder="Optional" /></label>
      <div className="form-actions"><button type="button" className="button" onClick={onCancel}>Cancel</button><button type="submit" className="button button--primary">Save semester</button></div>
    </form>
  )
}

function TeacherForm({
  teacher,
  errors,
  onCancel,
  onSubmit,
}: {
  teacher?: Teacher
  errors: FieldErrors
  onCancel: () => void
  onSubmit: (value: TeacherDraft) => void
}) {
  const [value, setValue] = useState<TeacherDraft>(() => teacher ? {
    name: teacher.name, email: teacher.email ?? '', is_active: teacher.is_active, notes: teacher.notes ?? '',
  } : { name: '', email: '', is_active: true, notes: '' })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(value)
  }

  return (
    <form className="editor-card" onSubmit={submit} noValidate>
      <div className="editor-card__heading"><div><p className="eyebrow">{teacher ? 'EDIT INSTRUCTOR' : 'NEW INSTRUCTOR'}</p><h2>{teacher ? 'Edit instructor' : 'Add instructor'}</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Close form">×</button></div>
      <FieldError message={errors.form} />
      <label>Name<input autoFocus value={value.name} onChange={(event) => setValue({ ...value, name: event.target.value })} placeholder="e.g. Ms. Lee" aria-invalid={Boolean(errors.name)} /><FieldError message={errors.name} /></label>
      <label>Email (optional)<input type="email" value={value.email ?? ''} onChange={(event) => setValue({ ...value, email: event.target.value })} placeholder="name@school.edu" aria-invalid={Boolean(errors.email)} /><FieldError message={errors.email} /></label>
      <label className="checkbox-label"><input type="checkbox" checked={value.is_active} onChange={(event) => setValue({ ...value, is_active: event.target.checked })} />Active instructor<span>Inactive instructors remain in past records.</span></label>
      <label>Notes<textarea value={value.notes} onChange={(event) => setValue({ ...value, notes: event.target.value })} rows={3} placeholder="Optional" /></label>
      <div className="form-actions"><button type="button" className="button" onClick={onCancel}>Cancel</button><button type="submit" className="button button--primary">Save instructor</button></div>
    </form>
  )
}

function ArchiveDialog({
  semester,
  semesters,
  onCancel,
  onConfirm,
}: {
  semester: Semester
  semesters: Semester[]
  onCancel: () => void
  onConfirm: (replacementId?: string, allowNoCurrent?: boolean) => void
}) {
  const [replacementId, setReplacementId] = useState('')
  const [allowNoCurrent, setAllowNoCurrent] = useState(false)
  const alternatives = semesters.filter((item) => item.id !== semester.id && item.status !== 'Archived')
  const canConfirm = !semester.is_current || Boolean(replacementId) || allowNoCurrent

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="archive-title">
        <div className="editor-card__heading"><div><p className="eyebrow">ARCHIVE SEMESTER</p><h2 id="archive-title">Archive “{semester.name}”</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Close archive dialog">×</button></div>
        {semester.is_current ? <>
          <p className="modal-copy">This is the current semester. Choose a replacement or confirm that you want to leave the current semester unset.</p>
          <label>New current semester<DropdownSelect value={replacementId} onChange={(event) => setReplacementId(event.target.value)}><option value="">Select another semester</option>{alternatives.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.status}</option>)}</DropdownSelect></label>
          <label className="checkbox-label"><input type="checkbox" checked={allowNoCurrent} onChange={(event) => setAllowNoCurrent(event.target.checked)} />Leave the current semester unset for now<span>The dashboard will prompt you to create or select a semester.</span></label>
        </> : <p className="modal-copy">You can still view the semester and its linked records after archiving. They will be read-only.</p>}
        <div className="form-actions"><button type="button" className="button" onClick={onCancel}>Cancel</button><button type="button" className="button button--danger" disabled={!canConfirm} onClick={() => onConfirm(replacementId || undefined, allowNoCurrent)}>Confirm archive</button></div>
      </div>
    </div>
  )
}

export function SettingsPage() {
  const semesters = useLiveQuery(() => db.semesters.orderBy('start_date').reverse().toArray(), [], []) ?? []
  const teachers = useLiveQuery(() => db.teachers.orderBy('name').toArray(), [], []) ?? []
  const [teacherSearch, setTeacherSearch] = useState('')
  const [semesterEditor, setSemesterEditor] = useState<Semester | 'new' | null>(null)
  const [teacherEditor, setTeacherEditor] = useState<Teacher | 'new' | null>(null)
  const [semesterErrors, setSemesterErrors] = useState<FieldErrors>({})
  const [teacherErrors, setTeacherErrors] = useState<FieldErrors>({})
  const [archiveTarget, setArchiveTarget] = useState<Semester | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  const filteredTeachers = teachers.filter((teacher) => teacher.name.toLocaleLowerCase().includes(teacherSearch.toLocaleLowerCase().trim()))

  async function handleSemesterSubmit(value: SemesterDraft) {
    setSemesterErrors({})
    try {
      await saveSemester(value, semesterEditor !== 'new' && semesterEditor ? semesterEditor.id : undefined)
      setSemesterEditor(null)
      setFeedback({ kind: 'success', message: 'Semester saved.' })
    } catch (error) {
      setSemesterErrors(getErrors(error))
    }
  }

  async function handleTeacherSubmit(value: TeacherDraft) {
    setTeacherErrors({})
    try {
      await saveTeacher(value, teacherEditor !== 'new' && teacherEditor ? teacherEditor.id : undefined)
      setTeacherEditor(null)
      setFeedback({ kind: 'success', message: 'Instructor saved.' })
    } catch (error) {
      setTeacherErrors(getErrors(error))
    }
  }

  async function handleSetCurrent(semester: Semester) {
    try {
      await setCurrentSemester(semester.id)
      setFeedback({ kind: 'success', message: `“${semester.name}” is now the current semester.` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  async function handleArchive(replacementId?: string, allowNoCurrent?: boolean) {
    if (!archiveTarget) return
    try {
      await archiveSemester(archiveTarget.id, replacementId, allowNoCurrent)
      setArchiveTarget(null)
      setFeedback({ kind: 'success', message: `“${archiveTarget.name}” has been archived.` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  async function handleRestore(semester: Semester) {
    try {
      await restoreSemester(semester.id)
      setFeedback({ kind: 'success', message: `“${semester.name}” is back in Planning and can be edited.` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  async function handleToggleTeacher(teacher: Teacher) {
    try {
      await setTeacherActive(teacher.id, !teacher.is_active)
      setFeedback({ kind: 'success', message: `${teacher.name} is now ${teacher.is_active ? 'inactive' : 'active'}.` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading"><div><p className="eyebrow">SETTINGS</p><h1>Workspace settings</h1><p className="page-description">Manage semesters and instructors, then set the current semester for your courses, schedule and tasks.</p></div></div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notification">×</button></div>}

      <div className="settings-section">
        <div className="section-heading"><div><p className="eyebrow">ACADEMIC CALENDAR</p><h2>Semesters</h2><p>Only one semester can be current. Archived semesters are read-only.</p></div><button className="button button--primary" type="button" onClick={() => { setSemesterErrors({}); setSemesterEditor('new') }}>+ New semester</button></div>
        {semesterEditor && <SemesterForm key={semesterEditor === 'new' ? 'new' : semesterEditor.id} semester={semesterEditor === 'new' ? undefined : semesterEditor} errors={semesterErrors} onCancel={() => setSemesterEditor(null)} onSubmit={handleSemesterSubmit} />}
        {semesters.length === 0 ? <EmptyState title="No semesters yet" description="Create a semester and set it as current to start planning." /> : <div className="record-list">{semesters.map((semester) => <article className={`record-card ${semester.is_current ? 'record-card--current' : ''} ${semester.status === 'Archived' ? 'record-card--archived' : ''}`} key={semester.id}>
          <div className="record-card__main"><div className="record-card__title"><h3>{semester.name}</h3>{semester.is_current && <span className="badge badge--current">Current</span>}<span className="badge">{semester.status}</span></div><p>{semester.start_date} — {semester.end_date}</p>{semester.notes && <small>{semester.notes}</small>}</div>
          <div className="record-card__actions">{semester.status === 'Archived' ? <><span className="read-only-label">Read-only</span><button className="button button--small" type="button" onClick={() => void handleRestore(semester)}>Restore</button></> : <>{!semester.is_current && <button className="button button--small" type="button" onClick={() => void handleSetCurrent(semester)}>Set as current</button>}<button className="button button--small" type="button" onClick={() => { setSemesterErrors({}); setSemesterEditor(semester) }}>Edit</button><button className="button button--small button--quiet-danger" type="button" onClick={() => setArchiveTarget(semester)}>Archive</button></>}</div>
        </article>)}</div>}
      </div>

      <div className="settings-section">
        <div className="section-heading"><div><p className="eyebrow">TEACHING TEAM</p><h2>Instructors</h2><p>Deactivate an instructor to keep past records while removing them from new assignments.</p></div><button className="button button--primary" type="button" onClick={() => { setTeacherErrors({}); setTeacherEditor('new') }}>+ Add instructor</button></div>
        {teacherEditor && <TeacherForm key={teacherEditor === 'new' ? 'new' : teacherEditor.id} teacher={teacherEditor === 'new' ? undefined : teacherEditor} errors={teacherErrors} onCancel={() => setTeacherEditor(null)} onSubmit={handleTeacherSubmit} />}
        <label className="search-field">Search instructors<input value={teacherSearch} onChange={(event) => setTeacherSearch(event.target.value)} placeholder="Search by name" /></label>
        {teachers.length === 0 ? <EmptyState title="No instructors yet" description="Add coordinators and instructors to assign them to courses and tasks." /> : filteredTeachers.length === 0 ? <EmptyState title="No matching instructors" description="Try another name." /> : <div className="record-list">{filteredTeachers.map((teacher) => <article className={`record-card ${!teacher.is_active ? 'record-card--inactive' : ''}`} key={teacher.id}>
          <div className="record-card__main"><div className="record-card__title"><h3>{teacher.name}</h3><span className={`badge ${teacher.is_active ? 'badge--active' : 'badge--muted'}`}>{teacher.is_active ? 'Active' : 'Inactive'}</span></div><p>{teacher.email ?? 'No email address'}</p>{teacher.notes && <small>{teacher.notes}</small>}</div>
          <div className="record-card__actions"><button className="button button--small" type="button" onClick={() => { setTeacherErrors({}); setTeacherEditor(teacher) }}>Edit</button><button className="button button--small" type="button" onClick={() => void handleToggleTeacher(teacher)}>{teacher.is_active ? 'Deactivate' : 'Activate'}</button></div>
        </article>)}</div>}
      </div>

      <DataPortabilityPanel />

      {archiveTarget && <ArchiveDialog semester={archiveTarget} semesters={semesters} onCancel={() => setArchiveTarget(null)} onConfirm={(replacementId, allowNoCurrent) => void handleArchive(replacementId, allowNoCurrent)} />}
    </section>
  )
}
