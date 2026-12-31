import { useState, type FormEvent } from 'react'
import { DropdownSelect } from './DropdownSelect'
import { fromDateTimeLocal, toDateTimeLocal } from '../lib/date'
import type { Task, TaskStatus } from '../types'
import type { ProgressInput } from '../lib/task'

type FieldErrors = Record<string, string>

export function TaskProgressForm({ task, errors, onSubmit }: { task: Task; errors: FieldErrors; onSubmit: (value: ProgressInput) => void }) {
  const [status, setStatus] = useState<TaskStatus>(task.status)
  const [body, setBody] = useState('')
  const [nextAction, setNextAction] = useState(task.next_action ?? '')
  const [currentProgress, setCurrentProgress] = useState(task.current_progress ?? '')
  const [waitingFor, setWaitingFor] = useState(task.waiting_for ?? '')
  const [followUpAt, setFollowUpAt] = useState(toDateTimeLocal(task.follow_up_at))
  const [cancelReason, setCancelReason] = useState(task.cancel_reason ?? '')
  const [deliverableUrl, setDeliverableUrl] = useState(task.deliverable_url ?? '')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit({ task_id: task.id, body, status_after: status, next_action_after: nextAction, current_progress_after: currentProgress, waiting_for_after: waitingFor, follow_up_at_after: fromDateTimeLocal(followUpAt), cancel_reason_after: cancelReason, deliverable_url_after: deliverableUrl })
  }

  return <form className="progress-form" onSubmit={submit} noValidate><div className="progress-form__heading"><div><p className="eyebrow">SAVE PROGRESS</p><h2>保存进展</h2></div><span className="form-hint">会追加一条不可编辑的 TaskUpdate</span></div><p className="field-error" role="alert">{errors.form}</p>{errors.form ? null : null}<label>进展内容<textarea autoFocus rows={3} value={body} onChange={(event) => setBody(event.target.value)} placeholder="记录你做了什么、收到了什么回复或下一步判断" aria-invalid={Boolean(errors.body)} /><FieldError message={errors.body} /></label><div className="form-grid"><label>保存后的状态<DropdownSelect value={status} onChange={(event) => setStatus(event.target.value as TaskStatus)}><option value="Inbox">Inbox</option><option value="Not Started">Not Started</option><option value="In Progress">In Progress</option><option value="Waiting">Waiting</option><option value="Completed">Completed</option><option value="Cancelled">Cancelled</option></DropdownSelect></label><label>保存后的下一步<input value={nextAction} onChange={(event) => setNextAction(event.target.value)} placeholder="可选；Not Started 必填" aria-invalid={Boolean(errors.next_action_after)} /><FieldError message={errors.next_action_after} /></label><label>保存后的当前进展<textarea rows={2} value={currentProgress} onChange={(event) => setCurrentProgress(event.target.value)} placeholder="可选；In Progress 可用进展内容自动填入" aria-invalid={Boolean(errors.current_progress_after)} /><FieldError message={errors.current_progress_after} /></label><label>保存后的等待对象<textarea rows={2} value={waitingFor} onChange={(event) => setWaitingFor(event.target.value)} placeholder="可选；Waiting 必填" aria-invalid={Boolean(errors.waiting_for_after)} /><FieldError message={errors.waiting_for_after} /></label></div><div className="form-grid"><label>跟进时间（可选）<input type="datetime-local" step="900" value={followUpAt} onChange={(event) => setFollowUpAt(event.target.value)} /></label><label>交付链接（可选）<input type="url" value={deliverableUrl} onChange={(event) => setDeliverableUrl(event.target.value)} placeholder="https://..." aria-invalid={Boolean(errors.deliverable_url_after)} /><FieldError message={errors.deliverable_url_after} /></label></div>{status === 'Cancelled' && <label>取消原因<textarea rows={2} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} aria-invalid={Boolean(errors.cancel_reason_after)} /><FieldError message={errors.cancel_reason_after} /></label>}<div className="form-actions"><button className="button button--primary" type="submit">保存进展</button></div></form>
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="field-error" role="alert">{message}</p> : null
}
