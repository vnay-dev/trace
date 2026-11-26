# Trace

**See what you share. Know who receives it.**

Trace is a Chrome extension (Manifest V3) that quietly observes eligible browser network requests and helps ordinary users understand personal data sharing — with evidence, not guesses.

## What Trace does

1. Observes outgoing requests on websites you allow it to monitor
2. Identifies known third-party destinations (analytics, ads, social, payments, CDN)
3. Detects supported personal information **only when it appears in accessible outgoing request data**
4. Assigns an evidence level to every finding
5. Shows a calm, current-site report in the popup
6. Notifies only for meaningful, sufficiently supported findings

## Evidence levels

| Level | Meaning |
|-------|---------|
| **Confirmed transfer** | A specific personal-data value or clearly identified field was found in an observable outgoing request, and the destination was identified. |
| **Observed activity** | A request to an identified third-party was seen; specific personal information could not be verified. |
| **Potential exposure** | A known tracker/script was present; Trace has **not** confirmed personal-data transmission. |

Lower levels are never promoted to confirmed transfers.

## Install (development)

```bash
npm install
npm test
npm run build
```

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked** → select the `dist` folder
4. Open the Trace popup → **Allow website access** to enable monitoring

```bash
npm run dev
```

Starts a Vite/CRX dev build with HMR for the popup.

## Permissions

| Permission | Why |
|------------|-----|
| `webRequest` | Observe request URL, method, type, initiator, and available headers/body |
| `storage` | Session findings + preferences (monitoring / notifications) |
| `notifications` | Quiet alerts for confirmed transfers |
| `alarms` | Periodic service-worker wake for listener rehydration |
| `activeTab` | Read the active tab’s site when you open the popup |
| `tabs` | Attribute requests to the page you are viewing (source site in findings) |
| Optional `http://*/*`, `https://*/*` | Required to attach network listeners; granted only when you enable monitoring |

**Not used:** `debugger`, remote analytics, AI APIs, or any backend that receives browsing data.

## Architecture

```
src/
  background/     Service worker: observation, notifications, messaging
  core/           Pure analysis: minimisation, registry, PII, evidence, store
  popup/          React report UI
tests/            Vitest coverage for detection and classification
docs/             Limitations, privacy guarantees, QA checklist
```

Analysis runs **locally** in the browser. Raw request fields are held in memory only long enough to classify, then discarded. Persisted findings use **masked** values only and live in `chrome.storage.session` (cleared when the browser session ends).

## Privacy guarantees

- No upload of raw request bodies, personal values, cookies, or tokens
- No complete browsing-history collection on a remote server
- No telemetry that exposes browsing activity
- Secrets (`Authorization`, cookies, API keys, JWTs) are redacted and never stored as findings
- Monitoring and notifications can be turned off; findings can be cleared anytime

See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) and [docs/PRIVACY.md](docs/PRIVACY.md).

## Tests

```bash
npm test
```

Automated tests cover the V1 acceptance scenarios (first-party noise, analytics without PII, labelled email/phone/age/gender, tracker scripts, inaccessible bodies, unknown domains, failed requests, and secret redaction).

Manual checks: [docs/QA_CHECKLIST.md](docs/QA_CHECKLIST.md).

## Tagline

*See what you share. Know who receives it.*
