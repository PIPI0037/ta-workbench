import { addHours, addDays, parseISO } from 'date-fns'
import type { Session, Task, TaskStatus } from '../types'
import { compareDeadlines, deadlineInstant, isInRange, isOverdue, isRecentlyChanged, todayRange, weekRange } from './date'

export type TaskSectionKey = 'overdue' | 'dueThisWeek' | 'waiting' | 'inProgress' | 'generalWork' | 'inbox'
export const taskStatusOrder: TaskStatus[] = ['Inbox', 'Not Started', 'In Progress', 'Waiting', 'Completed', 'Cancelled']

export type DashboardUpcomingItem =
  | { kind: 'session'; at: string; session: Session }
  | { kind: 'task'; at: string; task: Task }

export const taskSectionLabels: Record<TaskSectionKey, string> = {
  overdue: 'Overdue',
  dueThisWeek: 'Due This Week',
  waiting: 'Waiting',
  inProgress: 'In Progress',
  generalWork: 'General Work',
  inbox: 'Inbox / Not Started',
}

export interface TaskSections {
  overdue: Task[]
  dueThisWeek: Task[]
  waiting: Task[]
  inProgress: Task[]
  generalWork: Task[]
  inbox: Task[]
}

export type TaskStatusSections = Record<TaskStatus, Task[]>

export interface DashboardSelection {
  todaySessions: Session[]
  nextSessions: Session[]
  thisWeekSessions: Session[]
  unconfirmedSessions: Session[]
  recentlyChangedSessions: Session[]
  taskSections: TaskSections
}

function sortByStart(left: Session, right: Session): number {
  if (left.start_at && right.start_at) return left.start_at.localeCompare(right.start_at)
  if (left.start_at) return -1
  if (right.start_at) return 1
  return right.updated_at.localeCompare(left.updated_at)
}

function sortByPriorityAndDue(left: Task, right: Task): number {
  const priority = { High: 0, Medium: 1, Low: 2 }
  const priorityDifference = priority[left.priority] - priority[right.priority]
  if (priorityDifference !== 0) return priorityDifference
  if (left.due_at && right.due_at) return compareDeadlines(left.due_at, right.due_at)
  if (left.due_at) return -1
  if (right.due_at) return 1
  return right.updated_at.localeCompare(left.updated_at)
}

function sortWaiting(left: Task, right: Task): number {
  if (left.follow_up_at && right.follow_up_at) return left.follow_up_at.localeCompare(right.follow_up_at)
  if (left.follow_up_at) return -1
  if (right.follow_up_at) return 1
  return right.updated_at.localeCompare(left.updated_at)
}

function sortInProgress(left: Task, right: Task, latestUpdateAt: Map<string, string>): number {
  const leftDate = latestUpdateAt.get(left.id) ?? left.updated_at
  const rightDate = latestUpdateAt.get(right.id) ?? right.updated_at
  return rightDate.localeCompare(leftDate)
}

function sortGeneral(left: Task, right: Task): number {
  if (left.due_at && right.due_at) return compareDeadlines(left.due_at, right.due_at)
  if (left.due_at) return -1
  if (right.due_at) return 1
  const priority = { High: 0, Medium: 1, Low: 2 }
  const priorityDifference = priority[left.priority] - priority[right.priority]
  if (priorityDifference !== 0) return priorityDifference
  return right.updated_at.localeCompare(left.updated_at)
}

function sortStatusTasks(left: Task, right: Task): number {
  if (left.due_at && right.due_at) return compareDeadlines(left.due_at, right.due_at)
  if (left.due_at) return -1
  if (right.due_at) return 1
  return right.updated_at.localeCompare(left.updated_at)
}

export function selectTaskStatusSections(tasks: Task[]): TaskStatusSections {
  const sections = Object.fromEntries(taskStatusOrder.map((status) => [status, [] as Task[]])) as TaskStatusSections
  for (const task of tasks) sections[task.status].push(task)
  for (const status of taskStatusOrder) sections[status].sort(sortStatusTasks)
  return sections
}

