import { markNotified } from '../core/finding-store'
import type { Finding } from '../core/types'

/**
 * Quiet notifications: only confirmed transfers by default.
 * Rate-limited per source+destination+category within a session.
 */
export async function maybeNotify(
  finding: Finding,
  notificationsEnabled: boolean,
): Promise<void> {
  if (!notificationsEnabled) return
  if (finding.evidenceLevel !== 'confirmed_transfer') return

  const key = [
    finding.sourceDomain,
    finding.destinationDomain,
    finding.dataCategory ?? 'none',
    finding.evidenceLevel,
  ].join('|')

  const shouldNotify = await markNotified(key)
  if (!shouldNotify) return

  const title = 'Trace'
  const message = finding.summary

  try {
    await chrome.notifications.create(`trace_${finding.id}`, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title,
      message,
      priority: 0,
      silent: true,
    })
  } catch {
    // Notifications may be blocked by the user or OS — fail quietly.
  }
}

export function shouldSurfaceInBadge(findings: Finding[]): number {
  return findings.filter((f) => f.evidenceLevel === 'confirmed_transfer').length
}
