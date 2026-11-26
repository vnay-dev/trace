import { isSecretFieldName, looksLikeSecretValue } from './data-minimisation'
import type { AccessiblePayload, DetectedPersonalData, PersonalDataCategory } from './types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const PHONE_RE =
  /^(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}$/

const DOB_RE =
  /^(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})$/

const GENDER_VALUES = new Set([
  'male',
  'female',
  'm',
  'f',
  'non-binary',
  'nonbinary',
  'other',
  'prefer_not_to_say',
  'prefer not to say',
  'unspecified',
])

type FieldRule = {
  category: PersonalDataCategory
  patterns: RegExp[]
}

const FIELD_RULES: FieldRule[] = [
  {
    category: 'email',
    patterns: [/^e-?mail$/i, /^email_?address$/i, /^user_?email$/i, /^contact_?email$/i],
  },
  {
    category: 'phone',
    patterns: [
      /^phone$/i,
      /^phone_?number$/i,
      /^mobile$/i,
      /^mobile_?number$/i,
      /^tel$/i,
      /^telephone$/i,
      /^cell$/i,
      /^msisdn$/i,
    ],
  },
  {
    category: 'age',
    patterns: [/^age$/i, /^user_?age$/i, /^passenger_?age$/i],
  },
  {
    category: 'date_of_birth',
    patterns: [
      /^dob$/i,
      /^date_?of_?birth$/i,
      /^birth_?date$/i,
      /^birthday$/i,
      /^birthdate$/i,
    ],
  },
  {
    category: 'gender',
    patterns: [/^gender$/i, /^sex$/i, /^user_?gender$/i],
  },
  {
    category: 'name',
    patterns: [
      /^full_?name$/i,
      /^first_?name$/i,
      /^last_?name$/i,
      /^given_?name$/i,
      /^family_?name$/i,
      /^surname$/i,
      /^passenger_?name$/i,
      /^customer_?name$/i,
      /^display_?name$/i,
    ],
  },
]

function matchFieldRule(fieldName: string): PersonalDataCategory | null {
  for (const rule of FIELD_RULES) {
    if (rule.patterns.some((p) => p.test(fieldName))) return rule.category
  }
  return null
}

function isPlausibleEmail(value: string): boolean {
  return EMAIL_RE.test(value) && value.length <= 254
}

function isPlausiblePhone(value: string): boolean {
  const digits = value.replace(/\D/g, '')
  if (digits.length < 8 || digits.length > 15) return false
  // Reject pure timestamps / IDs that happen to be long numbers without separators
  // unless field labelling already pointed here — caller controls that.
  return PHONE_RE.test(value.trim()) || (digits.length >= 10 && digits.length <= 15)
}

function isPlausibleAge(value: string): boolean {
  if (!/^\d{1,3}$/.test(value.trim())) return false
  const n = Number(value)
  return n >= 0 && n <= 120
}

function isPlausibleName(value: string): boolean {
  const v = value.trim()
  if (v.length < 2 || v.length > 80) return false
  if (/\d/.test(v)) return false
  if (looksLikeSecretValue(v)) return false
  return /^[\p{L}][\p{L}\s'.-]*$/u.test(v)
}

function valueSupportsCategory(
  category: PersonalDataCategory,
  value: string,
): boolean {
  switch (category) {
    case 'email':
      return isPlausibleEmail(value)
    case 'phone':
      return isPlausiblePhone(value)
    case 'age':
      return isPlausibleAge(value)
    case 'date_of_birth':
      return DOB_RE.test(value.trim())
    case 'gender':
      return GENDER_VALUES.has(value.trim().toLowerCase()) || value.trim().length <= 32
    case 'name':
      return isPlausibleName(value)
    case 'other_personal':
      return value.trim().length > 0 && !looksLikeSecretValue(value)
  }
}

/**
 * Conservative PII detection from accessible outgoing request fields only.
 * Does not infer gender from names, age from behaviour, or treat bare numbers as phones
 * unless a field label strongly indicates phone.
 */
export function detectPersonalData(
  payload: AccessiblePayload,
): DetectedPersonalData[] {
  if (payload.bodyEncoded) return []

  const findings: DetectedPersonalData[] = []
  const seen = new Set<string>()

  for (const [rawKey, rawValue] of Object.entries(payload.fields)) {
    const key = rawKey.trim()
    const value = rawValue.trim()
    if (!key || !value) continue
    if (isSecretFieldName(key) || looksLikeSecretValue(value)) continue

    const labelled = matchFieldRule(key)
    if (labelled) {
      if (!valueSupportsCategory(labelled, value)) continue
      const id = `${labelled}:${key}`
      if (seen.has(id)) continue
      seen.add(id)
      findings.push({
        category: labelled,
        fieldName: key,
        rawValue: value,
        confidence: 'high',
      })
      continue
    }

    // Unlabelled email pattern only — strong structural signal.
    if (isPlausibleEmail(value)) {
      const id = `email:${value.toLowerCase()}`
      if (seen.has(id)) continue
      seen.add(id)
      findings.push({
        category: 'email',
        fieldName: key,
        rawValue: value,
        confidence: 'medium',
      })
    }

    // Do NOT treat unlabelled digit strings as phone numbers.
  }

  return findings
}

export function categoryLabel(category: PersonalDataCategory): string {
  switch (category) {
    case 'email':
      return 'email address'
    case 'phone':
      return 'phone number'
    case 'age':
      return 'age'
    case 'date_of_birth':
      return 'date of birth'
    case 'gender':
      return 'gender'
    case 'name':
      return 'name'
    case 'other_personal':
      return 'personal information'
  }
}
