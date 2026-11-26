import type { AccessiblePayload, ObservedRequest } from './types'

const NOISE_RESOURCE_TYPES = new Set([
  'image',
  'stylesheet',
  'font',
  'media',
  'websocket',
  'ping',
  'csp_report',
])

const SECRET_FIELD_PATTERN =
  /^(authorization|cookie|set-cookie|x-api-key|api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|auth[_-]?token|session[_-]?token|client[_-]?secret|password|passwd|secret|bearer)$/i

const SECRET_VALUE_PATTERN =
  /^(bearer\s+[\w.-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|sk_live_[A-Za-z0-9]+|sk_test_[A-Za-z0-9]+)/i

const STATIC_EXTENSIONS =
  /\.(?:png|jpe?g|gif|webp|svg|ico|css|woff2?|ttf|eot|mp4|webm|mp3|avi|map)(?:\?|$)/i

export function isNoiseRequest(input: {
  type: string
  url: string
  method: string
}): boolean {
  if (NOISE_RESOURCE_TYPES.has(input.type)) return true
  if (STATIC_EXTENSIONS.test(input.url)) return true
  // Prefer analysing document/xhr/fetch/script/other navigationally relevant traffic.
  return false
}

export function isSecretFieldName(name: string): boolean {
  return SECRET_FIELD_PATTERN.test(name.trim())
}

export function looksLikeSecretValue(value: string): boolean {
  return SECRET_VALUE_PATTERN.test(value.trim())
}

/**
 * Strip secrets from accessible fields. Never retain auth tokens or cookies.
 */
export function sanitiseFields(
  fields: Record<string, string>,
): Record<string, string> {
  const clean: Record<string, string> = {}
  for (const [key, value] of Object.entries(fields)) {
    if (isSecretFieldName(key)) continue
    if (looksLikeSecretValue(value)) continue
    // Cap value length kept for analysis.
    clean[key] = value.length > 500 ? value.slice(0, 500) : value
  }
  return clean
}

export function filterHeaderNames(names: string[]): string[] {
  return names.filter((name) => !isSecretFieldName(name)).slice(0, 40)
}

/**
 * Decide whether a request is worth deeper analysis after early filters.
 */
export function shouldAnalyse(request: Pick<
  ObservedRequest,
  'type' | 'url' | 'method' | 'isThirdParty' | 'payload'
>): boolean {
  if (isNoiseRequest(request)) return false
  // First-party with no accessible fields and accessible body: low priority unless script.
  const hasFields = Object.keys(request.payload.fields).length > 0
  if (!request.isThirdParty && !hasFields && request.type !== 'script') {
    return false
  }
  return true
}

export function emptyPayload(
  overrides?: Partial<AccessiblePayload>,
): AccessiblePayload {
  return {
    fields: {},
    bodyInaccessible: false,
    bodyEncoded: false,
    ...overrides,
  }
}

/**
 * Extract registrable-ish hostname for first/third party comparison.
 * Uses eTLD+1 approximation (last two labels) for common cases.
 */
export function registrableDomain(hostname: string): string {
  const parts = hostname.toLowerCase().split('.').filter(Boolean)
  if (parts.length <= 2) return parts.join('.')
  // Handle common multi-part public suffixes lightly.
  const multi = new Set(['co.uk', 'com.au', 'co.jp', 'com.br', 'co.in'])
  const lastTwo = parts.slice(-2).join('.')
  if (multi.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.')
  }
  return lastTwo
}

export function isThirdParty(sourceHost: string, destHost: string): boolean {
  if (!sourceHost || !destHost) return true
  return registrableDomain(sourceHost) !== registrableDomain(destHost)
}
