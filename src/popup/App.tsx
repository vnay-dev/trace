import { useCallback, useEffect, useState } from 'react'
import type { PopupState } from '../core/types'
import {
  clearFindings,
  fetchPopupState,
  getActiveSourceDomain,
  requestHostPermission,
  updatePreferences,
} from './api'
import { FindingCard } from './components/FindingCard'
import { StatePanel } from './components/StatePanel'

export function App() {
  const [state, setState] = useState<PopupState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const domain = await getActiveSourceDomain()
      const next = await fetchPopupState(domain)
      setState(next)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Trace.')
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function onEnableMonitoring() {
    setBusy(true)
    try {
      const granted = await requestHostPermission()
      if (!granted) {
        setError('Website access was not granted. Trace needs it to observe requests.')
      }
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function onToggleMonitoring(enabled: boolean) {
    if (enabled && state && !state.hasHostPermission) {
      await onEnableMonitoring()
      return
    }
    await updatePreferences({ monitoringEnabled: enabled })
    await refresh()
  }

  async function onToggleNotifications(enabled: boolean) {
    await updatePreferences({ notificationsEnabled: enabled })
    await refresh()
  }

  async function onClear() {
    await clearFindings()
    await refresh()
  }

  if (error && !state) {
    return (
      <div className="app">
        <header className="header">
          <div className="brand">
            <span className="brand-name">Trace</span>
          </div>
        </header>
        <StatePanel title="Something went wrong" body={error} />
      </div>
    )
  }

  if (!state) {
    return <div className="loading">Loading Trace…</div>
  }

  const monitoringOff = !state.preferences.monitoringEnabled
  const needsPermission = !state.hasHostPermission
  const unsupportedPage = !state.sourceDomain

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-name">Trace</span>
          <span className="brand-tag">See what you share</span>
        </div>
        <div className="site-row">
          <div>
            <div className="site-domain">
              {state.sourceDomain ?? 'No active website'}
            </div>
            <div className="site-meta">
              {needsPermission
                ? 'Monitoring requires website access'
                : monitoringOff
                  ? 'Monitoring is off'
                  : 'Observing this session'}
            </div>
          </div>
        </div>
      </header>

      {needsPermission ? (
        <StatePanel
          title="Enable monitoring"
          body="Trace observes outgoing requests on pages you visit and analyses them locally. Grant website access to start. Trace never uploads your browsing data."
          actionLabel={busy ? 'Waiting…' : 'Allow website access'}
          onAction={() => void onEnableMonitoring()}
          primary
        />
      ) : null}

      {!needsPermission && monitoringOff ? (
        <StatePanel
          title="Monitoring is off"
          body="Turn on monitoring to observe personal data flows for the current browsing session."
          actionLabel="Turn on monitoring"
          onAction={() => void onToggleMonitoring(true)}
          primary
        />
      ) : null}

      {!needsPermission && !monitoringOff && unsupportedPage ? (
        <StatePanel
          title="Open a website"
          body="Trace reports activity for the site in your active tab. Open a normal web page to see findings."
        />
      ) : null}

      {!needsPermission && !monitoringOff && !unsupportedPage ? (
        <>
          <div className="summary">
            <div className="summary-card">
              <div className="summary-label">Third parties</div>
              <div className="summary-value">{state.thirdPartyCount}</div>
            </div>
            <div className="summary-card">
              <div className="summary-label">Confirmed</div>
              <div className="summary-value">{state.confirmedCount}</div>
            </div>
          </div>

          <section className="section">
            <div className="section-title">Findings this session</div>
            {state.findings.length === 0 ? (
              <StatePanel
                title="No findings yet"
                body="When Trace verifies personal information in an outgoing request, or observes a relevant third-party service, it will appear here."
              />
            ) : (
              <div className="finding-list">
                {state.findings.map((finding) => (
                  <FindingCard key={finding.id} finding={finding} />
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}

      {error ? (
        <div className="section">
          <p style={{ color: 'var(--ink-muted)', margin: 0 }}>{error}</p>
        </div>
      ) : null}

      <footer className="footer">
        <div className="footer-row">
          <label className="toggle">
            <input
              type="checkbox"
              checked={state.preferences.monitoringEnabled && state.hasHostPermission}
              onChange={(e) => void onToggleMonitoring(e.target.checked)}
            />
            Monitor requests
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={state.preferences.notificationsEnabled}
              onChange={(e) => void onToggleNotifications(e.target.checked)}
            />
            Notifications
          </label>
        </div>
        <div className="footer-row">
          <button type="button" className="btn btn-ghost" onClick={() => void onClear()}>
            Clear findings
          </button>
          <button type="button" className="btn" onClick={() => void refresh()}>
            Refresh
          </button>
        </div>
      </footer>
    </div>
  )
}
