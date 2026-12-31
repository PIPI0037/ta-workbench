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
  return { form: error instanceof Error ? error.message : '保存失败，请稍后重试' }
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
      <div className="editor-card__heading"><div><p className="eyebrow">{semester ? 'EDIT SEMESTER' : 'NEW SEMESTER'}</p><h2>{semester ? '编辑学期' : '建立新学期'}</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="关闭表单">×</button></div>
      <FieldError message={errors.form} />
      <div className="form-grid">
        <label>学期名称<input autoFocus value={value.name} onChange={(event) => setValue({ ...value, name: event.target.value })} placeholder="例如：2026 秋季学期" aria-invalid={Boolean(errors.name)} /> <FieldError message={errors.name} /></label>
        <label>状态<DropdownSelect value={value.status} onChange={(event) => setValue({ ...value, status: event.target.value as Semester['status'] })} aria-invalid={Boolean(errors.status)}><option value="Planning">Planning · 规划中</option><option value="Active">Active · 进行中</option><option value="Archived">Archived · 已归档</option></DropdownSelect><FieldError message={errors.status} /></label>
        <label>开始日期<input type="date" value={value.start_date} onChange={(event) => setValue({ ...value, start_date: event.target.value })} aria-invalid={Boolean(errors.start_date)} /><FieldError message={errors.start_date} /></label>
        <label>结束日期<input type="date" value={value.end_date} onChange={(event) => setValue({ ...value, end_date: event.target.value })} aria-invalid={Boolean(errors.end_date)} /><FieldError message={errors.end_date} /></label>
        <label>教学周起始日期（可选）<input type="date" value={value.teaching_start_date} onChange={(event) => setValue({ ...value, teaching_start_date: event.target.value })} aria-invalid={Boolean(errors.teaching_start_date)} /><FieldError message={errors.teaching_start_date} /></label>
      </div>
      <label className="checkbox-label"><input type="checkbox" checked={value.is_current} onChange={(event) => setValue({ ...value, is_current: event.target.checked })} />设为当前学期<span>保存时会自动取消其他学期的 current 标记。</span></label>
      <FieldError message={errors.is_current} />
      <label>备注<textarea value={value.notes} onChange={(event) => setValue({ ...value, notes: event.target.value })} rows={3} placeholder="可选" /></label>
      <div className="form-actions"><button type="button" className="button" onClick={onCancel}>取消</button><button type="submit" className="button button--primary">保存学期</button></div>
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
      <div className="editor-card__heading"><div><p className="eyebrow">{teacher ? 'EDIT TEACHER' : 'NEW TEACHER'}</p><h2>{teacher ? '编辑教师' : '添加教师'}</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="关闭表单">×</button></div>
      <FieldError message={errors.form} />
      <label>姓名<input autoFocus value={value.name} onChange={(event) => setValue({ ...value, name: event.target.value })} placeholder="例如：Ms. Lee" aria-invalid={Boolean(errors.name)} /><FieldError message={errors.name} /></label>
      <label>邮箱（可选）<input type="email" value={value.email ?? ''} onChange={(event) => setValue({ ...value, email: event.target.value })} placeholder="name@school.edu" aria-invalid={Boolean(errors.email)} /><FieldError message={errors.email} /></label>
      <label className="checkbox-label"><input type="checkbox" checked={value.is_active} onChange={(event) => setValue({ ...value, is_active: event.target.checked })} />启用此教师<span>停用后仍会保留在历史记录中。</span></label>
      <label>备注<textarea value={value.notes} onChange={(event) => setValue({ ...value, notes: event.target.value })} rows={3} placeholder="可选" /></label>
      <div className="form-actions"><button type="button" className="button" onClick={onCancel}>取消</button><button type="submit" className="button button--primary">保存教师</button></div>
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
        <div className="editor-card__heading"><div><p className="eyebrow">ARCHIVE SEMESTER</p><h2 id="archive-title">归档「{semester.name}」</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="关闭归档对话框">×</button></div>
        {semester.is_current ? <>
          <p className="modal-copy">这是当前学期。请切换到另一个学期，或明确确认归档后暂时不设置当前学期。</p>
          <label>归档后设为当前学期<DropdownSelect value={replacementId} onChange={(event) => setReplacementId(event.target.value)}><option value="">请选择其他学期</option>{alternatives.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.status}</option>)}</DropdownSelect></label>
          <label className="checkbox-label"><input type="checkbox" checked={allowNoCurrent} onChange={(event) => setAllowNoCurrent(event.target.checked)} />我确认暂时不设置当前学期<span>首页会显示创建/选择当前学期的引导。</span></label>
        </> : <p className="modal-copy">归档后，该学期及其后续关联数据默认只读，但仍可在历史记录中查看。</p>}
        <div className="form-actions"><button type="button" className="button" onClick={onCancel}>取消</button><button type="button" className="button button--danger" disabled={!canConfirm} onClick={() => onConfirm(replacementId || undefined, allowNoCurrent)}>确认归档</button></div>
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
      setFeedback({ kind: 'success', message: '学期已保存，当前学期约束已同步更新。' })
    } catch (error) {
      setSemesterErrors(getErrors(error))
    }
  }

  async function handleTeacherSubmit(value: TeacherDraft) {
    setTeacherErrors({})
    try {
      await saveTeacher(value, teacherEditor !== 'new' && teacherEditor ? teacherEditor.id : undefined)
      setTeacherEditor(null)
      setFeedback({ kind: 'success', message: '教师已保存。' })
    } catch (error) {
      setTeacherErrors(getErrors(error))
    }
  }

  async function handleSetCurrent(semester: Semester) {
    try {
      await setCurrentSemester(semester.id)
      setFeedback({ kind: 'success', message: `已将「${semester.name}」设为当前学期。` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  async function handleArchive(replacementId?: string, allowNoCurrent?: boolean) {
    if (!archiveTarget) return
    try {
      await archiveSemester(archiveTarget.id, replacementId, allowNoCurrent)
      setArchiveTarget(null)
      setFeedback({ kind: 'success', message: `「${archiveTarget.name}」已归档。` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  async function handleRestore(semester: Semester) {
    try {
      await restoreSemester(semester.id)
      setFeedback({ kind: 'success', message: `「${semester.name}」已恢复为 Planning，可继续编辑。` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  async function handleToggleTeacher(teacher: Teacher) {
    try {
      await setTeacherActive(teacher.id, !teacher.is_active)
      setFeedback({ kind: 'success', message: `${teacher.name} 已${teacher.is_active ? '停用' : '启用'}。` })
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrors(error).form })
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading"><div><p className="eyebrow">SETTINGS</p><h1>工作上下文</h1><p className="page-description">先建立学期与教师，后续课程、日程和任务都会挂在可靠的当前学期上。</p></div></div>
      {feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="关闭提示">×</button></div>}

      <div className="settings-section">
        <div className="section-heading"><div><p className="eyebrow">SEMESTERS</p><h2>学期</h2><p>最多一个 current；Archived 学期默认只读。</p></div><button className="button button--primary" type="button" onClick={() => { setSemesterErrors({}); setSemesterEditor('new') }}>＋ 新建学期</button></div>
        {semesterEditor && <SemesterForm key={semesterEditor === 'new' ? 'new' : semesterEditor.id} semester={semesterEditor === 'new' ? undefined : semesterEditor} errors={semesterErrors} onCancel={() => setSemesterEditor(null)} onSubmit={handleSemesterSubmit} />}
        {semesters.length === 0 ? <EmptyState title="还没有学期" description="创建第一个学期后，就可以把它设为当前工作上下文。" /> : <div className="record-list">{semesters.map((semester) => <article className={`record-card ${semester.is_current ? 'record-card--current' : ''} ${semester.status === 'Archived' ? 'record-card--archived' : ''}`} key={semester.id}>
          <div className="record-card__main"><div className="record-card__title"><h3>{semester.name}</h3>{semester.is_current && <span className="badge badge--current">当前</span>}<span className="badge">{semester.status}</span></div><p>{semester.start_date} — {semester.end_date}</p>{semester.notes && <small>{semester.notes}</small>}</div>
          <div className="record-card__actions">{semester.status === 'Archived' ? <><span className="read-only-label">只读</span><button className="button button--small" type="button" onClick={() => void handleRestore(semester)}>恢复编辑</button></> : <>{!semester.is_current && <button className="button button--small" type="button" onClick={() => void handleSetCurrent(semester)}>设为当前</button>}<button className="button button--small" type="button" onClick={() => { setSemesterErrors({}); setSemesterEditor(semester) }}>编辑</button><button className="button button--small button--quiet-danger" type="button" onClick={() => setArchiveTarget(semester)}>归档</button></>}</div>
        </article>)}</div>}
      </div>

      <div className="settings-section">
        <div className="section-heading"><div><p className="eyebrow">TEACHERS</p><h2>教师</h2><p>停用教师不会删除历史记录；新建记录时可只展示启用中的教师。</p></div><button className="button button--primary" type="button" onClick={() => { setTeacherErrors({}); setTeacherEditor('new') }}>＋ 添加教师</button></div>
        {teacherEditor && <TeacherForm key={teacherEditor === 'new' ? 'new' : teacherEditor.id} teacher={teacherEditor === 'new' ? undefined : teacherEditor} errors={teacherErrors} onCancel={() => setTeacherEditor(null)} onSubmit={handleTeacherSubmit} />}
        <label className="search-field">搜索教师<input value={teacherSearch} onChange={(event) => setTeacherSearch(event.target.value)} placeholder="按姓名搜索" /></label>
        {teachers.length === 0 ? <EmptyState title="还没有教师" description="添加课程协调人或合作教师，后续任务可以直接引用他们。" /> : filteredTeachers.length === 0 ? <EmptyState title="没有匹配的教师" description="换一个姓名关键词试试。" /> : <div className="record-list">{filteredTeachers.map((teacher) => <article className={`record-card ${!teacher.is_active ? 'record-card--inactive' : ''}`} key={teacher.id}>
          <div className="record-card__main"><div className="record-card__title"><h3>{teacher.name}</h3><span className={`badge ${teacher.is_active ? 'badge--active' : 'badge--muted'}`}>{teacher.is_active ? '启用' : '停用'}</span></div><p>{teacher.email ?? '未填写邮箱'}</p>{teacher.notes && <small>{teacher.notes}</small>}</div>
          <div className="record-card__actions"><button className="button button--small" type="button" onClick={() => { setTeacherErrors({}); setTeacherEditor(teacher) }}>编辑</button><button className="button button--small" type="button" onClick={() => void handleToggleTeacher(teacher)}>{teacher.is_active ? '停用' : '启用'}</button></div>
        </article>)}</div>}
      </div>

      <DataPortabilityPanel />

      {archiveTarget && <ArchiveDialog semester={archiveTarget} semesters={semesters} onCancel={() => setArchiveTarget(null)} onConfirm={(replacementId, allowNoCurrent) => void handleArchive(replacementId, allowNoCurrent)} />}
    </section>
  )
}
