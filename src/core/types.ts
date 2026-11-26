/** Evidence levels — never promote lower to higher without new evidence. */
export type EvidenceLevel =
  | 'confirmed_transfer'
  | 'observed_activity'
  | 'potential_exposure'

export type ServiceCategory =
  | 'analytics'
  | 'advertising'
  | 'social'
  | 'payment'
  | 'cdn'
  | 'other'
  | 'unknown'

export type PersonalDataCategory =
  | 'email'
  | 'phone'
  | 'age'
  | 'date_of_birth'
  | 'gender'
  | 'name'
  | 'other_personal'

export type RequestOutcome = 'pending' | 'completed' | 'failed' | 'cancelled'

export interface ServiceInfo {
  /** Organisation name when confidently known; otherwise omit. */
  organisation?: string
  category: ServiceCategory
  /** Display label for the service product when known. */
  serviceName?: string
  aliases?: string[]
}

export interface ServiceMatch {
  domain: string
  organisation: string | null
  category: ServiceCategory
  serviceName: string | null
  known: boolean
}

export interface AccessiblePayload {
  /** Key/value pairs from query string, form fields, or parsed JSON. */
  fields: Record<string, string>
  /** True when a body existed but could not be inspected. */
  bodyInaccessible: boolean
  /** True when content appeared encoded/hashed beyond reliable inspection. */
  bodyEncoded: boolean
}

export interface ObservedRequest {
  id: string
  url: string
  method: string
  type: string
  timestamp: number
  tabId: number
  sourceDomain: string
  destinationDomain: string
  isThirdParty: boolean
  outcome: RequestOutcome
  payload: AccessiblePayload
  /** Header names only after secret redaction — never cookie/auth values. */
  headerNames: string[]
}

export interface DetectedPersonalData {
  category: PersonalDataCategory
  /** Field name that supported the classification, if any. */
  fieldName: string | null
  /** Raw value used only transiently for masking — never persist. */
  rawValue: string
  confidence: 'high' | 'medium'
}

export interface Finding {
  id: string
  createdAt: number
  sourceDomain: string
  destinationDomain: string
  recipientLabel: string
  serviceCategory: ServiceCategory
  evidenceLevel: EvidenceLevel
  dataCategory: PersonalDataCategory | null
  /** Masked representation only. */
  maskedValue: string | null
  requestMethod: string
  requestType: string
  requestOutcome: RequestOutcome
  tabId: number
  summary: string
  details: string
}

export interface UserPreferences {
  monitoringEnabled: boolean
  notificationsEnabled: boolean
}

export interface SessionState {
  findings: Finding[]
  /** Domains already notified this session for rate limiting. */
  notifiedKeys: string[]
}

export type MessageType =
  | { type: 'GET_POPUP_STATE'; tabId?: number; sourceDomain?: string }
  | { type: 'CLEAR_FINDINGS' }
  | { type: 'SET_PREFERENCES'; preferences: Partial<UserPreferences> }
  | { type: 'REQUEST_HOST_PERMISSION' }
  | { type: 'CHECK_HOST_PERMISSION' }

export interface PopupState {
  preferences: UserPreferences
  hasHostPermission: boolean
  sourceDomain: string | null
  findings: Finding[]
  thirdPartyCount: number
  confirmedCount: number
}
