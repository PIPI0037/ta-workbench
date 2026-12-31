import { useState, type FormEvent } from 'react'
import { DropdownSelect } from './DropdownSelect'
import type { Course, Semester } from '../types'

export type CourseDraft = Pick<Course, 'semester_id' | 'code' | 'name' | 'category' | 'status' | 'onedrive_url' | 'moodle_url' | 'understanding' | 'teaching_structure' | 'assessment_overview' | 'responsibilities' | 'notes'>
type FieldErrors = Record<string, string>

function draftFromCourse(course?: Course, defaultSemesterId?: string): CourseDraft {
  return course ? {
    semester_id: course.semester_id,
    code: course.code,
    name: course.name,
    category: course.category ?? 'Course',
    status: course.status,
    onedrive_url: course.onedrive_url ?? '',
    moodle_url: course.moodle_url ?? '',
    understanding: course.understanding ?? '',
    teaching_structure: course.teaching_structure ?? '',
    assessment_overview: course.assessment_overview ?? '',
    responsibilities: course.responsibilities ?? '',
    notes: course.notes ?? '',
  } : {
    semester_id: defaultSemesterId ?? '',
    code: '',
    name: '',
    category: 'Course',
    status: 'Planning',
    onedrive_url: '',
    moodle_url: '',
    understanding: '',
    teaching_structure: '',
    assessment_overview: '',
    responsibilities: '',
    notes: '',
  }
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="field-error" role="alert">{message}</p> : null
}

export function CourseForm({
  course,
  semesters,
  defaultSemesterId,
  errors,
  onCancel,
  onSubmit,
}: {
  course?: Course
  semesters: Semester[]
  defaultSemesterId?: string
  errors: FieldErrors
  onCancel: () => void
  onSubmit: (value: CourseDraft) => void
}) {
  const [value, setValue] = useState<CourseDraft>(() => draftFromCourse(course, defaultSemesterId))
  const editableSemesters = semesters.filter((semester) => semester.status !== 'Archived' || semester.id === course?.semester_id)

  function update<Key extends keyof CourseDraft>(key: Key, nextValue: CourseDraft[Key]) {
    setValue((current) => ({ ...current, [key]: nextValue }))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(value)
  }

  return (
    <form className="editor-card" onSubmit={submit} noValidate>
      <div className="editor-card__heading"><div><p className="eyebrow">{course ? 'EDIT COURSE' : 'NEW COURSE'}</p><h2>{course ? 'Edit course' : 'New course'}</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Close form">×</button></div>
      <FieldError message={errors.form} />
      <div className="form-grid">
        <label>Course code<input autoFocus value={value.code} onChange={(event) => update('code', event.target.value)} placeholder="e.g. EDU101" aria-invalid={Boolean(errors.code)} /><FieldError message={errors.code} /></label>
        <label>Course name<input value={value.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Learning Design" aria-invalid={Boolean(errors.name)} /><FieldError message={errors.name} /></label>
        <label>Semester<DropdownSelect value={value.semester_id} onChange={(event) => update('semester_id', event.target.value)} aria-invalid={Boolean(errors.semester_id)}><option value="">Select a semester</option>{editableSemesters.map((semester) => <option value={semester.id} key={semester.id}>{semester.name} · {semester.status}</option>)}</DropdownSelect><FieldError message={errors.semester_id} /></label>
        <label>Course type<DropdownSelect value={value.category ?? 'Course'} onChange={(event) => update('category', event.target.value as Course['category'])}><option value="Course">Course</option><option value="Field Trip">Field Trip</option></DropdownSelect></label>
        <label>Course status<DropdownSelect value={value.status} onChange={(event) => update('status', event.target.value as Course['status'])}><option value="Planning">Planning</option><option value="Active">Active</option><option value="Completed">Completed</option><option value="Archived">Archived</option></DropdownSelect></label>
      </div>
      <div className="form-grid">
        <label>OneDrive link (optional)<input type="url" value={value.onedrive_url} onChange={(event) => update('onedrive_url', event.target.value)} placeholder="https://..." aria-invalid={Boolean(errors.onedrive_url)} /><FieldError message={errors.onedrive_url} /></label>
        <label>Moodle link (optional)<input type="url" value={value.moodle_url} onChange={(event) => update('moodle_url', event.target.value)} placeholder="https://..." aria-invalid={Boolean(errors.moodle_url)} /><FieldError message={errors.moodle_url} /></label>
      </div>
      <label>Course overview<textarea rows={3} value={value.understanding} onChange={(event) => update('understanding', event.target.value)} placeholder="Teaching priorities, student needs and other context for this course" /></label>
      <div className="form-grid">
        <label>Teaching format<textarea rows={3} value={value.teaching_structure} onChange={(event) => update('teaching_structure', event.target.value)} placeholder="Optional" /></label>
        <label>Assessment overview<textarea rows={3} value={value.assessment_overview} onChange={(event) => update('assessment_overview', event.target.value)} placeholder="Optional" /></label>
        <label>My responsibilities<textarea rows={3} value={value.responsibilities} onChange={(event) => update('responsibilities', event.target.value)} placeholder="Optional" /></label>
        <label>Notes<textarea rows={3} value={value.notes} onChange={(event) => update('notes', event.target.value)} placeholder="Optional" /></label>
      </div>
      <div className="form-actions"><button type="button" className="button" onClick={onCancel}>Cancel</button><button type="submit" className="button button--primary">Save course</button></div>
    </form>
  )
}
