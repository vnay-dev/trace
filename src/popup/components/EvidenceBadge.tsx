import { evidenceLabel } from '../../core/evidence-classifier'
import type { EvidenceLevel } from '../../core/types'

const CLASS_MAP: Record<EvidenceLevel, string> = {
  confirmed_transfer: 'badge-confirmed',
  observed_activity: 'badge-observed',
  potential_exposure: 'badge-potential',
}

export function EvidenceBadge({ level }: { level: EvidenceLevel }) {
  return (
    <span className={`badge ${CLASS_MAP[level]}`}>{evidenceLabel(level)}</span>
  )
}
