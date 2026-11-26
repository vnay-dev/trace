import { describe, expect, it } from 'vitest'
import {
  isNoiseRequest,
  isSecretFieldName,
  isThirdParty,
  looksLikeSecretValue,
  sanitiseFields,
  shouldAnalyse,
} from '../src/core/data-minimisation'
import { emptyPayload } from '../src/core/data-minimisation'

describe('data minimisation', () => {
  it('filters static noise early', () => {
    expect(
      isNoiseRequest({
        type: 'image',
        url: 'https://cdn.example.com/a.png',
        method: 'GET',
      }),
    ).toBe(true)
    expect(
      isNoiseRequest({
        type: 'xmlhttprequest',
        url: 'https://api.example.com/collect',
        method: 'POST',
      }),
    ).toBe(false)
  })

  it('redacts secret fields and token-like values', () => {
    const clean = sanitiseFields({
      email: 'a@b.com',
      Authorization: 'Bearer aaa',
      cookie: 'sid=1',
      note: 'hello',
      token: 'eyJhbGciOiJIUzI1NiJ9.payload.sig',
    })
    expect(clean.email).toBe('a@b.com')
    expect(clean.note).toBe('hello')
    expect(clean.Authorization).toBeUndefined()
    expect(clean.cookie).toBeUndefined()
    expect(clean.token).toBeUndefined()
    expect(isSecretFieldName('access_token')).toBe(true)
    expect(looksLikeSecretValue('sk_live_abc')).toBe(true)
  })

  it('distinguishes first and third party', () => {
    expect(isThirdParty('www.shop.com', 'api.shop.com')).toBe(false)
    expect(isThirdParty('www.shop.com', 'www.google-analytics.com')).toBe(true)
  })

  it('skips irrelevant first-party requests without fields', () => {
    expect(
      shouldAnalyse({
        type: 'xmlhttprequest',
        url: 'https://shop.example.com/api/nav',
        method: 'GET',
        isThirdParty: false,
        payload: emptyPayload(),
      }),
    ).toBe(false)
  })
})
