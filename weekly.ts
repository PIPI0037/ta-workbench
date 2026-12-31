// The public example uses date-only deadlines and a Hong Kong calendar date.
// ISO YYYY-MM-DD dates sort chronologically. No browser time zone conversion.
export type Status = 'Waiting' | 'In Progress' | 'Not Started' | 'Inbox' | 'Completed' | 'Cancelled'
export type Task = Readonly<{id: string; title: string; status: Status; due?: string}>
export const sections = ['Overdue', 'Due This Week', 'Waiting', 'In Progress', 'General Work', 'Inbox'] as const
export type Section = typeof sections[number]

function parseDay(value: string) {
  const date = new Date(value + 'T00:00:00Z')
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== value)
    throw new RangeError('Expected a valid YYYY-MM-DD date')
  return date
}

export function nextMonday(today: string) {
  const date = parseDay(today)
  date.setUTCDate(date.getUTCDate() + 7 - (date.getUTCDay() + 6) % 7)
  return date.toISOString().slice(0, 10)
}

// Returning at the first match gives each active record exactly one location.
// The authoritative workflow status stays on the original record.
export function sectionFor(task: Task, today: string): Section | null {
  const end = nextMonday(today)
  if (task.status === 'Completed' || task.status === 'Cancelled') return null
  if (task.due) {
    parseDay(task.due)
    if (task.due < today) return 'Overdue'
    if (task.due < end) return 'Due This Week'
  }
  if (task.status === 'Not Started') return 'General Work'
  return task.status
}

export function groupWeek(tasks: readonly Task[], today: string) {
  const groups = new Map<Section, Task[]>(sections.map(s => [s, []]))
  for (const task of tasks) {
    const key = sectionFor(task, today)
    if (key) groups.get(key)!.push(task)
  }
  return groups
}
