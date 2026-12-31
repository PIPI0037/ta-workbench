import { addDays, differenceInCalendarWeeks, format, isBefore, parseISO, startOfDay } from 'date-fns'
import type { Session, Task } from '../types'

export const APP_TIME_ZONE = 'Asia/Hong_Kong'
const HONG_KONG_OFFSET_MS = 8 * 60 * 60 * 1000

export interface DateRange {
  start: Date
  end: Date
}

function hongKongDateParts(value: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value)
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  return { year: get('year'), month: get('month'), day: get('day') }
}

export function weekRange(now: Date): DateRange {
  const { year, month, day } = hongKongDateParts(now)
  const hongKongCalendarDate = new Date(Date.UTC(year, month - 1, day))
  const dayOfWeek = hongKongCalendarDate.getUTCDay()
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
  const mondayCalendarDate = addDays(hongKongCalendarDate, -daysSinceMonday)
  const start = new Date(mondayCalendarDate.getTime() - HONG_KONG_OFFSET_MS)
  return { start, end: addDays(start, 7) }
}

export function isDateOnly(value?: string): boolean {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value))
}

// Date-only submissions stay open through the Hong Kong calendar day.
// Never persist or display this comparison boundary as a specified time.
export function deadlineInstant(value: string): Date {
  return isDateOnly(value) ? new Date(`${value}T23:59:59.999+08:00`) : parseISO(value)
}

export function compareDeadlines(left: string, right: string): number {
  return deadlineInstant(left).getTime() - deadlineInstant(right).getTime()
}

export function isInRange(value: string | undefined, range: DateRange): boolean {
  if (!value) return false
  const date = deadlineInstant(value)
  return date >= range.start && date < range.end
}

export function isOverdue(task: Pick<Task, 'due_at' | 'status'>, now: Date): boolean {
  return Boolean(task.due_at && isBefore(deadlineInstant(task.due_at), now) && !['Completed', 'Cancelled'].includes(task.status))
}

export function isRecentlyChanged(session: Pick<Session, 'last_change_at'>, now: Date): boolean {
  if (!session.last_change_at) return false
  const changedAt = parseISO(session.last_change_at)
  return changedAt >= addDays(now, -7) && changedAt <= now
}

export function isPastConfirmed(session: Pick<Session, 'status' | 'start_at'>, now: Date): boolean {
  return session.status === 'Confirmed' && Boolean(session.start_at && parseISO(session.start_at).getTime() < now.getTime())
}

export function teachingWeekNumber(startDate: string | undefined, sessionStart: string | undefined): number | undefined {
  if (!startDate || !sessionStart) return undefined
  return differenceInCalendarWeeks(parseISO(sessionStart), startOfDay(parseISO(startDate)), { weekStartsOn: 1 }) + 1
}

export function displayWeekNumber(override: number | undefined, teachingStartDate: string | undefined, sessionStart: string | undefined): number | undefined {
  return override ?? teachingWeekNumber(teachingStartDate, sessionStart)
}

export function formatDateTime(value: string | undefined): string {
  if (!value) return 'Not set'
  if (isDateOnly(value)) return `${value} (time unspecified)`
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parseISO(value))
}

export function formatDate(value: string | undefined): string {
  if (!value) return 'Not set'
  return format(parseISO(value), 'yyyy-MM-dd')
}

export function toDateTimeLocal(value: string | undefined): string {
  if (!value) return ''
  if (isDateOnly(value)) return value
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(parseISO(value))
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

export function fromDateTimeLocal(value: string): string | undefined {
  if (!value) return undefined
  if (isDateOnly(value)) return value
  return new Date(`${value}:00+08:00`).toISOString()
}

export function todayRange(now: Date): DateRange {
  const { year, month, day } = hongKongDateParts(now)
  const hongKongCalendarDate = new Date(Date.UTC(year, month - 1, day))
  const start = new Date(hongKongCalendarDate.getTime() - HONG_KONG_OFFSET_MS)
  return { start, end: addDays(start, 1) }
}

export function dateKeyInHongKong(value: string | Date): string {
  if (typeof value === 'string' && isDateOnly(value)) return value
  const date = typeof value === 'string' ? parseISO(value) : value
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function calendarDateFromKey(value: string): Date {
  return new Date(`${value}T00:00:00Z`)
}

export function calendarDateKey(value: Date): string {
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`
}

export function addCalendarDays(value: Date, amount: number): Date {
  const next = new Date(value)
  next.setUTCDate(next.getUTCDate() + amount)
  return next
}

export function weekCalendarDates(anchor: Date): Date[] {
  const dayOfWeek = anchor.getUTCDay()
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
  const monday = addCalendarDays(anchor, -daysSinceMonday)
  return Array.from({ length: 7 }, (_, index) => addCalendarDays(monday, index))
}

export function monthCalendarDates(anchor: Date): Date[] {
  const first = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1))
  const dayOfWeek = first.getUTCDay()
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
  const gridStart = addCalendarDays(first, -daysSinceMonday)
  return Array.from({ length: 42 }, (_, index) => addCalendarDays(gridStart, index))
}

export function formatCalendarDay(value: Date): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', day: 'numeric', weekday: 'short' }).format(value)
}

export function formatCalendarMonth(value: Date): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', year: 'numeric', month: 'long' }).format(value)
}

export function formatTime(value: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: APP_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(parseISO(value))
}
