// Light / dark / system theme. The choice is remembered; "system" follows the device (or Telegram's theme
// inside the Mini App). index.html applies the class before the first paint, so there is no flash.
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react'

export type ThemeChoice = 'light' | 'dark' | 'system'
const KEY = 'nexcv-theme'
type Ctx = { choice: ThemeChoice; dark: boolean; setChoice: (c: ThemeChoice) => void; cycle: () => void }
const ThemeCtx = createContext<Ctx>(null as never)
export const useTheme = () => useContext(ThemeCtx)

function systemDark() {
  const tg = (window as any).Telegram?.WebApp
  if (tg?.initData && tg.colorScheme) return tg.colorScheme === 'dark'
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(() => {
    try { return (localStorage.getItem(KEY) as ThemeChoice) || 'system' } catch { return 'system' }
  })
  const [sys, setSys] = useState(systemDark)
  const dark = choice === 'dark' || (choice === 'system' && sys)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    const on = () => setSys(systemDark())
    mq?.addEventListener?.('change', on)
    ;(window as any).Telegram?.WebApp?.onEvent?.('themeChanged', on)
    return () => mq?.removeEventListener?.('change', on)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.add('theme-switching')            // smooth colour cross-fade, not on first paint
    root.classList.toggle('dark', dark)
    root.style.colorScheme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0B1120' : '#101827')
    const id = window.setTimeout(() => root.classList.remove('theme-switching'), 350)
    return () => window.clearTimeout(id)
  }, [dark])

  const setChoice = useCallback((c: ThemeChoice) => {
    setChoiceState(c)
    try { localStorage.setItem(KEY, c) } catch { /* ignore */ }
  }, [])
  const cycle = useCallback(() => setChoice(choice === 'light' ? 'dark' : choice === 'dark' ? 'system' : 'light'), [choice, setChoice])
  return <ThemeCtx.Provider value={{ choice, dark, setChoice, cycle }}>{children}</ThemeCtx.Provider>
}
