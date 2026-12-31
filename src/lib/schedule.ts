import type { Session, Task } from '../types'

export type ScheduleItem = Session & { taskId?: string; semesterId?: string }

// Project deadlines from tasks so edits, completion and deletion require no second write.
export function scheduleItems(sessions: Session[], tasks: Task[]): ScheduleItem[] {
  const items: ScheduleItem[] = [...sessions]
  for (const task of tasks) {
    if (!task.show_on_schedule || !task.due_at) continue
    items.push({
      id: `deadline-${task.id}`, taskId: task.id, semesterId: task.semester_id, topic: task.title,
      course_id: task.course_id ?? '', activity_type: 'Assignment',
      start_at: task.due_at, created_at: task.created_at, updated_at: task.updated_at,
      status: task.status === 'Completed' || task.status === 'Cancelled' ? task.status : 'Confirmed',
    })
  }
  return items
}
