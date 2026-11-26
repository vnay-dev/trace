import {
  clearFindings,
  confirmedCount,
  getFindingsForDomain,
  getPreferences,
  setPreferences,
  thirdPartyCount,
} from '../core/finding-store'
import type { MessageType, PopupState } from '../core/types'
import {
  areListenersAttached,
  startObservation,
  stopObservation,
} from './request-observer'

chrome.runtime.onInstalled.addListener(() => {
  void bootstrap()
})

chrome.runtime.onStartup.addListener(() => {
  void bootstrap()
})

// Service worker wake-up: rehydrate observation if prefs + permissions allow.
void bootstrap()

chrome.alarms.create('trace_keepalive', { periodInMinutes: 4 })
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'trace_keepalive') {
    void startObservation()
  }
})

chrome.permissions.onAdded.addListener(() => {
  void startObservation()
})

chrome.permissions.onRemoved.addListener(() => {
  stopObservation()
})

chrome.runtime.onMessage.addListener((message: MessageType, _sender, sendResponse) => {
  void handleMessage(message).then(sendResponse)
  return true
})

async function bootstrap(): Promise<void> {
  await startObservation()
}

async function handleMessage(message: MessageType): Promise<unknown> {
  switch (message.type) {
    case 'GET_POPUP_STATE':
      return getPopupState(message.sourceDomain)
    case 'CLEAR_FINDINGS':
      await clearFindings()
      return { ok: true }
    case 'SET_PREFERENCES': {
      const prefs = await setPreferences(message.preferences)
      if (prefs.monitoringEnabled) {
        await startObservation()
      } else {
        stopObservation()
      }
      return { preferences: prefs, listening: areListenersAttached() }
    }
    case 'REQUEST_HOST_PERMISSION': {
      const granted = await chrome.permissions.request({
        origins: ['http://*/*', 'https://*/*'],
      })
      if (granted) {
        await setPreferences({ monitoringEnabled: true })
        await startObservation()
      }
      return { granted, listening: areListenersAttached() }
    }
    case 'CHECK_HOST_PERMISSION': {
      const hasHostPermission = await chrome.permissions.contains({
        origins: ['http://*/*', 'https://*/*'],
      })
      return { hasHostPermission }
    }
    default:
      return { error: 'unknown_message' }
  }
}

async function getPopupState(sourceDomain?: string): Promise<PopupState> {
  const preferences = await getPreferences()
  const hasHostPermission = await chrome.permissions.contains({
    origins: ['http://*/*', 'https://*/*'],
  })

  let domain = sourceDomain ?? null
  if (!domain) {
    domain = await getActiveTabDomain()
  }

  const findings = domain ? await getFindingsForDomain(domain) : []

  return {
    preferences,
    hasHostPermission,
    sourceDomain: domain,
    findings,
    thirdPartyCount: thirdPartyCount(findings),
    confirmedCount: confirmedCount(findings),
  }
}

async function getActiveTabDomain(): Promise<string | null> {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
    const url = tabs[0]?.url
    if (!url) return null
    return new URL(url).hostname
  } catch {
    return null
  }
}
