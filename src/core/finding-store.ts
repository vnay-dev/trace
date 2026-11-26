import type { Finding, SessionState, UserPreferences } from './types'

const SESSION_KEY = 'trace_session'
const PREFS_KEY = 'trace_preferences'

const DEFAULT_PREFS: UserPreferences = {
  monitoringEnabled: false,
  notificationsEnabled: true,
}

const DEFAULT_SESSION: SessionState = {
  findings: [],
  notifiedKeys: [],
}

const MAX_FINDINGS = 200

function storageSession(): chrome.storage.SessionStorageArea | null {
  return chrome?.storage?.session ?? null
}

function storageLocal(): chrome.storage.LocalStorageArea | null {
  return chrome?.storage?.local ?? null
}

export async function getPreferences(): Promise<UserPreferences> {
  const local = storageLocal()
  if (!local) return { ...DEFAULT_PREFS }
  const result = await local.get(PREFS_KEY)
  return { ...DEFAULT_PREFS, ...(result[PREFS_KEY] as UserPreferences | undefined) }
}

export async function setPreferences(
  patch: Partial<UserPreferences>,
): Promise<UserPreferences> {
  const current = await getPreferences()
  const next = { ...current, ...patch }
  const local = storageLocal()
  if (local) await local.set({ [PREFS_KEY]: next })
  return next
}

export async function getSession(): Promise<SessionState> {
  const session = storageSession()
  if (!session) return { findings: [], notifiedKeys: [] }
  const result = await session.get(SESSION_KEY)
  const raw = result[SESSION_KEY] as SessionState | undefined
  if (!raw) return { ...DEFAULT_SESSION, findings: [], notifiedKeys: [] }
  return {
    findings: raw.findings ?? [],
    notifiedKeys: raw.notifiedKeys ?? [],
  }
}

async function saveSession(state: SessionState): Promise<void> {
  const session = storageSession()
  if (!session) return
  await session.set({ [SESSION_KEY]: state })
}

export async function addFindings(newFindings: Finding[]): Promise<Finding[]> {
  if (newFindings.length === 0) return []
  const state = await getSession()
  const deduped = newFindings.filter(
    (f) => !state.findings.some((existing) => isDuplicate(existing, f)),
  )
  if (deduped.length === 0) return []
  state.findings = [...deduped, ...state.findings].slice(0, MAX_FINDINGS)
  await saveSession(state)
  return deduped
}

function isDuplicate(a: Finding, b: Finding): boolean {
  return (
    a.sourceDomain === b.sourceDomain &&
    a.destinationDomain === b.destinationDomain &&
    a.evidenceLevel === b.evidenceLevel &&
    a.dataCategory === b.dataCategory &&
    a.maskedValue === b.maskedValue &&
    Math.abs(a.createdAt - b.createdAt) < 5_000
  )
}

export async function clearFindings(): Promise<void> {
  const state = await getSession()
  state.findings = []
  state.notifiedKeys = []
  await saveSession(state)
}

export async function getFindingsForDomain(domain: string): Promise<Finding[]> {
  const state = await getSession()
  return state.findings.filter((f) => f.sourceDomain === domain)
}

export async function markNotified(key: string): Promise<boolean> {
  const state = await getSession()
  if (state.notifiedKeys.includes(key)) return false
  state.notifiedKeys = [...state.notifiedKeys, key].slice(-500)
  await saveSession(state)
  return true
}

export function thirdPartyCount(findings: Finding[]): number {
  const domains = new Set(findings.map((f) => f.destinationDomain))
  return domains.size
}

export function confirmedCount(findings: Finding[]): number {
  return findings.filter((f) => f.evidenceLevel === 'confirmed_transfer').length
}
