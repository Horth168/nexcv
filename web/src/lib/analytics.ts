// Privacy-conscious analytics: event names + non-personal properties only. Never CV text or personal data.
import { api } from './api'
import { inTelegram } from './telegram'

function anonId() {
  try {
    let id = localStorage.getItem('nexcv-anon')
    if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('nexcv-anon', id) }
    return id
  } catch { return '' }
}

export function track(name: string, props: Record<string, string | number | boolean> = {}) {
  api('/api/analytics/event', { body: { name, props, anon_id: anonId(), platform: inTelegram() ? 'tg' : 'web',
    language: document.documentElement.lang.slice(0, 2) } }).catch(() => {})
}
