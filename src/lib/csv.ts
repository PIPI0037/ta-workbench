import type { BackupPayload } from './backup'

export interface CsvFile {
  fileName: string
  content: string
}

function escapeCsv(value: unknown): string {
  const text = value === undefined || value === null ? '' : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function table(fileName: string, headers: string[], rows: Array<Array<unknown>>): CsvFile {
  return { fileName, content: `\uFEFF${[headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n')}\r\n` }
}

export function createCsvFiles(payload: BackupPayload): CsvFile[] {
  const semesterNames = new Map(payload.semesters.map((item) => [item.id, item.name]))
  const teacherNames = new Map(payload.teachers.map((item) => [item.id, item.name]))
  const courseNames = new Map(payload.courses.map((item) => [item.id, `${item.code} · ${item.name}`]))
  const sessionNames = new Map(payload.sessions.map((item) => [item.id, item.topic]))
  const taskNames = new Map(payload.tasks.map((item) => [item.id, item.title]))
  return [
    table('ta-workbench-semesters.csv', ['id', 'name', 'start_date', 'end_date', 'status', 'is_current', 'notes'], payload.semesters.map((item) => [item.id, item.name, item.start_date, item.end_date, item.status, item.is_current, item.notes])),
    table('ta-workbench-courses.csv', ['id', 'code', 'name', 'category', 'semester_id', 'semester_name', 'status', 'notes'], payload.courses.map((item) => [item.id, item.code, item.name, item.category ?? 'Course', item.semester_id, semesterNames.get(item.semester_id), item.status, item.notes])),
    table('ta-workbench-sessions.csv', ['id', 'topic', 'activity_type', 'course_id', 'course_name', 'status', 'start_at', 'end_at', 'venue'], payload.sessions.map((item) => [item.id, item.topic, item.activity_type, item.course_id, courseNames.get(item.course_id), item.status, item.start_at, item.end_at, item.venue])),
    table('ta-workbench-tasks.csv', ['id', 'title', 'category', 'status', 'priority', 'semester_id', 'semester_name', 'course_id', 'course_name', 'session_id', 'session_topic', 'teacher_id', 'teacher_name', 'due_at', 'next_action'], payload.tasks.map((item) => [item.id, item.title, item.category, item.status, item.priority, item.semester_id, semesterNames.get(item.semester_id), item.course_id, item.course_id ? courseNames.get(item.course_id) : undefined, item.session_id, item.session_id ? sessionNames.get(item.session_id) : undefined, item.teacher_id, item.teacher_id ? teacherNames.get(item.teacher_id) : undefined, item.due_at, item.next_action])),
    table('ta-workbench-task-updates.csv', ['id', 'task_id', 'task_title', 'update_type', 'body', 'status_after', 'next_action_after', 'created_at'], payload.task_updates.map((item) => [item.id, item.task_id, taskNames.get(item.task_id), item.update_type, item.body, item.status_after, item.next_action_after, item.created_at])),
    table('ta-workbench-resources.csv', ['id', 'name', 'resource_type', 'status', 'semester_id', 'semester_name', 'course_id', 'course_name', 'session_id', 'session_topic', 'task_id', 'task_title', 'url', 'is_sensitive', 'next_review_at'], payload.resources.map((item) => [item.id, item.name, item.resource_type, item.status, item.semester_id, semesterNames.get(item.semester_id), item.course_id, item.course_id ? courseNames.get(item.course_id) : undefined, item.session_id, item.session_id ? sessionNames.get(item.session_id) : undefined, item.task_id, item.task_id ? taskNames.get(item.task_id) : undefined, item.is_sensitive ? '[REDACTED]' : item.url, item.is_sensitive, item.next_review_at])),
  ]
}
