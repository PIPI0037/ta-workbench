import {describe, expect, it} from 'vitest'
import {groupWeek, nextMonday, sectionFor, type Task} from './weekly'
const today = '2026-08-19'
const pending: Task = Object.freeze({id:'brief', title:'Review handout', status:'Waiting', due:'2026-08-21'})
describe('weekly placement', () => {
  it('keeps an urgent request visible without overwriting Waiting', () => {
    expect(sectionFor(pending, today)).toBe('Due This Week')
    expect(pending.status).toBe('Waiting')
    expect(sectionFor({...pending, due:'2026-08-24'}, today)).toBe('Waiting')
  })
  it('keeps a date-only task open until the end of the day', () => {
    expect(sectionFor(pending, '2026-08-21')).toBe('Due This Week')
    expect(sectionFor(pending, '2026-08-22')).toBe('Overdue')
  })
  it('resets on Monday, including across the year boundary', () => {
    expect(nextMonday('2026-12-31')).toBe('2027-01-04')
    expect(nextMonday('2027-01-04')).toBe('2027-01-11')
    expect(sectionFor({...pending, due:'2026-08-23'}, today)).toBe('Due This Week')
  })
  it('excludes closed tasks even after their deadlines', () => {
    for (const status of ['Completed','Cancelled'] as const)
      expect(sectionFor({...pending,status}, '2026-08-31')).toBeNull()
  })
  it('assigns each active task once across the entire board', () => {
    const tasks: Task[] = [pending, {...pending, id:'room',due:undefined},
      {...pending,id:'plan',status:'Not Started',due:undefined},
      {...pending,id:'film',status:'Completed'}]
    const groups = groupWeek(tasks,today)
    expect([...groups.values()].flat().map(x=>x.id)).toEqual(['brief','room','plan'])
  })
  it('rejects invalid calendar dates', () => {
    expect(()=>sectionFor({...pending,due:'2026-02-29'},today)).toThrow(RangeError)
  })
})
