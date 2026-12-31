import { z } from 'zod'
import type { ResourceStatus, TaskStatus } from './types'

const isoDate = z.string().datetime({ offset: true })
const optionalIsoDate = isoDate.optional()

export const semesterSchema = z.object({
  name: z.string().trim().min(1, 'Enter a semester name.'),
  start_date: z.string().min(1, 'Select a start date.'),
  end_date: z.string().min(1, 'Select an end date.'),
  teaching_start_date: z.string().optional(),
  status: z.enum(['Planning', 'Active', 'Archived']),
  is_current: z.boolean(),
  notes: z.string().optional(),
}).superRefine((value, ctx) => {
  if (value.end_date < value.start_date) {
    ctx.addIssue({ code: 'custom', path: ['end_date'], message: 'The end date cannot be earlier than the start date.' })
  }
  if (value.status === 'Archived' && value.is_current) {
    ctx.addIssue({ code: 'custom', path: ['is_current'], message: 'An archived semester cannot be set as current.' })
  }
})

export const teacherSchema = z.object({
  name: z.string().trim().min(1, 'Enter the instructor’s name.'),
  email: z.union([z.literal(''), z.string().email('Enter a valid email address.')]).optional(),
  is_active: z.boolean(),
  notes: z.string().optional(),
})

export const urlSchema = z.string().refine((value) => {
  try {
    const url = new URL(value)
    return ['http:', 'https:', 'mailto:'].includes(url.protocol)
  } catch {
    return false
  }
}, 'Use an HTTP, HTTPS or mailto link.')

export const httpUrlSchema = z.string().refine((value) => {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol)
  } catch {
    return false
  }
}, 'Use an HTTP or HTTPS link.')

const optionalHttpDateTime = z.string().datetime({ offset: true }).optional()

export const sessionSchema = z.object({
  course_id: z.string().trim().min(1, 'Select a course.'),
  topic: z.string().trim().min(1, 'Enter a session title.'),
  activity_type: z.string().trim().min(1, 'Select a session type.'),
  status: z.enum(['Tentative', 'Confirmed', 'Completed', 'Cancelled']),
  start_at: optionalHttpDateTime,
  end_at: optionalHttpDateTime,
  venue: z.string().trim().optional(),
  online_url: z.union([z.literal(''), httpUrlSchema]).optional(),
  ta_arrival_at: optionalHttpDateTime,
  change_note: z.string().optional(),
  week_number_override: z.number().int().positive().optional(),
  cancel_reason: z.string().optional(),
}).superRefine((value, ctx) => {
  if (value.status === 'Confirmed' && !value.start_at) {
    ctx.addIssue({ code: 'custom', path: ['start_at'], message: 'Confirmed sessions need a start time.' })
  }
  if (value.status === 'Confirmed' && !value.venue?.trim() && !value.online_url) {
    ctx.addIssue({ code: 'custom', path: ['venue'], message: 'Confirmed sessions need a venue or meeting link.' })
  }
  if (value.end_at && !value.start_at) {
    ctx.addIssue({ code: 'custom', path: ['start_at'], message: 'Enter a start time before adding an end time.' })
  }
  if (value.start_at && value.end_at && value.end_at <= value.start_at) {
    ctx.addIssue({ code: 'custom', path: ['end_at'], message: 'The end time must be later than the start time.' })
  }
  if (value.ta_arrival_at && (!value.start_at || value.ta_arrival_at > value.start_at)) {
    ctx.addIssue({ code: 'custom', path: ['ta_arrival_at'], message: 'TA arrival must be at or before the start time.' })
  }
  if (value.status === 'Cancelled' && !value.cancel_reason?.trim()) {
    ctx.addIssue({ code: 'custom', path: ['cancel_reason'], message: 'Enter a reason to cancel a session.' })
  }
})

const optionalHttpUrl = z.union([z.literal(''), httpUrlSchema]).optional()

export const courseSchema = z.object({
  semester_id: z.string().trim().min(1, 'Select a semester.'),
  code: z.string().trim().min(1, 'Enter a course code.'),
  name: z.string().trim().min(1, 'Enter a course name.'),
  category: z.enum(['Course', 'Field Trip']).optional(),
  status: z.enum(['Planning', 'Active', 'Completed', 'Archived']),
  onedrive_url: optionalHttpUrl,
  moodle_url: optionalHttpUrl,
  understanding: z.string().optional(),
  teaching_structure: z.string().optional(),
  assessment_overview: z.string().optional(),
  responsibilities: z.string().optional(),
  notes: z.string().optional(),
})

export const courseTeacherSchema = z.object({
  course_id: z.string().trim().min(1, 'Course required.'),
  teacher_id: z.string().trim().min(1, 'Select an instructor.'),
  course_role: z.enum(['Coordinator', 'Teacher', 'Tutor', 'Other']),
})

