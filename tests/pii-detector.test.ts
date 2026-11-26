import { describe, expect, it } from 'vitest'
import { emptyPayload } from '../src/core/data-minimisation'
import { detectPersonalData } from '../src/core/pii-detector'

describe('detectPersonalData', () => {
  it('detects a clearly labelled email address', () => {
    const result = detectPersonalData(
      emptyPayload({
        fields: { email: 'traveller@example.com' },
      }),
    )
    expect(result).toHaveLength(1)
    expect(result[0]?.category).toBe('email')
    expect(result[0]?.confidence).toBe('high')
  })

  it('detects a clearly labelled phone number', () => {
    const result = detectPersonalData(
      emptyPayload({
        fields: { phone_number: '+1 415-555-0198' },
      }),
    )
    expect(result).toHaveLength(1)
    expect(result[0]?.category).toBe('phone')
  })

  it('detects explicit gender and age fields', () => {
    const result = detectPersonalData(
      emptyPayload({
        fields: { gender: 'female', age: '34' },
      }),
    )
    const categories = result.map((r) => r.category).sort()
    expect(categories).toEqual(['age', 'gender'])
  })

  it('detects labelled date of birth', () => {
    const result = detectPersonalData(
      emptyPayload({ fields: { date_of_birth: '1990-04-12' } }),
    )
    expect(result[0]?.category).toBe('date_of_birth')
  })

  it('detects names only with strong field labels', () => {
    const labelled = detectPersonalData(
      emptyPayload({ fields: { first_name: 'Alex' } }),
    )
    expect(labelled).toHaveLength(1)
    expect(labelled[0]?.category).toBe('name')

    const unlabelled = detectPersonalData(
      emptyPayload({ fields: { q: 'Alex' } }),
    )
    expect(unlabelled.filter((d) => d.category === 'name')).toHaveLength(0)
  })

  it('does not treat bare numbers as phone numbers', () => {
    const result = detectPersonalData(
      emptyPayload({ fields: { id: '4155550198' } }),
    )
    expect(result.filter((d) => d.category === 'phone')).toHaveLength(0)
  })

  it('does not infer gender from a name', () => {
    const result = detectPersonalData(
      emptyPayload({ fields: { first_name: 'Alex' } }),
    )
    expect(result.every((d) => d.category !== 'gender')).toBe(true)
  })

  it('ignores encoded bodies', () => {
    const result = detectPersonalData(
      emptyPayload({
        fields: { email: 'a@b.com' },
        bodyEncoded: true,
      }),
    )
    expect(result).toHaveLength(0)
  })

  it('skips authentication tokens and secrets', () => {
    const result = detectPersonalData(
      emptyPayload({
        fields: {
          authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
          access_token: 'sk_live_abc123xyz',
          email: 'ok@example.com',
        },
      }),
    )
    expect(result).toHaveLength(1)
    expect(result[0]?.category).toBe('email')
  })
})
