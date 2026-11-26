import { describe, expect, it } from 'vitest'
import { maskValue } from '../src/core/masking'

describe('masking', () => {
  it('masks phone numbers to last two digits', () => {
    expect(maskValue('phone', '+1 415-555-0198')).toMatch(/98$/)
    expect(maskValue('phone', '+1 415-555-0198')).not.toContain('415')
  })

  it('partially masks emails', () => {
    const masked = maskValue('email', 'traveller@example.com')
    expect(masked.startsWith('t')).toBe(true)
    expect(masked.endsWith('@example.com')).toBe(true)
    expect(masked).not.toContain('raveller')
  })
})
