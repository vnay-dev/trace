import servicesJson from './data/services.json'
import type { ServiceCategory, ServiceInfo, ServiceMatch } from './types'

const registry = servicesJson as Record<string, ServiceInfo>

function normaliseDomain(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.$/, '')
}

/**
 * Longest-suffix match against the local registry.
 * Unknown domains return category "unknown" and no invented organisation.
 */
export function lookupService(hostname: string): ServiceMatch {
  const domain = normaliseDomain(hostname)
  if (!domain) {
    return {
      domain: hostname,
      organisation: null,
      category: 'unknown',
      serviceName: null,
      known: false,
    }
  }

  const labels = domain.split('.')
  for (let i = 0; i < labels.length - 1; i++) {
    const candidate = labels.slice(i).join('.')
    const entry = registry[candidate]
    if (entry) {
      return {
        domain,
        organisation: entry.organisation ?? null,
        category: entry.category,
        serviceName: entry.serviceName ?? null,
        known: true,
      }
    }
  }

  return {
    domain,
    organisation: null,
    category: 'unknown' satisfies ServiceCategory,
    serviceName: null,
    known: false,
  }
}

export function recipientLabel(match: ServiceMatch): string {
  if (match.organisation && match.serviceName) {
    return `${match.organisation} (${match.serviceName})`
  }
  if (match.organisation) return match.organisation
  if (match.serviceName) return match.serviceName
  return match.domain
}

export function isTrackerCategory(category: ServiceCategory): boolean {
  return (
    category === 'analytics' ||
    category === 'advertising' ||
    category === 'social'
  )
}

export function listRegisteredDomains(): string[] {
  return Object.keys(registry)
}
