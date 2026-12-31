import { describe, expect, it } from 'vitest'
import type { Task } from '../types'
import { sortTasks } from './taskList'

function task(id: string, extra: Partial<Task> = {}): Task {
  return {
    id,
    semester_id: 'semester-a',
    title: id,
    category: 'Admin',
    status: 'Inbox',
    priority: 'Medium',
    created_at: '2026-08-20T01:00:00.000Z',
    updated_at: '2026-08-20T01:00:00.000Z',
    ...extra,
  }
}

describe('task list sorting', () => {
  const tasks = [
    task('later', { due_at: '2026-09-20T09:00:00.000Z', priority: 'Low', updated_at: '2026-08-20T03:00:00.000Z' }),
    task('soon', { due_at: '2026-09-01T09:00:00.000Z', priority: 'High', updated_at: '2026-08-20T02:00:00.000Z' }),
    task('no due date', { priority: 'Medium', updated_at: '2026-08-20T04:00:00.000Z' }),
  ]

  it('sorts due dates with undated tasks last', () => {
    expect(sortTasks(tasks, 'due-asc').map((item) => item.id)).toEqual(['soon', 'later', 'no due date'])
    expect(sortTasks(tasks, 'due-desc').map((item) => item.id)).toEqual(['later', 'soon', 'no due date'])
  })

  it('sorts by priority from high to low', () => {
    expect(sortTasks(tasks, 'priority-desc').map((item) => item.id)).toEqual(['soon', 'no due date', 'later'])
  })

  it('does not mutate the source array when sorting', () => {
    const original = tasks.map((item) => item.id)
    sortTasks(tasks, 'title-asc')
    expect(tasks.map((item) => item.id)).toEqual(original)
  })
})
