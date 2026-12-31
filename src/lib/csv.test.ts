import { describe, expect, it } from 'vitest'
import { createCsvFiles } from './csv'
import type { BackupPayload } from './backup'

describe('CSV export', () => {
  it('quotes commas, newlines, quotes and Chinese, while redacting sensitive URLs', () => {
    const payload: BackupPayload = {
      schema_version: 1,
      exported_at: '2026-08-20T04:00:00.000Z',
      semesters: [{ id: 'semester-1', created_at: '2026-08-19T00:00:00.000Z', updated_at: '2026-08-19T00:00:00.000Z', name: '秋季,第一学期', start_date: '2026-09-01', end_date: '2027-01-31', status: 'Active', is_current: true }],
      teachers: [], courses: [], course_teachers: [], sessions: [], tasks: [], task_updates: [],
      resources: [{ id: 'resource-1', created_at: '2026-08-19T00:00:00.000Z', updated_at: '2026-08-19T00:00:00.000Z', semester_id: 'semester-1', name: '资料 "重点"\n第二行', resource_type: 'Website', status: 'Ready', url: 'https://example.com/private?token=secret', is_sensitive: true }],
    }
    const semesterCsv = createCsvFiles(payload).find((file) => file.fileName.endsWith('semesters.csv'))?.content ?? ''
    const resourceCsv = createCsvFiles(payload).find((file) => file.fileName.endsWith('resources.csv'))?.content ?? ''
    expect(semesterCsv).toContain('"秋季,第一学期"')
    expect(resourceCsv).toContain('"资料 ""重点""\n第二行"')
    expect(resourceCsv).toContain('[REDACTED]')
    expect(resourceCsv).not.toContain('token=secret')
  })
})
