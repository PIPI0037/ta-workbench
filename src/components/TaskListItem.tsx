import { Link } from 'react-router-dom'
import { formatDateTime, isOverdue } from '../lib/date'
import { categorySlug, normaliseTaskCategory, taskCategoryLabel } from '../lib/category'
import type { Course, Task, Teacher } from '../types'

export function TaskListItem({ task, course, teacher, now }: { task: Task; course?: Course; teacher?: Teacher; now: Date }) {
  const overdue = isOverdue(task, now)
  const category = normaliseTaskCategory(task.category)
  return <Link className={`task-list-item task-list-item--category-${categorySlug(category)} ${overdue ? 'task-list-item--overdue' : ''}`} to={`/tasks/${task.id}`}><div className="task-list-item__main"><div className="task-list-item__title"><h3>{task.title}</h3><span className={`badge ${task.status === 'Completed' ? 'badge--active' : task.status === 'Cancelled' ? 'badge--muted' : task.status === 'Waiting' ? 'badge--warning' : ''}`}>{task.status}</span><span className={`priority-dot priority-dot--${task.priority.toLowerCase()}`} title={`Priority ${task.priority}`} aria-label={`优先级 ${task.priority}`} /></div><p><span className={`category-label category-label--${categorySlug(category)}`}>{taskCategoryLabel(category)}</span>{course ? ` · ${course.code} · ${course.name}` : ' · 综合事务'}{teacher ? ` · ${teacher.name}` : ''}</p></div><div className="task-list-item__meta"><span>{task.due_at ? `${overdue ? '逾期 · ' : ''}${formatDateTime(task.due_at)}` : task.follow_up_at ? `跟进 · ${formatDateTime(task.follow_up_at)}` : '无截止时间'}</span><span>{task.next_action ?? (task.status === 'Waiting' ? `等待：${task.waiting_for}` : '未设置下一步')}</span></div></Link>
}
