import { parseISO } from 'date-fns'
import { db } from '../db'
import { resourceSchema } from '../schemas'
import { createId, nowIso } from './id'
import type { Course, Resource, ResourceStatus, ResourceType } from '../types'

export type ResourceInput = {
  semester_id: string
  course_id?: string
  session_id?: string
  task_id?: string
  name: string
  resource_type: ResourceType
  status: ResourceStatus
  url?: string
  is_sensitive: boolean
  last_review_at?: string
  next_review_at?: string
  notes?: string
}

async function resolveRelations(input: Pick<ResourceInput, 'semester_id' | 'course_id' | 'session_id' | 'task_id'>): Promise<{ semesterId: string; courseId?: string; sessionId?: string; taskId?: string }> {
  let semesterId = input.semester_id
  let courseId = input.course_id
  const sessionId = input.session_id
  const taskId = input.task_id
  const semester = await db.semesters.get(semesterId)
  if (!semester) throw new Error('The semester does not exist.')
  if (semester.status === 'Archived') throw new Error('Resources in archived semesters are read-only. Restore the semester first.')

  if (sessionId) {
    const session = await db.sessions.get(sessionId)
    if (!session) throw new Error('The selected session does not exist.')
    const sessionCourse = await db.courses.get(session.course_id)
    if (!sessionCourse) throw new Error('The course for this session does not exist.')
    if (courseId && courseId !== session.course_id) throw new Error('The resource and session do not match the same course.')
    if (semesterId !== sessionCourse.semester_id) throw new Error('The session and course do not match the resource semester.')
    courseId = session.course_id
    semesterId = sessionCourse.semester_id
  }

  if (taskId) {
    const task = await db.tasks.get(taskId)
    if (!task) throw new Error('The selected task does not exist.')
    if (task.session_id && sessionId && task.session_id !== sessionId) throw new Error('The task and session for this resource do not match.')
    if (task.course_id && courseId && task.course_id !== courseId) throw new Error('The task and course for this resource do not match.')
    if (semesterId !== task.semester_id) throw new Error('The task and semester for this resource do not match.')
    if (!courseId) courseId = task.course_id
    if (!sessionId) {
      // A Task may be a general task without a Session; keep the explicit Task relation.
    }
  }

  if (courseId) {
    const course = await db.courses.get(courseId)
    if (!course) throw new Error('The course does not exist.')
    if (course.semester_id !== semesterId) throw new Error('The course and semester for this resource do not match.')
    if (course.status === 'Archived') throw new Error('Resources in archived courses are read-only. Restore the course first.')
  }
  return { semesterId, courseId, sessionId, taskId }
}

function normalize(resource: Resource): Resource {
  return {
    ...resource,
    course_id: resource.course_id || undefined,
    session_id: resource.session_id || undefined,
    task_id: resource.task_id || undefined,
    name: resource.name.trim(),
    url: resource.url || undefined,
    notes: resource.notes?.trim() || undefined,
  }
}

export async function saveResource(input: unknown, id?: string): Promise<Resource> {
  const data = resourceSchema.parse(input)
  const existing = id ? await db.resources.get(id) : undefined
  if (existing) await resolveRelations(existing)
  const relations = await resolveRelations(data)
  const timestamp = nowIso()
  const resource = normalize({
    ...data,
    semester_id: relations.semesterId,
    course_id: relations.courseId,
    session_id: relations.sessionId,
    task_id: relations.taskId,
    id: existing?.id ?? id ?? createId(),
    created_at: existing?.created_at ?? timestamp,
    updated_at: timestamp,
  })
  resourceSchema.parse({
    semester_id: resource.semester_id,
    course_id: resource.course_id,
    session_id: resource.session_id,
    task_id: resource.task_id,
    name: resource.name,
    resource_type: resource.resource_type,
    status: resource.status,
    url: resource.url,
    is_sensitive: resource.is_sensitive,
    last_review_at: resource.last_review_at,
    next_review_at: resource.next_review_at,
    notes: resource.notes,
  })
  await db.resources.put(resource)
  return resource
}

export function resourceDomain(url?: string): string {
  if (!url) return 'No source link'
  try {
    const parsed = new URL(url)
    return parsed.hostname || parsed.protocol.replace(':', '')
  } catch {
    return 'Invalid source'
  }
}

export function resourceDisplayUrl(resource: Pick<Resource, 'url' | 'is_sensitive'>): string {
  if (!resource.url) return 'No source link'
  if (resource.is_sensitive) return resourceDomain(resource.url)
  try {
    const parsed = new URL(resource.url)
    return `${parsed.hostname}${parsed.pathname === '/' ? '' : parsed.pathname}`
  } catch {
    return 'Invalid source'
  }
}

export function isResourceAttention(resource: Pick<Resource, 'status' | 'next_review_at'>, now: Date): boolean {
  if (resource.status === 'Archived') return false
  return ['Missing', 'Needs Update', 'Broken'].includes(resource.status) || Boolean(resource.next_review_at && parseISO(resource.next_review_at) <= now)
}

export function selectResourceAttention(resources: Resource[], now: Date): Resource[] {
  return resources.filter((resource) => isResourceAttention(resource, now)).sort((left, right) => {
    const leftDate = left.next_review_at ?? '9999'
    const rightDate = right.next_review_at ?? '9999'
    if (leftDate !== rightDate) return leftDate.localeCompare(rightDate)
    return left.name.localeCompare(right.name)
  })
}

export async function listResourcesForContext(context: { courseId?: string; sessionId?: string; taskId?: string }): Promise<Resource[]> {
  const resources = await db.resources.toArray()
  return resources.filter((resource) => (
    (context.courseId && resource.course_id === context.courseId) ||
    (context.sessionId && resource.session_id === context.sessionId) ||
    (context.taskId && resource.task_id === context.taskId)
  ))
}

export function resourceIsReadOnly(resource: Resource, semesters: Map<string, { status: string }>, courses: Map<string, Course>): boolean {
  return semesters.get(resource.semester_id)?.status === 'Archived' || Boolean(resource.course_id && courses.get(resource.course_id)?.status === 'Archived')
}
