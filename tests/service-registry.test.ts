import { describe, expect, it } from 'vitest'
import { lookupService, recipientLabel } from '../src/core/service-registry'

describe('service registry', () => {
  it('maps known analytics domains to organisations', () => {
    const match = lookupService('www.google-analytics.com')
    expect(match.known).toBe(true)
    expect(match.organisation).toBe('Google')
    expect(match.category).toBe('analytics')
    expect(recipientLabel(match)).toContain('Google')
  })

  it('does not invent ownership for unknown domains', () => {
    const match = lookupService('obscure-tracker.example')
    expect(match.known).toBe(false)
    expect(match.organisation).toBeNull()
    expect(match.category).toBe('unknown')
    expect(recipientLabel(match)).toBe('obscure-tracker.example')
  })

  it('matches via domain suffix', () => {
    const match = lookupService('stats.g.doubleclick.net')
    expect(match.known).toBe(true)
    expect(match.organisation).toBe('Google')
  })
})
