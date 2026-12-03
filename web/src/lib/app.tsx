import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react'
import { useT } from '../i18n'
import { api, isLoggedIn, onAuthChange, setTokens, Tokens } from './api'
import { migrateGuestDrafts } from './drafts'
import { inTelegram, tgInitData } from './telegram'

export type Me = { id: string; email: string | null; email_verified: boolean; name: string; language: string; role: string;
  has_password: boolean; premium: boolean; premium_since: string | null; premium_source: string | null; providers: string[];
  telegram: { username: string; first_name: string } | null; reminders_opt_in: boolean }
export type Config = { brand: string; pricing: { usd_cents: number; stars: number }; support: { email: string; telegram: string };
  faq: { items: any[] }; i18n_overrides: any; google_client_id: string; telegram_bot_username: string; telegram_bot_id: string;
  telegram_mini_app_url: string; aba_enabled: boolean; stars_enabled: boolean }

type Ctx = { me: Me | null; ready: boolean; config: Config | null; refreshMe: () => Promise<Me | null>;
  login: (t: Tokens) => Promise<void>; logout: () => Promise<void>; migrated: number }
const AppCtx = createContext<Ctx>(null as never)
export const useApp = () => useContext(AppCtx)

export function AppProvider({ children }: { children: ReactNode }) {
  const { setLang, setOverrides, lang } = useT()
  const [me, setMe] = useState<Me | null>(null)
  const [ready, setReady] = useState(false)
  const [config, setConfig] = useState<Config | null>(null)
  const [migrated, setMigrated] = useState(0)

  const refreshMe = useCallback(async () => {
    if (!isLoggedIn()) { setMe(null); return null }
    try { const m = await api<Me>('/api/me'); setMe(m); return m } catch { setMe(null); return null }
  }, [])

  const login = useCallback(async (t: Tokens) => {
    setTokens(t)
    const n = await migrateGuestDrafts()
    setMigrated(n)
    await refreshMe()
  }, [refreshMe])

  const logout = useCallback(async () => {
    try {
      const raw = JSON.parse(localStorage.getItem('nexcv-auth') || 'null')
      if (raw) await api('/api/auth/logout', { body: { refresh_token: raw.refresh_token }, auth: false })
    } catch { /* ignore */ }
    setTokens(null)
    setMe(null)
  }, [])

  useEffect(() => {
    api<Config>('/api/config', { auth: false }).then((c) => { setConfig(c); setOverrides(c.i18n_overrides || {}) }).catch(() => {})
    ;(async () => {
      if (inTelegram()) {   // Mini App: the signed initData is the identity (verified by the backend)
        try { await login(await api<Tokens>('/api/auth/telegram/miniapp', { body: { init_data: tgInitData() }, auth: false })) }
        catch { /* shown as guest */ }
      } else {
        await refreshMe()
      }
      setReady(true)
    })()
    return onAuthChange(() => { if (!isLoggedIn()) setMe(null) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // remember the chosen language on the account (and its Telegram bot)
  useEffect(() => {
    if (me && me.language !== lang) api('/api/me', { method: 'PATCH', body: { language: lang } }).then(setMe).catch(() => {})
  }, [lang, me?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (me && !localStorage.getItem('nexcv-lang')) setLang(me.language as any) }, [me?.id]) // eslint-disable-line

  return <AppCtx.Provider value={{ me, ready, config, refreshMe, login, logout, migrated }}>{children}</AppCtx.Provider>
}
