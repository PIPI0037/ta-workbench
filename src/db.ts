import Dexie, { type Table } from 'dexie'
import type { Course, CourseTeacher, DatabaseTables, Resource, Semester, Session, Task, TaskUpdate, Teacher } from './types'

export class TAWorkbenchDB extends Dexie {
  semesters!: Table<Semester, string>
  teachers!: Table<Teacher, string>
  courses!: Table<Course, string>
  course_teachers!: Table<CourseTeacher, string>
  sessions!: Table<Session, string>
  tasks!: Table<Task, string>
  task_updates!: Table<TaskUpdate, string>
  resources!: Table<Resource, string>

  constructor() {
    super('ta-workbench-public-v1')
    this.version(1).stores({
      semesters: 'id, is_current, status, start_date',
      teachers: 'id, is_active, name',
      courses: 'id, semester_id, status, name, code',
      course_teachers: 'id, course_id, teacher_id, [course_id+teacher_id+course_role]',
      sessions: 'id, course_id, status, start_at, last_change_at',
      tasks: 'id, semester_id, course_id, session_id, teacher_id, status, category, due_at, priority',
      task_updates: 'id, task_id, created_at',
      resources: 'id, semester_id, course_id, session_id, task_id, status, resource_type, next_review_at',
    })
  }
}

export const db = new TAWorkbenchDB()

export const tableNames = Object.keys({}) as Array<keyof DatabaseTables>

export async function clearDatabase() {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })
}
