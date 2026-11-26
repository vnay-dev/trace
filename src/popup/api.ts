import type { MessageType, PopupState, UserPreferences } from '../core/types'

async function send<T>(message: MessageType): Promise<T> {
  return chrome.runtime.sendMessage(message) as Promise<T>
}

export async function getActiveSourceDomain(): Promise<string | null> {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
    const url = tabs[0]?.url
    if (!url || url.startsWith('chrome://') || url.startsWith('chrome-extension://')) {
      return null
    }
    return new URL(url).hostname
  } catch {
    return null
  }
}

export async function fetchPopupState(
  sourceDomain: string | null,
): Promise<PopupState> {
  return send<PopupState>({
    type: 'GET_POPUP_STATE',
    sourceDomain: sourceDomain ?? undefined,
  })
}

export async function clearFindings(): Promise<void> {
  await send({ type: 'CLEAR_FINDINGS' })
}

export async function updatePreferences(
  preferences: Partial<UserPreferences>,
): Promise<void> {
  await send({ type: 'SET_PREFERENCES', preferences })
}

export async function requestHostPermission(): Promise<boolean> {
  const result = await send<{ granted: boolean }>({
    type: 'REQUEST_HOST_PERMISSION',
  })
  return result.granted
}
