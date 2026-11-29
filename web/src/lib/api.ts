// API client: bearer access token + rotating refresh token (stored in localStorage), one refresh at a time.
export const API = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const KEY = 'nexcv-auth'

export type Tokens = { access_token: string; refresh_token: string }
export class ApiError extends Error {
  constructor(public status: number, public code: string, public body: any) { super(code) }
}

let tokens: Tokens | null = (() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null } })()
const listeners = new Set<() => void>()
export const onAuthChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
export const isLoggedIn = () => !!tokens
export function setTokens(t: Tokens | null) {
  tokens = t
  try { t ? localStorage.setItem(KEY, JSON.stringify({ access_token: t.access_token, refresh_token: t.refresh_token })) : localStorage.removeItem(KEY) } catch { /* ignore */ }
  listeners.forEach((fn) => fn())
}

let refreshing: Promise<boolean> | null = null
async function refresh(): Promise<boolean> {
  if (!tokens) return false
  refreshing ||= (async () => {
    try {
      const r = await fetch(`${API}/api/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: tokens!.refresh_token }) })
      if (!r.ok) { setTokens(null); return false }
      setTokens(await r.json())
      return true
    } catch { return false } finally { setTimeout(() => { refreshing = null }, 0) }
  })()
  return refreshing
}

type Opts = { method?: string; body?: unknown; raw?: boolean; form?: FormData; auth?: boolean }
export async function api<T = any>(path: string, opts: Opts = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (tokens && opts.auth !== false) headers.Authorization = `Bearer ${tokens.access_token}`
  let r: Response
  try {
    r = await fetch(`${API}${path}`, { method: opts.method || (opts.body !== undefined || opts.form ? 'POST' : 'GET'), headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined) })
  } catch {
    throw new ApiError(0, 'network', null)
  }
  if (r.status === 401 && tokens && !retried && !path.startsWith('/api/auth/')) {
    if (await refresh()) return api<T>(path, opts, true)
  }
  if (!r.ok) {
    let body: any = null
    try { body = await r.json() } catch { /* not json */ }
    const d = body?.detail
    throw new ApiError(r.status, typeof d === 'string' ? d : d?.code || 'error', body)
  }
  if (opts.raw) return r as unknown as T
  const ct = r.headers.get('content-type') || ''
  return (ct.includes('application/json') ? r.json() : r.text()) as Promise<T>
}

export async function downloadPdf(path: string, body: unknown | undefined, filename: string) {
  const r = await api<Response>(path, { raw: true, ...(body !== undefined ? { body } : {}) })
  const blob = await r.blob()
  const watermarked = r.headers.get('X-Watermarked') === '1'
  const tg = (window as any).Telegram?.WebApp
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 15000)
  if (tg?.initData && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    // Some Telegram mobile webviews block blob downloads: offer the file in a new view as a fallback.
    try { window.open(url, '_blank') } catch { /* ignore */ }
  }
  return { watermarked }
}

export function errKey(e: unknown): string {
  if (e instanceof ApiError) return e.status === 0 ? 'err.network' : `err.${e.code}`
  return 'common.error'
}
