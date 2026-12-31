import { it, expect } from 'vitest'
import { db } from '../db'
import { exportDatabase, summarizeBackup } from './backup'

it('creates eight empty tables in an independent database', async () => {
  expect(db.name).toBe('ta-workbench-public-v1')
  expect(summarizeBackup(await exportDatabase()).counts).toEqual({
    semesters: 0, teachers: 0, courses: 0, course_teachers: 0,
    sessions: 0, tasks: 0, task_updates: 0, resources: 0,
  })
})
