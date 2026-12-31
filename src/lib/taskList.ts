import type { Task, TaskPriority, TaskStatus } from '../types'
import { compareDeadlines } from './date'

export const taskStatuses: TaskStatus[] = ['Inbox', 'Not Started', 'In Progress', 'Waiting', 'Completed', 'Cancelled']

export type TaskListSort = 'due-asc' | 'due-desc' | 'priority-desc' | 'updated-desc' | 'title-asc'

export const taskSortOptions: Array<{ value: TaskListSort; label: string }> = [
  { value: 'due-asc', label: 'Earliest due date' },
  { value: 'due-desc', label: 'Latest due date' },
  { value: 'priority-desc', label: 'Priority (high first)' },
  { value: 'updated-desc', label: 'Recently updated' },
  { value: 'title-asc', label: 'Task name (A–Z)' },
]

const priorityRank: Record<TaskPriority, number> = { High: 0, Medium: 1, Low: 2 }

function compareDue(left: Task, right: Task, direction: 1 | -1): number {
  if (left.due_at && right.due_at) return direction * compareDeadlines(left.due_at, right.due_at)
  if (left.due_at) return -1
  if (right.due_at) return 1
  if (left.follow_up_at && right.follow_up_at) return direction * compareDeadlines(left.follow_up_at, right.follow_up_at)
  if (left.follow_up_at) return -1
  if (right.follow_up_at) return 1
  return 0
}

function compareTasks(left: Task, right: Task, sort: TaskListSort): number {
  if (sort === 'due-asc') return compareDue(left, right, 1) || right.updated_at.localeCompare(left.updated_at)
  if (sort === 'due-desc') return compareDue(left, right, -1) || right.updated_at.localeCompare(left.updated_at)
  if (sort === 'priority-desc') return priorityRank[left.priority] - priorityRank[right.priority] || compareDue(left, right, 1) || right.updated_at.localeCompare(left.updated_at)
  if (sort === 'title-asc') return left.title.localeCompare(right.title) || right.updated_at.localeCompare(left.updated_at)
  return right.updated_at.localeCompare(left.updated_at) || compareDue(left, right, 1)
}

export function sortTasks(tasks: Task[], sort: TaskListSort): Task[] {
  return tasks.slice().sort((left, right) => compareTasks(left, right, sort))
}
