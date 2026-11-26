import { emptyPayload, sanitiseFields } from './data-minimisation'
import type { TraceRequestBody, TraceUploadData } from './request-body'
import type { AccessiblePayload } from './types'

/**
 * Parse query string and optional webRequest requestBody into accessible fields.
 * Marks bodies inaccessible/encoded when they cannot be reliably inspected.
 */
export function parseRequestPayload(
  url: string,
  requestBody?: TraceRequestBody | null,
): AccessiblePayload {
  const fields: Record<string, string> = {}

  try {
    const parsed = new URL(url)
    parsed.searchParams.forEach((value, key) => {
      fields[key] = value
    })
  } catch {
    // ignore malformed URLs
  }

  if (!requestBody) {
    return emptyPayload({ fields: sanitiseFields(fields) })
  }

  if (requestBody.error) {
    return emptyPayload({
      fields: sanitiseFields(fields),
      bodyInaccessible: true,
    })
  }

  if (requestBody.formData) {
    for (const [key, values] of Object.entries(requestBody.formData)) {
      if (values && values.length > 0) {
        const first = values[0]
        fields[key] = typeof first === 'string' ? first : '[binary]'
      }
    }
    return emptyPayload({ fields: sanitiseFields(fields) })
  }

  if (requestBody.raw && requestBody.raw.length > 0) {
    const decoded = decodeRawBody(requestBody.raw)
    if (!decoded) {
      return emptyPayload({
        fields: sanitiseFields(fields),
        bodyInaccessible: true,
      })
    }

    if (decoded.encoded) {
      return emptyPayload({
        fields: sanitiseFields(fields),
        bodyEncoded: true,
      })
    }

    Object.assign(fields, decoded.fields)
    return emptyPayload({ fields: sanitiseFields(fields) })
  }

  return emptyPayload({ fields: sanitiseFields(fields) })
}

function decodeRawBody(
  parts: TraceUploadData[],
): { fields: Record<string, string>; encoded?: boolean } | null {
  const bytes: number[] = []
  for (const part of parts) {
    if (!part.bytes) continue
    const view = new Uint8Array(part.bytes)
    for (let i = 0; i < view.length; i++) bytes.push(view[i]!)
  }

  if (bytes.length === 0) return null
  if (bytes.length > 64_000) {
    return { fields: {}, encoded: true }
  }

  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes))
  } catch {
    return null
  }

  if (!text || looksBinaryOrEncoded(text)) {
    return { fields: {}, encoded: true }
  }

  const trimmed = text.trim()

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const json = JSON.parse(trimmed) as unknown
      return { fields: flattenJson(json) }
    } catch {
      return { fields: {}, encoded: true }
    }
  }

  if (/^[^=&]+=/.test(trimmed) && !trimmed.includes('{')) {
    const parsedFields: Record<string, string> = {}
    try {
      const params = new URLSearchParams(trimmed)
      params.forEach((value, key) => {
        if (key) parsedFields[key] = value
      })
      const keys = Object.keys(parsedFields)
      if (keys.length > 0 && keys.every((k) => /^[\w.-]+$/.test(k))) {
        return { fields: parsedFields }
      }
    } catch {
      // fall through
    }
  }

  return { fields: {}, encoded: true }
}

function looksBinaryOrEncoded(text: string): boolean {
  const sample = text.slice(0, 200)
  let nonPrintable = 0
  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i)
    if (code < 9 || (code > 13 && code < 32)) nonPrintable++
  }
  if (nonPrintable / Math.max(sample.length, 1) > 0.1) return true
  if (/^[A-Za-z0-9+/=_-]{80,}$/.test(sample.replace(/\s/g, ''))) return true
  return false
}

function flattenJson(
  value: unknown,
  prefix = '',
  out: Record<string, string> = {},
  depth = 0,
): Record<string, string> {
  if (depth > 4) return out
  if (value === null || value === undefined) return out

  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    if (prefix) out[prefix] = String(value)
    return out
  }

  if (Array.isArray(value)) {
    value.slice(0, 20).forEach((item, index) => {
      flattenJson(item, prefix ? `${prefix}[${index}]` : `[${index}]`, out, depth + 1)
    })
    return out
  }

  if (typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const next = prefix ? `${prefix}.${key}` : key
      flattenJson(child, next, out, depth + 1)
    }
  }

  return out
}

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}
