# Trace V1 — Manual QA checklist

## Setup

- [ ] `npm install`
- [ ] `npm test` passes
- [ ] `npm run build` succeeds
- [ ] Load `dist` as an unpacked extension in Chrome

## Permissions and monitoring

- [ ] Fresh install: popup shows enable-monitoring / allow website access state
- [ ] Denying host permission leaves monitoring inactive; no listeners claim to run
- [ ] Granting host permission enables observation without opening DevTools
- [ ] Toggle **Monitor requests** off stops new findings
- [ ] Toggle **Notifications** off suppresses Chrome notifications

## Observation without DevTools

- [ ] Browse a normal HTTPS site with monitoring on
- [ ] Confirm findings can appear while DevTools remains closed
- [ ] Reload the extension / wait for service-worker idle restart; monitoring resumes when enabled

## Evidence honesty

- [ ] Presence of Google Analytics / Tag Manager alone does **not** create a confirmed email/phone/age/gender transfer
- [ ] Confirmed findings only appear when labelled personal data is visible in an outgoing request Trace can read
- [ ] Inaccessible bodies produce observed/potential language, never confirmed PII claims
- [ ] Failed/cancelled requests do not claim successful delivery or storage

## Popup UX

- [ ] Current site domain is shown for a normal web tab
- [ ] Chrome internal pages show a calm empty / unsupported state
- [ ] Confirmed vs observed vs potential badges are visually distinct without alarm styling
- [ ] Details view shows destination domain and evidence notes
- [ ] Sensitive values are masked (e.g. phone last two digits)
- [ ] **Clear findings** empties the session list
- [ ] No privacy score is shown

## Notifications

- [ ] Confirmed transfer can produce a quiet, dismissible notification
- [ ] Duplicate same finding does not spam notifications in-session
- [ ] Tracker-only / unconfirmed activity does not notify

## Synthetic test page

- [ ] Serve or open `tests/fixtures/synthetic-page.html` in Chrome (via a local static server if file:// limits requests)
- [ ] With monitoring on, click **Send labelled email** and **Send labelled phone**
- [ ] Confirm Trace popup shows confirmed transfers with masked values when query/body data is visible to `webRequest`
- [ ] Click **Load analytics script** and confirm potential/observed activity — not a confirmed personal-data transfer
- [ ] Do **not** use real customer data
