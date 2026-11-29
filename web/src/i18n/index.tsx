// Centralised translations. Components call t('key'); no UI strings are hard-coded in components.
// Admins can override any string from the dashboard (system setting "i18n_overrides").
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import en, { Key } from './en'
import km from './km'
import zh from './zh'

export type Lang = 'en' | 'km' | 'zh'
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'km', label: 'ខ្មែរ' },
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
]
const DICTS: Record<Lang, Record<Key, string>> = { en, km, zh }
const STORE = 'nexcv-lang'

export function detectLang(): Lang {
  const tgLang = (window as any).Telegram?.WebApp?.initDataUnsafe?.user?.language_code || '' // display hint only
  const nav = (tgLang || navigator.language || 'en').toLowerCase()
  if (nav.startsWith('km')) return 'km'
  if (nav.startsWith('zh')) return 'zh'
  return 'en'
}

function initial(): Lang {
  try {
    const saved = localStorage.getItem(STORE) as Lang | null
    if (saved && saved in DICTS) return saved
  } catch { /* private mode */ }
  return detectLang()
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: Key, vars?: Record<string, string | number>) => string;
  setOverrides: (o: Partial<Record<Lang, Record<string, string>>>) => void; chosen: boolean }
const I18n = createContext<Ctx>(null as never)
export const useT = () => useContext(I18n)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial)
  const [chosen, setChosen] = useState(() => { try { return !!localStorage.getItem(STORE) } catch { return false } })
  const [overrides, setOverrides] = useState<Partial<Record<Lang, Record<string, string>>>>({})
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang
    document.documentElement.dataset.lang = lang
  }, [lang])
  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    setChosen(true)
    try { localStorage.setItem(STORE, l) } catch { /* ignore */ }
  }, [])
  const t = useCallback((k: Key, vars?: Record<string, string | number>) => {
    let s = overrides[lang]?.[k] || DICTS[lang][k] || en[k] || k
    if (vars) for (const [name, v] of Object.entries(vars)) s = s.split(`{${name}}`).join(String(v))
    return s
  }, [lang, overrides])
  const value = useMemo(() => ({ lang, setLang, t, setOverrides, chosen }), [lang, setLang, t, chosen])
  return <I18n.Provider value={value}>{children}</I18n.Provider>
}

export function fmtDate(iso: string | null | undefined, lang: Lang) {
  if (!iso) return ''
  const locale = lang === 'km' ? 'km-KH' : lang === 'zh' ? 'zh-CN' : 'en-GB'
  try { return new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }) } catch { return iso }
}

export function fmtMoney(minor: number, currency: string) {
  if (currency === 'XTR') return `${minor} ⭐`
  if (currency === 'KHR') return `៛${minor.toLocaleString()}`
  return `$${(minor / 100).toFixed(2)}`
}
export type { Key }
