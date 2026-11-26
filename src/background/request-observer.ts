import {
  filterHeaderNames,
  isThirdParty,
  shouldAnalyse,
} from '../core/data-minimisation'
import { classifyRequest } from '../core/evidence-classifier'
import { addFindings, getPreferences } from '../core/finding-store'
import { detectPersonalData } from '../core/pii-detector'
import { hostnameOf, parseRequestPayload } from '../core/payload-parser'
import type { ObservedRequest, RequestOutcome } from '../core/types'
import { maybeNotify } from './notification-rules'

/** In-memory pending requests — cleared after analysis; never persisted raw. */
const pending = new Map<
  string,
  {
    request: ObservedRequest
    analysed: boolean
  }
>()

const FILTER: chrome.webRequest.RequestFilter = {
  urls: ['http://*/*', 'https://*/*'],
}

let listenersAttached = false

export function areListenersAttached(): boolean {
  return listenersAttached
}

export async function startObservation(): Promise<boolean> {
  const granted = await chrome.permissions.contains({
    origins: ['http://*/*', 'https://*/*'],
  })
  if (!granted) {
    stopObservation()
    return false
  }

  const prefs = await getPreferences()
  if (!prefs.monitoringEnabled) {
    stopObservation()
    return false
  }

  if (listenersAttached) return true
  attachListeners()
  listenersAttached = true
  return true
}

export function stopObservation(): void {
  if (!listenersAttached) {
    pending.clear()
    return
  }
  detachListeners()
  listenersAttached = false
  pending.clear()
}

function attachListeners(): void {
  chrome.webRequest.onBeforeRequest.addListener(
    onBeforeRequest,
    FILTER,
    ['requestBody'],
  )
  chrome.webRequest.onSendHeaders.addListener(
    onSendHeaders,
    FILTER,
    ['requestHeaders'],
  )
  chrome.webRequest.onCompleted.addListener(onCompleted, FILTER)
  chrome.webRequest.onErrorOccurred.addListener(onErrorOccurred, FILTER)
}

function detachListeners(): void {
  try {
    chrome.webRequest.onBeforeRequest.removeListener(onBeforeRequest)
    chrome.webRequest.onSendHeaders.removeListener(onSendHeaders)
    chrome.webRequest.onCompleted.removeListener(onCompleted)
    chrome.webRequest.onErrorOccurred.removeListener(onErrorOccurred)
  } catch {
    // listeners may already be gone after SW restart
  }
}

function requestKey(details: { requestId: string }): string {
  return details.requestId
}

function onBeforeRequest(
  details: chrome.webRequest.OnBeforeRequestDetails,
): undefined {
  void handleBeforeRequest(details)
  return undefined
}

async function handleBeforeRequest(
  details: chrome.webRequest.OnBeforeRequestDetails,
): Promise<void> {
  const prefs = await getPreferences()
  if (!prefs.monitoringEnabled) return

  if (
    details.url.startsWith('chrome-extension://') ||
    details.url.startsWith('chrome://')
  ) {
    return
  }

  const destinationDomain = hostnameOf(details.url)
  if (!destinationDomain) return

  const sourceDomain =
    initiatorDomain(details) || (await tabDomain(details.tabId))
  if (!sourceDomain) return

  const payload = parseRequestPayload(details.url, details.requestBody ?? null)

  const observed: ObservedRequest = {
    id: details.requestId,
    url: details.url,
    method: details.method,
    type: details.type,
    timestamp: details.timeStamp || Date.now(),
    tabId: details.tabId,
    sourceDomain,
    destinationDomain,
    isThirdParty: isThirdParty(sourceDomain, destinationDomain),
    outcome: 'pending',
    payload,
    headerNames: [],
  }

  if (!shouldAnalyse(observed) && !hasUsefulPayload(observed)) {
    return
  }

  pending.set(requestKey(details), { request: observed, analysed: false })
  await analyseAndStore(details.requestId, 'pending')
}

function onSendHeaders(details: chrome.webRequest.OnSendHeadersDetails): void {
  const entry = pending.get(requestKey(details))
  if (!entry) return
  const names = (details.requestHeaders ?? []).map((h) => h.name)
  entry.request.headerNames = filterHeaderNames(names)
}

function onCompleted(details: chrome.webRequest.OnCompletedDetails): void {
  void finalise(details.requestId, 'completed')
}

function onErrorOccurred(details: chrome.webRequest.OnErrorOccurredDetails): void {
  const cancelled =
    details.error?.toLowerCase().includes('cancel') ||
    details.error === 'net::ERR_ABORTED'
  void finalise(details.requestId, cancelled ? 'cancelled' : 'failed')
}

async function finalise(
  requestId: string,
  outcome: RequestOutcome,
): Promise<void> {
  const entry = pending.get(requestId)
  if (!entry) return
  entry.request.outcome = outcome
  if (!entry.analysed) {
    await analyseAndStore(requestId, outcome)
  }
  pending.delete(requestId)
}

async function analyseAndStore(
  requestId: string,
  outcome: RequestOutcome,
): Promise<void> {
  const entry = pending.get(requestId)
  if (!entry || entry.analysed) return

  entry.request.outcome = outcome
  const request = entry.request

  if (!shouldAnalyse(request) && !hasUsefulPayload(request)) {
    entry.analysed = true
    return
  }

  const detections = detectPersonalData(request.payload)
  const findings = classifyRequest(request, detections)

  request.payload = {
    fields: {},
    bodyInaccessible: request.payload.bodyInaccessible,
    bodyEncoded: request.payload.bodyEncoded,
  }
  entry.analysed = true

  if (findings.length === 0) return

  const added = await addFindings(findings)
  const prefs = await getPreferences()
  for (const finding of added) {
    await maybeNotify(finding, prefs.notificationsEnabled)
  }
}

function hasUsefulPayload(request: ObservedRequest): boolean {
  return (
    Object.keys(request.payload.fields).length > 0 ||
    request.payload.bodyInaccessible ||
    request.payload.bodyEncoded ||
    (request.isThirdParty && request.type === 'script')
  )
}

function initiatorDomain(details: {
  initiator?: string
}): string {
  if (details.initiator && details.initiator !== 'null') {
    try {
      return new URL(details.initiator).hostname
    } catch {
      // ignore
    }
  }
  return ''
}

async function tabDomain(tabId: number): Promise<string> {
  if (tabId < 0) return ''
  try {
    const tab = await chrome.tabs.get(tabId)
    if (!tab.url) return ''
    return hostnameOf(tab.url)
  } catch {
    return ''
  }
}

/** Test helper: run the analysis pipeline without Chrome APIs. */
export function analyseObservedRequestForTests(
  request: ObservedRequest,
): ReturnType<typeof classifyRequest> {
  const detections = detectPersonalData(request.payload)
  return classifyRequest(request, detections)
}
