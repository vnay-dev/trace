# Trace V1 — Chrome API limitations and known gaps

Trace only reports what it can **demonstrate** from accessible outgoing request data. Much web traffic remains partially or fully opaque to extensions.

## What Chrome exposes

Via `chrome.webRequest` (MV3), Trace can typically see:

- Request URL (including query string)
- HTTP method and resource type
- Initiator / frame context (when provided)
- Timing and completion vs error
- Some request headers (`onSendHeaders`)
- `requestBody` for some form and raw uploads (`onBeforeRequest` + `requestBody` extraInfoSpec)

## What Trace often cannot see

| Data | Availability in V1 |
|------|--------------------|
| Response bodies | **Not available** without the `debugger` API (not requested) |
| Many JSON `fetch` bodies | May be missing, truncated, or opaque depending on browser behaviour |
| Encoded / compressed / binary bodies | Marked inaccessible or encoded — **never** confirmed PII |
| Hashed or encrypted personal data | Cannot be reversed; no confirmed claim |
| HttpOnly cookie values | Not readable as personal-data evidence |
| Restricted headers | May be omitted by Chrome |
| Service worker / extension requests | Out of product scope |

## First-party vs third-party

Trace approximates site ownership with an eTLD+1 heuristic. Unusual public suffixes may be misclassified. Misclassification affects labelling, not fabrication of personal-data claims.

## Service registry

The local domain → organisation map is intentionally small. Unknown destinations show the **domain**, not an invented company name. Presence of a known tracker domain is **not** proof that personal information was shared.

## Service worker lifecycle

MV3 service workers can sleep and restart. Trace:

- Rehydrates preferences from `chrome.storage.local`
- Re-attaches listeners when monitoring is enabled and host permission is present
- Uses a lightweight alarm for periodic wake-up

Findings are **session-scoped** (`chrome.storage.session`) and are not retained across browser restarts by default.

## Failed and cancelled requests

Outbound attempts that fail or are cancelled may still produce findings when personal data was present in the observed request. The UI states that Trace does **not** prove successful delivery, storage, or use by the recipient.

## Personal-data detection gaps

- Unlabelled phone-like numbers are ignored (reduces false positives)
- Names require strong field labels
- Gender/age are never inferred from behaviour or from a name alone
- Nested custom analytics schemas may not be recognised even when a body is readable

## Intentionally out of scope for V1

- Tracker blocking or request modification
- Privacy “scores”
- Form DOM scraping
- Response inspection via `debugger`
- Remote / AI classification of payloads
- Cross-session persistence of sensitive findings
