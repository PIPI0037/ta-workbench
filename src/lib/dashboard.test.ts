import { describe, expect, it } from 'vitest'
import type { Session, Task } from '../types'
import { selectDashboardData, selectTaskSections, selectTaskStatusSections, selectUpcomingItems } from './dashboard'

const now = new Date('2026-08-20T04:00:00.000Z')

function task(id: string, extra: Partial<Task>): Task {
  return { id, created_at: '2026-08-19T01:00:00.000Z', updated_at: '2026-08-19T01:00:00.000Z', semester_id: 'semester-a', title: id, category: 'Admin', status: 'Inbox', priority: 'Medium', ...extra }
}

function session(id: string, extra: Partial<Session>): Session {
  return { id, created_at: '2026-08-19T01:00:00.000Z', updated_at: '2026-08-19T01:00:00.000Z', course_id: 'course-a', topic: id, activity_type: 'Lecture', status: 'Confirmed', ...extra }
}

describe('dashboard selectors', () => {
  it('groups task workbench sections by task status and unifies upcoming tasks with sessions', () => {
    const items = selectUpcomingItems([
      task('task-soon', { status: 'Not Started', due_at: '2026-08-21T01:00:00.000Z' }),
      task('task-later', { status: 'Waiting', due_at: '2026-08-25T01:00:00.000Z' }),
      task('completed-task', { status: 'Completed', due_at: '2026-08-21T02:00:00.000Z' }),
    ], [
      session('session-soon', { start_at: '2026-08-20T05:00:00.000Z' }),
      session('session-later', { start_at: '2026-08-28T05:00:00.000Z' }),
    ], now)
    expect(items.map((item) => `${item.kind}:${item.kind === 'task' ? item.task.id : item.session.id}`)).toEqual(['session:session-soon', 'task:task-soon', 'task:task-later'])

    const sections = selectTaskStatusSections([
      task('inbox', { status: 'Inbox' }),
      task('waiting', { status: 'Waiting', waiting_for: 'Teacher' }),
      task('completed', { status: 'Completed' }),
    ])
    expect(sections.Inbox.map(({ id }) => id)).toEqual(['inbox'])
    expect(sections.Waiting.map(({ id }) => id)).toEqual(['waiting'])
    expect(sections.Completed.map(({ id }) => id)).toEqual(['completed'])
    expect(sections['In Progress']).toHaveLength(0)
  })

  it('assigns each active task to one section with the documented precedence', () => {
    const tasks = [
      task('overdue', { status: 'In Progress', due_at: '2026-08-19T04:00:00.000Z' }),
      task('waiting-this-week', { status: 'Waiting', waiting_for: 'Coordinator', due_at: '2026-08-22T04:00:00.000Z' }),
      task('next-week', { status: 'Waiting', waiting_for: 'Coordinator', due_at: '2026-08-23T16:00:00.000Z' }),
      task('in-progress', { status: 'In Progress', current_progress: 'Drafting', updated_at: '2026-08-20T03:00:00.000Z' }),
      task('general', { status: 'Not Started', next_action: 'Send email' }),
      task('inbox', { status: 'Inbox' }),
      task('completed', { status: 'Completed', completed_at: '2026-08-19T02:00:00.000Z' }),
      task('cancelled', { status: 'Cancelled', cancel_reason: 'No longer needed' }),
    ]
    const sections = selectTaskSections(tasks, now)
    expect(sections.overdue.map(({ id }) => id)).toEqual(['overdue'])
    expect(sections.dueThisWeek.map(({ id }) => id)).toEqual(['waiting-this-week'])
    expect(sections.waiting.map(({ id }) => id)).toEqual(['next-week'])
    expect(sections.inProgress.map(({ id }) => id)).toEqual(['in-progress'])
    expect(sections.generalWork.map(({ id }) => id)).toEqual(['general'])
    expect(sections.inbox.map(({ id }) => id)).toEqual(['inbox'])
    expect(Object.values(sections).flat()).toHaveLength(6)
  })

  it('uses Monday-to-Monday boundaries and high priority ordering', () => {
    const sections = selectTaskSections([
      task('sunday', { status: 'Inbox', due_at: '2026-08-23T15:59:00.000Z', priority: 'Low' }),
      task('saturday', { status: 'Inbox', due_at: '2026-08-22T15:59:00.000Z', priority: 'High' }),
      task('next-monday', { status: 'Inbox', due_at: '2026-08-23T16:00:00.000Z', priority: 'High' }),
    ], now)
    expect(sections.dueThisWeek.map(({ id }) => id)).toEqual(['saturday', 'sunday'])
    expect(sections.inbox.map(({ id }) => id)).toEqual(['next-monday'])
  })

  it('selects Today, Next, This Week, Unconfirmed and Recently Changed separately', () => {
    const data = selectDashboardData([
      task('waiting', { status: 'Waiting', waiting_for: 'Teacher' }),
    ], [
      session('today', { start_at: '2026-08-20T05:00:00.000Z', venue: 'Room 1' }),
      session('next', { start_at: '2026-08-21T02:00:00.000Z', venue: 'Room 2' }),
      session('unscheduled', { status: 'Tentative' }),
      session('confirmed-without-venue', { start_at: '2026-08-22T02:00:00.000Z', venue: undefined, online_url: undefined }),
      session('cancelled', { status: 'Cancelled', start_at: '2026-08-20T06:00:00.000Z', venue: 'Room 3' }),
      session('changed', { start_at: '2026-08-22T04:00:00.000Z', venue: 'Room 4', last_change_at: '2026-08-14T04:00:00.000Z' }),
      session('topic-only', { start_at: '2026-08-22T05:00:00.000Z', venue: 'Room 5', last_change_at: undefined }),
    ], now)
    expect(data.todaySessions.map(({ id }) => id)).toEqual(['today'])
    expect(data.nextSessions.map(({ id }) => id)).toEqual(['next', 'confirmed-without-venue'])
    expect(data.thisWeekSessions.map(({ id }) => id)).toEqual(['today', 'next', 'confirmed-without-venue', 'changed', 'topic-only'])
    expect(data.unconfirmedSessions.map(({ id }) => id)).toEqual(['confirmed-without-venue', 'unscheduled'])
    expect(data.recentlyChangedSessions.map(({ id }) => id)).toEqual(['changed'])
  })

  it('handles the target dashboard volume without a long synchronous calculation', () => {
    const tasks = Array.from({ length: 5000 }, (_, index) => task(`task-${index}`, { status: index % 3 === 0 ? 'Inbox' : 'Not Started', next_action: index % 3 === 0 ? undefined : 'Continue work' }))
    const sessions = Array.from({ length: 1000 }, (_, index) => session(`session-${index}`, { start_at: `2026-08-${String((index % 7) + 17).padStart(2, '0')}T05:00:00.000Z`, venue: 'Room 1' }))
    const start = performance.now()
    const result = selectDashboardData(tasks, sessions, now)
    expect(result.taskSections.inbox.length + result.taskSections.generalWork.length).toBe(5000)
    expect(performance.now() - start).toBeLessThan(1000)
  })
})
