import { useState } from 'react'
import { categoryLabel } from '../../core/pii-detector'
import type { Finding } from '../../core/types'
import { EvidenceBadge } from './EvidenceBadge'

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return ''
  }
}

export function FindingCard({ finding }: { finding: Finding }) {
  const [open, setOpen] = useState(false)

  return (
    <article className="finding">
      <div className="finding-top">
        <EvidenceBadge level={finding.evidenceLevel} />
        <span className="finding-time">{formatTime(finding.createdAt)}</span>
      </div>
      <p className="finding-summary">{finding.summary}</p>
      <div className="finding-meta">
        {finding.dataCategory ? (
          <span>{categoryLabel(finding.dataCategory)}</span>
        ) : null}
        {finding.maskedValue ? (
          <span className="masked">{finding.maskedValue}</span>
        ) : null}
        <span>{finding.recipientLabel}</span>
      </div>
      <button
        type="button"
        className="details-toggle"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? 'Hide details' : 'Show details'}
      </button>
      {open ? <pre className="finding-details">{finding.details}</pre> : null}
    </article>
  )
}
