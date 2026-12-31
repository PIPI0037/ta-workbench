import { describe, expect, it } from 'vitest'
import { displayWeekNumber, isOverdue, isRecentlyChanged, weekRange } from './date'

describe('date rules', () => {
  const now = new Date('2026-08-20T04:00:00.000Z')

  it('uses Monday 00:00 through next Monday 00:00 as the week range', () => {
    const range = weekRange(new Date('2026-08-23T15:00:00.000Z'))
    expect(range.start.toISOString()).toBe('2026-08-16T16:00:00.000Z')
    expect(range.end.toISOString()).toBe('2026-08-23T16:00:00.000Z')
  })

  it('only marks unfinished tasks with a past due date as overdue', () => {
    expect(isOverdue({ due_at: '2026-08-20T03:59:59.000Z', status: 'In Progress' }, now)).toBe(true)
    expect(isOverdue({ due_at: '2026-08-20T03:59:59.000Z', status: 'Completed' }, now)).toBe(false)
    expect(isOverdue({ due_at: '2026-08-20T03:59:59.000Z', status: 'Cancelled' }, now)).toBe(false)
  })

  it('uses the explicit last change timestamp for the seven-day window', () => {
    expect(isRecentlyChanged({ last_change_at: '2026-08-14T04:00:00.000Z' }, now)).toBe(true)
    expect(isRecentlyChanged({ last_change_at: '2026-08-13T03:59:59.000Z' }, now)).toBe(false)
    expect(isRecentlyChanged({ last_change_at: undefined }, now)).toBe(false)
  })

  it('prefers a manual week override and otherwise calculates from teaching start', () => {
    expect(displayWeekNumber(undefined, '2026-08-17', '2026-08-24T02:00:00.000Z')).toBe(2)
    expect(displayWeekNumber(8, '2026-08-17', '2026-08-24T02:00:00.000Z')).toBe(8)
    expect(displayWeekNumber(undefined, undefined, '2026-08-24T02:00:00.000Z')).toBeUndefined()
  })
})
