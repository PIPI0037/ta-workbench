import { db } from '../db'
import { teacherSchema } from '../schemas'
import { createId, nowIso } from './id'
import type { Teacher } from '../types'

export async function saveTeacher(input: unknown, id?: string): Promise<Teacher> {
  const data = teacherSchema.parse(input)
  const existing = id ? await db.teachers.get(id) : undefined
  const timestamp = nowIso()
  const teacher: Teacher = {
    ...data,
    email: data.email || undefined,
    id: existing?.id ?? id ?? createId(),
    created_at: existing?.created_at ?? timestamp,
    updated_at: timestamp,
  }
  await db.teachers.put(teacher)
  return teacher
}

export async function setTeacherActive(id: string, is_active: boolean): Promise<Teacher> {
  const teacher = await db.teachers.get(id)
  if (!teacher) throw new Error('Could not find the instructor to update.')
  const updated = { ...teacher, is_active, updated_at: nowIso() }
  const data = teacherSchema.parse({
    name: updated.name,
    email: updated.email ?? '',
    is_active: updated.is_active,
    notes: updated.notes,
  })
  const validated = { ...updated, email: data.email || undefined }
  await db.teachers.put(validated)
  return validated
}
