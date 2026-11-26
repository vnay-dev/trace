import { defineManifest } from '@crxjs/vite-plugin'

export default defineManifest({
  manifest_version: 3,
  name: 'Trace',
  version: '1.0.0',
  description: 'See what you share. Know who receives it.',
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'Trace',
    default_icon: {
      '16': 'icons/icon16.png',
      '48': 'icons/icon48.png',
      '128': 'icons/icon128.png',
    },
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  icons: {
    '16': 'icons/icon16.png',
    '48': 'icons/icon48.png',
    '128': 'icons/icon128.png',
  },
  permissions: [
    'webRequest',
    'storage',
    'notifications',
    'alarms',
    'activeTab',
    'tabs',
  ],
  optional_host_permissions: ['http://*/*', 'https://*/*'],
})
