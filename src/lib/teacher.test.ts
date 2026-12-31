import { beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase, db } from '../db'
import { saveTeacher, setTeacherActive } from './teacher'

describe('teacher persistence rules', () => {
  beforeEach(async () => {
    await clearDatabase()
  })

  it('keeps a deactivated teacher available for historical display', async () => {
    const teacher = await saveTeacher({ name: 'Ms. Lee', email: '', is_active: true, notes: '' })
    await setTeacherActive(teacher.id, false)
    expect(await db.teachers.get(teacher.id)).toMatchObject({ name: 'Ms. Lee', is_active: false })
  })
})
