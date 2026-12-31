import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase, db } from '../db'
import { archiveSemester, restoreSemester, saveSemester, setCurrentSemester } from './semester'

const semester = (name: string, is_current = false) => ({
  name,
  start_date: '2026-09-01',
  end_date: '2027-01-31',
  status: 'Planning' as const,
  is_current,
  notes: '',
})

describe('semester persistence rules', () => {
  beforeEach(async () => {
    await clearDatabase()
  })

  afterAll(async () => {
    await db.delete()
  })

  it('keeps exactly one current semester when switching context', async () => {
    const first = await saveSemester(semester('Autumn 2026', true))
    const second = await saveSemester(semester('Spring 2027'))

    await setCurrentSemester(second.id)
    const records = await db.semesters.toArray()
    expect(records.filter((item) => item.is_current).map((item) => item.id)).toEqual([second.id])
    expect((await db.semesters.get(first.id))?.is_current).toBe(false)
  })

  it('requires an explicit replacement or no-current confirmation before archiving current', async () => {
    const current = await saveSemester(semester('Current', true))
    const next = await saveSemester(semester('Next'))

    await expect(archiveSemester(current.id)).rejects.toThrow('choose a different semester')
    await archiveSemester(current.id, next.id)

    expect((await db.semesters.get(current.id))?.status).toBe('Archived')
    expect((await db.semesters.get(next.id))?.is_current).toBe(true)
  })

  it('restores an archived semester as read/write Planning without making it current', async () => {
    const current = await saveSemester(semester('Current', true))
    await archiveSemester(current.id, undefined, true)

    await expect(saveSemester({ ...semester('Changed'), is_current: false }, current.id)).rejects.toThrow('read-only')
    const restored = await restoreSemester(current.id)
    expect(restored.status).toBe('Planning')
    expect(restored.is_current).toBe(false)
    await expect(saveSemester({ ...semester('Changed'), is_current: false }, current.id)).resolves.toMatchObject({ name: 'Changed' })
  })
})
