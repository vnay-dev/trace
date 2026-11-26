import { emptyPayload } from '../src/core/data-minimisation'
import type { AccessiblePayload, ObservedRequest, RequestOutcome } from '../src/core/types'

export function makeRequest(
  overrides: Partial<ObservedRequest> & {
    fields?: Record<string, string>
    bodyInaccessible?: boolean
    bodyEncoded?: boolean
  } = {},
): ObservedRequest {
  const {
    fields,
    bodyInaccessible,
    bodyEncoded,
    payload: payloadOverride,
    ...rest
  } = overrides

  const payload: AccessiblePayload =
    payloadOverride ??
    emptyPayload({
      fields: fields ?? {},
      bodyInaccessible: bodyInaccessible ?? false,
      bodyEncoded: bodyEncoded ?? false,
    })

  return {
    id: rest.id ?? 'req_1',
    url: rest.url ?? 'https://example.com/',
    method: rest.method ?? 'GET',
    type: rest.type ?? 'xmlhttprequest',
    timestamp: rest.timestamp ?? Date.now(),
    tabId: rest.tabId ?? 1,
    sourceDomain: rest.sourceDomain ?? 'shop.example.com',
    destinationDomain: rest.destinationDomain ?? 'shop.example.com',
    isThirdParty: rest.isThirdParty ?? false,
    outcome: (rest.outcome ?? 'completed') as RequestOutcome,
    payload,
    headerNames: rest.headerNames ?? [],
  }
}
