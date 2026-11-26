# Trace privacy guarantees

## Local-first analysis

All request observation and personal-data detection run inside your browser (extension service worker and popup). V1 does not include a Trace backend and does not call AI or third-party processing APIs with browsing content.

## What is stored

| Stored | Where | Lifetime |
|--------|-------|----------|
| Masked findings (category, recipient, evidence level, summary) | `chrome.storage.session` | Current browser session |
| Preferences (monitoring on/off, notifications on/off) | `chrome.storage.local` | Until you change them |
| Notification dedupe keys | `chrome.storage.session` | Current browser session |

## What is not stored

- Raw personal-data values (only masked forms are persisted)
- Raw request bodies
- Cookie values
- Authentication tokens / API keys
- Complete browsing history on any remote server

Raw fields exist in memory only during analysis of a single request, then are cleared.

## What Trace will not claim

- That a company received your age, gender, phone, or email merely because an analytics script is present
- That a cookie proves a company received a specific personal detail
- That data was sold, stored, or used for advertising unless independently evidenced (V1 does not assert these)

## User controls

- Grant or deny optional website access
- Disable monitoring
- Disable notifications
- Clear session findings from the popup

## Network egress

Aside from Chrome’s own extension update mechanisms, Trace V1 does not send observed browsing activity or personal data to external services.
