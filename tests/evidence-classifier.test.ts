import { describe, expect, it } from 'vitest'
import { analyseObservedRequestForTests } from '../src/background/request-observer'
import { makeRequest } from './helpers'

describe('evidence classifier scenarios', () => {
  it('1. first-party request with no personal information yields no finding', () => {
    const findings = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'shop.example.com',
        isThirdParty: false,
        fields: { page: 'home', ref: 'nav' },
      }),
    )
    expect(findings).toHaveLength(0)
  })

  it('2. third-party analytics with no identifiable personal data → observed activity', () => {
    const findings = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'www.google-analytics.com',
        isThirdParty: true,
        url: 'https://www.google-analytics.com/g/collect?v=2&tid=G-TEST',
        fields: { v: '2', tid: 'G-TEST', en: 'page_view' },
      }),
    )
    expect(findings).toHaveLength(1)
    expect(findings[0]?.evidenceLevel).toBe('observed_activity')
    expect(findings[0]?.dataCategory).toBeNull()
    expect(findings[0]?.recipientLabel).toContain('Google')
  })

  it('3. outgoing request with labelled email → confirmed transfer', () => {
    const findings = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'flights.example.com',
        destinationDomain: 'api.segment.io',
        isThirdParty: true,
        fields: { email: 'guest@example.com', event: 'identify' },
      }),
    )
    expect(findings).toHaveLength(1)
    expect(findings[0]?.evidenceLevel).toBe('confirmed_transfer')
    expect(findings[0]?.dataCategory).toBe('email')
    expect(findings[0]?.maskedValue).toContain('@example.com')
    expect(findings[0]?.summary).toMatch(/email address/i)
  })

  it('4. outgoing request with labelled phone → confirmed transfer', () => {
    const findings = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'flights.example.com',
        destinationDomain: 'api.mixpanel.com',
        isThirdParty: true,
        fields: { phone: '+44 7700 900123' },
      }),
    )
    expect(findings[0]?.evidenceLevel).toBe('confirmed_transfer')
    expect(findings[0]?.dataCategory).toBe('phone')
    expect(findings[0]?.maskedValue?.endsWith('23')).toBe(true)
  })

  it('5. explicit gender or age field → confirmed transfer', () => {
    const findings = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'api2.amplitude.com',
        isThirdParty: true,
        fields: { gender: 'male', age: '29' },
      }),
    )
    expect(findings.length).toBeGreaterThanOrEqual(2)
    expect(
      findings.every((f) => f.evidenceLevel === 'confirmed_transfer'),
    ).toBe(true)
  })

  it('6. tracker script present without demonstrable PII → potential exposure', () => {
    const findings = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'connect.facebook.net',
        isThirdParty: true,
        type: 'script',
        method: 'GET',
        fields: {},
      }),
    )
    expect(findings).toHaveLength(1)
    expect(findings[0]?.evidenceLevel).toBe('potential_exposure')
    expect(findings[0]?.dataCategory).toBeNull()
  })

  it('7. inaccessible or encoded request body → observed, not confirmed', () => {
    const inaccessible = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'www.google-analytics.com',
        isThirdParty: true,
        bodyInaccessible: true,
      }),
    )
    expect(inaccessible[0]?.evidenceLevel).toBe('observed_activity')
    expect(inaccessible[0]?.dataCategory).toBeNull()

    const encoded = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'api.segment.io',
        isThirdParty: true,
        bodyEncoded: true,
      }),
    )
    expect(encoded[0]?.evidenceLevel).toBe('observed_activity')
    expect(encoded.every((f) => f.evidenceLevel !== 'confirmed_transfer')).toBe(
      true,
    )
  })

  it('8. request to unknown domain without PII is quiet; with inaccessible body notes observation', () => {
    const quiet = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'mystery-collector.example.net',
        isThirdParty: true,
        fields: { foo: 'bar' },
      }),
    )
    expect(quiet).toHaveLength(0)

    const opaque = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'mystery-collector.example.net',
        isThirdParty: true,
        bodyInaccessible: true,
      }),
    )
    expect(opaque).toHaveLength(1)
    expect(opaque[0]?.recipientLabel).toBe('mystery-collector.example.net')
    expect(opaque[0]?.evidenceLevel).toBe('observed_activity')
  })

  it('9. failed or cancelled request still reports attempt without claiming delivery', () => {
    const findings = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'api.segment.io',
        isThirdParty: true,
        outcome: 'failed',
        fields: { email: 'guest@example.com' },
      }),
    )
    expect(findings[0]?.evidenceLevel).toBe('confirmed_transfer')
    expect(findings[0]?.requestOutcome).toBe('failed')
    expect(findings[0]?.details).toMatch(/does not prove successful delivery/i)
  })

  it('10. authentication tokens must not be retained as findings', () => {
    const findings = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'api.stripe.com',
        isThirdParty: true,
        fields: {
          authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.abc.def',
          access_token: 'sk_live_secrettokenvalue',
        },
      }),
    )
    // Stripe request with only secrets → observed activity at most, no confirmed PII
    expect(
      findings.every((f) => f.evidenceLevel !== 'confirmed_transfer'),
    ).toBe(true)
    expect(findings.every((f) => f.maskedValue === null)).toBe(true)
    expect(
      JSON.stringify(findings).includes('sk_live_secrettokenvalue'),
    ).toBe(false)
    expect(JSON.stringify(findings).includes('eyJhbGciOiJIUzI1NiJ9')).toBe(
      false,
    )
  })

  it('never promotes insufficient evidence to confirmed transfer', () => {
    const findings = analyseObservedRequestForTests(
      makeRequest({
        sourceDomain: 'shop.example.com',
        destinationDomain: 'www.googletagmanager.com',
        isThirdParty: true,
        type: 'script',
        fields: {},
      }),
    )
    expect(findings[0]?.evidenceLevel).not.toBe('confirmed_transfer')
  })
})
