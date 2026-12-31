export type ID = string

export type SemesterStatus = 'Planning' | 'Active' | 'Archived'
export type CourseStatus = 'Planning' | 'Active' | 'Completed' | 'Archived'
export type CourseCategory = 'Course' | 'Field Trip'
export type SessionStatus = 'Tentative' | 'Confirmed' | 'Completed' | 'Cancelled'
export type TaskStatus = 'Inbox' | 'Not Started' | 'In Progress' | 'Waiting' | 'Completed' | 'Cancelled'
export type TaskPriority = 'High' | 'Medium' | 'Low'
export type TaskCategory = 'Admin' | 'General Admin' | 'Course Preparation' | 'Website' | 'Yearbook' | 'Workshop' | 'Field Trip' | 'Other'
export type ResourceStatus = 'Ready' | 'Needs Update' | 'Broken' | 'Missing' | 'Archived'
export type ResourceType = 'OneDrive' | 'Moodle' | 'Website' | 'Document' | 'Other'
export type CourseRole = 'Coordinator' | 'Teacher' | 'Tutor' | 'Other'
export type TaskUpdateType = 'Progress' | 'Status Change' | 'Note'

export interface BaseEntity {
  id: ID
  created_at: string
  updated_at: string
}

export interface Semester extends BaseEntity {
  name: string
  start_date: string
  end_date: string
  teaching_start_date?: string
  status: SemesterStatus
  is_current: boolean
  notes?: string
}

export interface Teacher extends BaseEntity {
  name: string
  email?: string
  is_active: boolean
  notes?: string
}

export interface Course extends BaseEntity {
  semester_id: ID
  code: string
  name: string
  status: CourseStatus
  category?: CourseCategory
  onedrive_url?: string
  moodle_url?: string
  understanding?: string
  teaching_structure?: string
  assessment_overview?: string
  responsibilities?: string
  notes?: string
}

export interface CourseTeacher extends BaseEntity {
  course_id: ID
  teacher_id: ID
  course_role: CourseRole
}

export interface Session extends BaseEntity {
  course_id: ID
  topic: string
  activity_type: string
  status: SessionStatus
  start_at?: string
  end_at?: string
  venue?: string
  online_url?: string
  ta_arrival_at?: string
  previous_start_at?: string
  previous_venue?: string
  previous_status?: SessionStatus
  last_change_at?: string
  change_note?: string
  week_number_override?: number
  cancel_reason?: string
}

export interface Task extends BaseEntity {
  semester_id: ID
  course_id?: ID
  session_id?: ID
  teacher_id?: ID
  title: string
  category: TaskCategory
  status: TaskStatus
  priority: TaskPriority
  due_at?: string
  show_on_schedule?: boolean
  next_action?: string
  current_progress?: string
  waiting_for?: string
  follow_up_at?: string
  completed_at?: string
  deliverable_url?: string
  cancel_reason?: string
}

export interface TaskUpdate extends BaseEntity {
  task_id: ID
  update_type: TaskUpdateType
  body: string
  status_after?: TaskStatus
  next_action_after?: string
}

export interface Resource extends BaseEntity {
  semester_id: ID
  course_id?: ID
  session_id?: ID
  task_id?: ID
  name: string
  resource_type: ResourceType
  status: ResourceStatus
  url?: string
  is_sensitive: boolean
  last_review_at?: string
  next_review_at?: string
  notes?: string
}

export interface DatabaseTables {
  semesters: Semester
  teachers: Teacher
  courses: Course
  course_teachers: CourseTeacher
  sessions: Session
  tasks: Task
  task_updates: TaskUpdate
  resources: Resource
}
