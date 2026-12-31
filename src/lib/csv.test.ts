import { describe, expect, it } from 'vitest'
import { createCsvFiles } from './csv'
import type { BackupPayload } from './backup'

describe('CSV export', () => {
  it('escapes commas, line breaks and quotation marks and redacts sensitive URLs', () => {
    const payload: BackupPayload = {
      schema_version: 1,
      exported_at: '2026-08-20T04:00:00.000Z',
      semesters: [{ id: 'semester-1', created_at: '2026-08-19T00:00:00.000Z', updated_at: '2026-08-19T00:00:00.000Z', name: 'Autumn,Term 1', start_date: '2026-09-01', end_date: '2027-01-31', status: 'Active', is_current: true }],
      teachers: [], courses: [], course_teachers: [], sessions: [], tasks: [], task_updates: [],
      resources: [{ id: 'resource-1', created_at: '2026-08-19T00:00:00.000Z', updated_at: '2026-08-19T00:00:00.000Z', semester_id: 'semester-1', name: 'Notes "Key points"\nSecond line', resource_type: 'Website', status: 'Ready', url: 'https://example.com/private?token=secret', is_sensitive: true }],
    }
    const semesterCsv = createCsvFiles(payload).find((file) => file.fileName.endsWith('semesters.csv'))?.content ?? ''
    const resourceCsv = createCsvFiles(payload).find((file) => file.fileName.endsWith('resources.csv'))?.content ?? ''
    expect(semesterCsv).toContain('"Autumn,Term 1"')
    expect(resourceCsv).toContain('"Notes ""Key points""\nSecond line"')
    expect(resourceCsv).toContain('[REDACTED]')
    expect(resourceCsv).not.toContain('token=secret')
  })
})
