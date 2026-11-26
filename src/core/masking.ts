import type { PersonalDataCategory } from './types'

export function maskValue(
  category: PersonalDataCategory,
  value: string,
): string {
  const trimmed = value.trim()
  if (!trimmed) return '••••'

  switch (category) {
    case 'email': {
      const at = trimmed.indexOf('@')
      if (at <= 0) return '••••@••••'
      const local = trimmed.slice(0, at)
      const domain = trimmed.slice(at + 1)
      const localMask =
        local.length <= 1 ? '•' : `${local[0]}${'•'.repeat(Math.min(local.length - 1, 6))}`
      return `${localMask}@${domain}`
    }
    case 'phone': {
      const digits = trimmed.replace(/\D/g, '')
      if (digits.length < 2) return '••••'
      return `${'•'.repeat(Math.max(digits.length - 2, 4))}${digits.slice(-2)}`
    }
    case 'name': {
      if (trimmed.length <= 1) return '•'
      return `${trimmed[0]}${'•'.repeat(Math.min(trimmed.length - 1, 8))}`
    }
    case 'age':
      return '••'
    case 'date_of_birth':
      return '••••-••-••'
    case 'gender':
      return '••••'
    case 'other_personal':
    default: {
      if (trimmed.length <= 2) return '••'
      return `${'•'.repeat(Math.max(trimmed.length - 2, 4))}${trimmed.slice(-2)}`
    }
  }
}
