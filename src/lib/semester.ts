import { db } from '../db'
import { createId, nowIso } from './id'
import { semesterSchema } from '../schemas'
import type { Semester } from '../types'

export type SemesterInput = {
  name: string
  start_date: string
  end_date: string
  status: Semester['status']
  is_current: boolean
  notes?: string
}

export async function listSemesters(): Promise<Semester[]> {
  return db.semesters.orderBy('start_date').reverse().toArray()
}

export async function getCurrentSemester(): Promise<Semester | undefined> {
  return db.semesters.toCollection().filter((semester) => semester.is_current).first()
}

export async function saveSemester(input: unknown, id?: string): Promise<Semester> {
  const data = semesterSchema.parse(input)
  const existing = id ? await db.semesters.get(id) : undefined

  if (existing?.status === 'Archived') {
    throw new Error('Archived semesters are read-only. Restore the semester before editing.')
  }

  const timestamp = nowIso()
  const semester: Semester = {
    ...data,
    id: existing?.id ?? id ?? createId(),
    created_at: existing?.created_at ?? timestamp,
    updated_at: timestamp,
  }

  await db.transaction('rw', db.semesters, async () => {
    if (semester.is_current) {
      await db.semesters.toCollection().modify((item) => {
        if (item.is_current && item.id !== semester.id) {
          item.is_current = false
          item.updated_at = timestamp
        }
      })
    }
    await db.semesters.put(semester)
  })

  return semester
}

export async function setCurrentSemester(id: string): Promise<Semester> {
  const target = await db.semesters.get(id)
  if (!target) throw new Error('Could not find the selected semester.')
  if (target.status === 'Archived') throw new Error('An archived semester cannot be set as current.')

  const timestamp = nowIso()
  const updatedTarget = { ...target, is_current: true, updated_at: timestamp }
  semesterSchema.parse({
    name: updatedTarget.name,
    start_date: updatedTarget.start_date,
    end_date: updatedTarget.end_date,
    status: updatedTarget.status,
    is_current: updatedTarget.is_current,
    notes: updatedTarget.notes,
  })
  await db.transaction('rw', db.semesters, async () => {
    await db.semesters.toCollection().modify((item) => {
      if (item.is_current && item.id !== id) {
        item.is_current = false
        item.updated_at = timestamp
      }
    })
    await db.semesters.put(updatedTarget)
  })
  return updatedTarget
}

export async function restoreSemester(id: string): Promise<Semester> {
  const target = await db.semesters.get(id)
  if (!target) throw new Error('Could not find the semester to restore.')
  if (target.status !== 'Archived') return target
  const restored = { ...target, status: 'Planning' as const, is_current: false, updated_at: nowIso() }
  semesterSchema.parse({
    name: restored.name,
    start_date: restored.start_date,
    end_date: restored.end_date,
    status: restored.status,
    is_current: restored.is_current,
    notes: restored.notes,
  })
  await db.semesters.put(restored)
  return restored
}

export async function archiveSemester(id: string, replacementId?: string, allowNoCurrent = false): Promise<Semester> {
  const target = await db.semesters.get(id)
  if (!target) throw new Error('Could not find the semester to archive.')

  if (target.is_current && !replacementId && !allowNoCurrent) {
    throw new Error('Before archiving, choose a different semester or confirm that you want to leave the current semester unset.')
  }
  if (replacementId === id) throw new Error('Select a different semester to replace the one you are archiving.')

  const replacement = replacementId ? await db.semesters.get(replacementId) : undefined
  if (replacementId && (!replacement || replacement.status === 'Archived')) {
    throw new Error('The replacement semester is missing or archived.')
  }

  const timestamp = nowIso()
  const archived = { ...target, status: 'Archived' as const, is_current: false, updated_at: timestamp }
  semesterSchema.parse({
    name: archived.name,
    start_date: archived.start_date,
    end_date: archived.end_date,
    status: archived.status,
    is_current: archived.is_current,
    notes: archived.notes,
  })
  if (replacement) {
    semesterSchema.parse({
      name: replacement.name,
      start_date: replacement.start_date,
      end_date: replacement.end_date,
      status: replacement.status,
      is_current: true,
      notes: replacement.notes,
    })
  }
  await db.transaction('rw', db.semesters, async () => {
    if (replacement) {
      await db.semesters.toCollection().modify((item) => {
        if (item.is_current && item.id !== replacement.id) {
          item.is_current = false
          item.updated_at = timestamp
        }
      })
      await db.semesters.put({ ...replacement, is_current: true, updated_at: timestamp })
    }
    await db.semesters.put(archived)
  })
  return archived
}