const optionalResourceDateTime = z.string().datetime({ offset: true }).optional()

export const resourceSchema = z.object({
  semester_id: z.string().trim().min(1, 'Select a semester.'),
  course_id: z.string().trim().optional(),
  session_id: z.string().trim().optional(),
  task_id: z.string().trim().optional(),
  name: z.string().trim().min(1, 'Enter a resource name.'),
  resource_type: z.enum(['OneDrive', 'Moodle', 'Website', 'Document', 'Other']),
  status: z.enum(['Ready', 'Needs Update', 'Broken', 'Missing', 'Archived']),
  url: z.union([z.literal(''), urlSchema]).optional(),
  is_sensitive: z.boolean(),
  last_review_at: optionalResourceDateTime,
  next_review_at: optionalResourceDateTime,
  notes: z.string().optional(),
}).superRefine((value, ctx) => {
  if (value.status !== 'Missing' && !value.url) {
    ctx.addIssue({ code: 'custom', path: ['url'], message: 'Source URL is required for this status.' })
  }
})

export const taskStatusSchema = z.enum(['Inbox', 'Not Started', 'In Progress', 'Waiting', 'Completed', 'Cancelled'])

const optionalTaskDateTime = z.string().datetime({ offset: true }).optional()

export const taskSchema = z.object({
  semester_id: z.string().trim().min(1, 'Select a semester.'),
  course_id: z.string().trim().optional(),
  session_id: z.string().trim().optional(),
  teacher_id: z.string().trim().optional(),
  title: z.string().trim().min(1, 'Enter a task name.'),
  category: z.enum(['Admin', 'General Admin', 'Course Preparation', 'Website', 'Yearbook', 'Workshop', 'Field Trip', 'Other']),
  status: taskStatusSchema,
  priority: z.enum(['High', 'Medium', 'Low']),
  due_at: z.union([isoDate, z.string().date()]).optional(),
  show_on_schedule: z.boolean().optional(),
  next_action: z.string().optional(),
  current_progress: z.string().optional(),
  waiting_for: z.string().optional(),
  follow_up_at: optionalTaskDateTime,
  completed_at: optionalTaskDateTime,
  deliverable_url: z.union([z.literal(''), httpUrlSchema]).optional(),
  cancel_reason: z.string().optional(),
}).superRefine((value, ctx) => {
  const required: Array<[TaskStatus, 'next_action' | 'current_progress' | 'waiting_for' | 'cancel_reason', string]> = [
    ['Not Started', 'next_action', 'Next action is required for Not Started tasks.'],
    ['In Progress', 'current_progress', 'Current progress is required for In Progress tasks.'],
    ['Waiting', 'waiting_for', 'Waiting for a reply? Enter the person or team you need to hear from.'],
    ['Cancelled', 'cancel_reason', 'Enter a reason to cancel the task.'],
  ]
  for (const [status, field, message] of required) {
    if (value.status === status && !value[field]?.trim()) {
      ctx.addIssue({ code: 'custom', path: [field], message })
    }
  }
})

export const taskUpdateSchema = z.object({
  task_id: z.string().trim().min(1, 'Task required.'),
  update_type: z.enum(['Progress', 'Status Change', 'Note']),
  body: z.string().trim().min(1, 'Enter a progress note.'),
  status_after: taskStatusSchema.optional(),
  next_action_after: z.string().optional(),
})

export const taskTransitionSchema = z.object({
  status: taskStatusSchema,
  next_action: z.string().optional(),
  current_progress: z.string().optional(),
  waiting_for: z.string().optional(),
  cancel_reason: z.string().optional(),
}).superRefine((value, ctx) => {
  const required: Array<[TaskStatus, keyof typeof value, string]> = [
    ['Not Started', 'next_action', 'Next action is required for Not Started tasks.'],
    ['In Progress', 'current_progress', 'Current progress is required for In Progress tasks.'],
    ['Waiting', 'waiting_for', 'Waiting for a reply? Enter the person or team you need to hear from.'],
    ['Cancelled', 'cancel_reason', 'Enter a reason to cancel the task.'],
  ]
  for (const [status, field, message] of required) {
    if (value.status === status && !value[field]?.trim()) {
      ctx.addIssue({ code: 'custom', path: [field], message })
    }
  }
})

export const resourceUrlIsValid = (status: ResourceStatus, url?: string) => status === 'Missing'
  ? !url || urlSchema.safeParse(url).success
  : Boolean(url && urlSchema.safeParse(url).success)

export const isoDateSchema = isoDate
export const optionalIsoDateSchema = optionalIsoDate
