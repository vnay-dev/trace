import { describe, expect, it } from 'vitest'
import { parseRequestPayload } from '../src/core/payload-parser'

describe('payload parser', () => {
  it('parses query parameters', () => {
    const payload = parseRequestPayload(
      'https://example.com/collect?email=a%40b.com&v=1',
    )
    expect(payload.fields.email).toBe('a@b.com')
    expect(payload.bodyInaccessible).toBe(false)
  })

  it('parses formData bodies', () => {
    const payload = parseRequestPayload('https://example.com/submit', {
      formData: {
        phone: ['4155550199'],
        password: ['secret'],
      },
    })
    expect(payload.fields.phone).toBe('4155550199')
    expect(payload.fields.password).toBeUndefined()
  })

  it('marks errored bodies inaccessible', () => {
    const payload = parseRequestPayload('https://example.com/x', {
      error: 'Unknown error.',
    })
    expect(payload.bodyInaccessible).toBe(true)
  })

  it('marks opaque raw bodies as encoded', () => {
    const opaque = new TextEncoder().encode(
      'YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXoxMjM0NTY3ODkwYWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXpBQkNERUY=',
    )
    const payload = parseRequestPayload('https://example.com/x', {
      raw: [{ bytes: opaque.buffer.slice(opaque.byteOffset, opaque.byteOffset + opaque.byteLength) }],
    })
    expect(payload.bodyEncoded || payload.bodyInaccessible).toBe(true)
    expect(Object.keys(payload.fields)).toHaveLength(0)
  })
})
