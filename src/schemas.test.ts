import { describe, expect, it } from 'vitest'
import { resourceUrlIsValid, semesterSchema, taskTransitionSchema, urlSchema } from './schemas'

describe('validation rules', () => {
  it('rejects a semester whose end date precedes its start date', () => {
    const result = semesterSchema.safeParse({ name: '2026 Spring', start_date: '2026-09-01', end_date: '2026-08-31', status: 'Planning', is_current: false })
    expect(result.success).toBe(false)
  })

  it('requires state-specific task fields', () => {
    expect(taskTransitionSchema.safeParse({ status: 'Waiting' }).success).toBe(false)
    expect(taskTransitionSchema.safeParse({ status: 'Waiting', waiting_for: 'Course coordinator' }).success).toBe(true)
  })

  it('allows a missing resource without a URL but rejects unsafe URLs', () => {
    expect(resourceUrlIsValid('Missing')).toBe(true)
    expect(resourceUrlIsValid('Ready')).toBe(false)
    expect(urlSchema.safeParse('javascript:alert(1)').success).toBe(false)
    expect(urlSchema.safeParse('https://example.com/resource').success).toBe(true)
  })
})
