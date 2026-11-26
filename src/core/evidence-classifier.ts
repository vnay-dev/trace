import { maskValue } from './masking'
import { categoryLabel } from './pii-detector'
import { isTrackerCategory, lookupService, recipientLabel } from './service-registry'
import type {
  DetectedPersonalData,
  EvidenceLevel,
  Finding,
  ObservedRequest,
  ServiceMatch,
} from './types'

function makeId(): string {
  return `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`
}

function destinationIdentified(match: ServiceMatch): boolean {
  // Sufficient confidence: known org/service OR at least a concrete destination domain.
  return Boolean(match.domain)
}

export function classifyRequest(
  request: ObservedRequest,
  detections: DetectedPersonalData[],
): Finding[] {
  const match = lookupService(request.destinationDomain)
  const recipient = recipientLabel(match)
  const findings: Finding[] = []

  // Confirmed transfers: personal data found in accessible outgoing request.
  if (detections.length > 0 && destinationIdentified(match)) {
    for (const detection of detections) {
      const masked = maskValue(detection.category, detection.rawValue)
      const label = categoryLabel(detection.category)
      findings.push({
        id: makeId(),
        createdAt: request.timestamp,
        sourceDomain: request.sourceDomain,
        destinationDomain: request.destinationDomain,
        recipientLabel: recipient,
        serviceCategory: match.category,
        evidenceLevel: 'confirmed_transfer',
        dataCategory: detection.category,
        maskedValue: masked,
        requestMethod: request.method,
        requestType: request.type,
        requestOutcome: request.outcome,
        tabId: request.tabId,
        summary: `Your ${label} was included in a request sent to ${recipient}.`,
        details: buildConfirmedDetails(request, match, detection, masked),
      })
    }
    return findings
  }

  // Inaccessible / encoded body to a known third-party tracker → observed, data unconfirmed
  // (not confirmed, not upgraded).
  if (
    request.isThirdParty &&
    match.known &&
    (request.payload.bodyInaccessible || request.payload.bodyEncoded)
  ) {
    findings.push({
      id: makeId(),
      createdAt: request.timestamp,
      sourceDomain: request.sourceDomain,
      destinationDomain: request.destinationDomain,
      recipientLabel: recipient,
      serviceCategory: match.category,
      evidenceLevel: 'observed_activity',
      dataCategory: null,
      maskedValue: null,
      requestMethod: request.method,
      requestType: request.type,
      requestOutcome: request.outcome,
      tabId: request.tabId,
      summary: `A request was sent to ${recipient}. We could not verify whether personal information was included.`,
      details: buildObservedDetails(request, match, 'Request body was inaccessible or encoded.'),
    })
    return findings
  }

  // Known third-party with no identifiable personal data → observed activity.
  if (request.isThirdParty && match.known && detections.length === 0) {
    // Script-only tracker presence without transferable fields → potential exposure
    // when the request type is script and there are no query fields.
    const fieldCount = Object.keys(request.payload.fields).length
    if (
      request.type === 'script' &&
      fieldCount === 0 &&
      isTrackerCategory(match.category)
    ) {
      findings.push({
        id: makeId(),
        createdAt: request.timestamp,
        sourceDomain: request.sourceDomain,
        destinationDomain: request.destinationDomain,
        recipientLabel: recipient,
        serviceCategory: match.category,
        evidenceLevel: 'potential_exposure',
        dataCategory: null,
        maskedValue: null,
        requestMethod: request.method,
        requestType: request.type,
        requestOutcome: request.outcome,
        tabId: request.tabId,
        summary: `A known ${categoryWord(match.category)} script from ${recipient} is present on this website. Trace has not confirmed that your personal information was transmitted.`,
        details: buildObservedDetails(
          request,
          match,
          'Script load observed; no personal-data transfer verified.',
        ),
      })
      return findings
    }

    findings.push({
      id: makeId(),
      createdAt: request.timestamp,
      sourceDomain: request.sourceDomain,
      destinationDomain: request.destinationDomain,
      recipientLabel: recipient,
      serviceCategory: match.category,
      evidenceLevel: 'observed_activity',
      dataCategory: null,
      maskedValue: null,
      requestMethod: request.method,
      requestType: request.type,
      requestOutcome: request.outcome,
      tabId: request.tabId,
      summary: `A request was sent to ${recipient}. We could not verify whether personal information was included.`,
      details: buildObservedDetails(
        request,
        match,
        'No identifiable personal-data fields were found in accessible request data.',
      ),
    })
    return findings
  }

  // Unknown third-party domain with no PII — usually skip to avoid noise.
  // If there was inaccessible body, note potential only when third-party.
  if (
    request.isThirdParty &&
    !match.known &&
    (request.payload.bodyInaccessible || request.payload.bodyEncoded)
  ) {
    findings.push({
      id: makeId(),
      createdAt: request.timestamp,
      sourceDomain: request.sourceDomain,
      destinationDomain: request.destinationDomain,
      recipientLabel: request.destinationDomain,
      serviceCategory: 'unknown',
      evidenceLevel: 'observed_activity',
      dataCategory: null,
      maskedValue: null,
      requestMethod: request.method,
      requestType: request.type,
      requestOutcome: request.outcome,
      tabId: request.tabId,
      summary: `A request was sent to ${request.destinationDomain}. We could not verify whether personal information was included.`,
      details: buildObservedDetails(
        request,
        match,
        'Destination is not in the local service registry; body inaccessible or encoded.',
      ),
    })
  }

  return findings
}

function categoryWord(category: string): string {
  switch (category) {
    case 'advertising':
      return 'advertising'
    case 'analytics':
      return 'analytics'
    case 'social':
      return 'social'
    default:
      return 'third-party'
  }
}

function buildConfirmedDetails(
  request: ObservedRequest,
  match: ServiceMatch,
  detection: DetectedPersonalData,
  masked: string,
): string {
  const parts = [
    `Evidence level: confirmed transfer`,
    `Data category: ${categoryLabel(detection.category)}`,
    `Masked value: ${masked}`,
    detection.fieldName ? `Field name: ${detection.fieldName}` : null,
    `Source: ${request.sourceDomain}`,
    `Destination: ${request.destinationDomain}`,
    `Recipient: ${recipientLabel(match)}`,
    `Method: ${request.method}`,
    `Request type: ${request.type}`,
    `Outcome: ${request.outcome}`,
    request.outcome === 'failed' || request.outcome === 'cancelled'
      ? 'Note: Trace observed an outbound attempt; this does not prove successful delivery, storage, or use.'
      : 'Note: Observation of an outgoing request does not prove how the recipient stored or used the data.',
  ]
  return parts.filter(Boolean).join('\n')
}

function buildObservedDetails(
  request: ObservedRequest,
  match: ServiceMatch,
  note: string,
): string {
  return [
    `Evidence level: observed / potential`,
    `Source: ${request.sourceDomain}`,
    `Destination: ${request.destinationDomain}`,
    `Recipient: ${recipientLabel(match)}`,
    `Known service: ${match.known ? 'yes' : 'no'}`,
    `Method: ${request.method}`,
    `Request type: ${request.type}`,
    `Outcome: ${request.outcome}`,
    note,
    'Trace does not claim personal information was shared without verifying it in accessible request data.',
  ].join('\n')
}

export function evidenceLabel(level: EvidenceLevel): string {
  switch (level) {
    case 'confirmed_transfer':
      return 'Confirmed transfer'
    case 'observed_activity':
      return 'Observed activity'
    case 'potential_exposure':
      return 'Potential exposure'
  }
}