export function selectUpcomingItems(tasks: Task[], sessions: Session[], now: Date): DashboardUpcomingItem[] {
  const horizon = addDays(now, 7)
  const upcoming: DashboardUpcomingItem[] = []
  for (const session of sessions) {
    if (session.status === 'Cancelled' || !session.start_at) continue
    const start = parseISO(session.start_at)
    if (start >= now && start < horizon) upcoming.push({ kind: 'session', at: session.start_at, session })
  }
  for (const task of tasks) {
    if (task.status === 'Completed' || task.status === 'Cancelled' || !task.due_at) continue
    const due = deadlineInstant(task.due_at)
    if (due >= now && due < horizon) upcoming.push({ kind: 'task', at: task.due_at, task })
  }
  return upcoming.sort((left, right) => compareDeadlines(left.at, right.at) || (left.kind === 'session' ? -1 : 1))
}

export function selectTaskSections(tasks: Task[], now: Date, latestUpdateAt = new Map<string, string>()): TaskSections {
  const range = weekRange(now)
  const sections: TaskSections = {
    overdue: [], dueThisWeek: [], waiting: [], inProgress: [], generalWork: [], inbox: [],
  }

  for (const task of tasks) {
    if (task.status === 'Completed' || task.status === 'Cancelled') continue
    if (isOverdue(task, now)) sections.overdue.push(task)
    else if (isInRange(task.due_at, range)) sections.dueThisWeek.push(task)
    else if (task.status === 'Waiting') sections.waiting.push(task)
    else if (task.status === 'In Progress') sections.inProgress.push(task)
    else if (task.status === 'Not Started') sections.generalWork.push(task)
    else sections.inbox.push(task)
  }

  sections.overdue.sort(sortByPriorityAndDue)
  sections.dueThisWeek.sort(sortByPriorityAndDue)
  sections.waiting.sort(sortWaiting)
  sections.inProgress.sort((left, right) => sortInProgress(left, right, latestUpdateAt))
  sections.generalWork.sort(sortGeneral)
  sections.inbox.sort(sortGeneral)
  return sections
}

function selectableSessions(sessions: Session[]): Session[] {
  return sessions.filter((session) => session.status !== 'Cancelled' && Boolean(session.start_at))
}

export function selectTodaySessions(sessions: Session[], now: Date): Session[] {
  const range = todayRange(now)
  return selectableSessions(sessions).filter((session) => isInRange(session.start_at, range)).sort(sortByStart)
}

export function selectNextSessions(sessions: Session[], now: Date): Session[] {
  const range = todayRange(now)
  const nextEnd = addHours(now, 48)
  return selectableSessions(sessions).filter((session) => {
    const start = parseISO(session.start_at as string)
    return start >= range.end && start < nextEnd
  }).sort(sortByStart)
}

export function selectThisWeekSessions(sessions: Session[], now: Date): Session[] {
  const range = weekRange(now)
  return selectableSessions(sessions).filter((session) => isInRange(session.start_at, range)).sort(sortByStart)
}

export function isUnconfirmed(session: Session): boolean {
  return session.status === 'Tentative' || (session.status === 'Confirmed' && (!session.start_at || (!session.venue && !session.online_url)))
}

export function selectUnconfirmedSessions(sessions: Session[]): Session[] {
  return sessions.filter((session) => session.status !== 'Cancelled' && isUnconfirmed(session)).sort(sortByStart)
}

export function selectRecentlyChangedSessions(sessions: Session[], now: Date): Session[] {
  return sessions.filter((session) => isRecentlyChanged(session, now)).sort((left, right) => (right.last_change_at ?? '').localeCompare(left.last_change_at ?? ''))
}

export function selectDashboardData(tasks: Task[], sessions: Session[], now: Date, latestUpdateAt = new Map<string, string>()): DashboardSelection {
  return {
    todaySessions: selectTodaySessions(sessions, now),
    nextSessions: selectNextSessions(sessions, now),
    thisWeekSessions: selectThisWeekSessions(sessions, now),
    unconfirmedSessions: selectUnconfirmedSessions(sessions),
    recentlyChangedSessions: selectRecentlyChangedSessions(sessions, now),
    taskSections: selectTaskSections(tasks, now, latestUpdateAt),
  }
}

export function taskSectionQuery(key: TaskSectionKey): string {
  return key === 'overdue' ? 'overdue' : key === 'dueThisWeek' ? 'due-this-week' : key === 'waiting' ? 'waiting' : key === 'inProgress' ? 'in-progress' : key === 'generalWork' ? 'general-work' : 'inbox'
}

export function isWithinNextSevenDays(value: string | undefined, now: Date): boolean {
  if (!value) return false
  const date = parseISO(value)
  return date >= now && date < addDays(now, 7)
}
