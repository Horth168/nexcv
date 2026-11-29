// Telegram Mini App helpers (no-ops on the normal website).
// initDataUnsafe is used ONLY for cosmetic hints; identity is the raw initData verified by the backend.
export const tg = () => (window as any).Telegram?.WebApp
export const inTelegram = () => !!tg()?.initData
export const tgInitData = (): string => tg()?.initData || ''

export function initTelegram() {
  const w = tg()
  if (!w?.initData) return
  try {
    w.ready()
    w.expand()
    w.setHeaderColor?.('#101827')
    w.setBackgroundColor?.('#F8FAFC')
    w.disableVerticalSwipes?.()
    document.documentElement.classList.add('in-telegram')
    const apply = () => {
      const s = document.documentElement.style
      s.setProperty('--tg-safe-top', `${(w.safeAreaInset?.top || 0) + (w.contentSafeAreaInset?.top || 0)}px`)
      s.setProperty('--tg-safe-bottom', `${(w.safeAreaInset?.bottom || 0) + (w.contentSafeAreaInset?.bottom || 0)}px`)
    }
    apply()
    w.onEvent?.('safeAreaChanged', apply)
    w.onEvent?.('contentSafeAreaChanged', apply)
  } catch { /* old clients */ }
}

export function haptic(kind: 'light' | 'success' | 'error' = 'light') {
  try {
    const h = tg()?.HapticFeedback
    if (!h) return
    if (kind === 'light') h.impactOccurred('light')
    else h.notificationOccurred(kind)
  } catch { /* ignore */ }
}

export function backButton(onBack: (() => void) | null) {
  const b = tg()?.BackButton
  if (!b) return () => {}
  if (!onBack) { b.hide(); return () => {} }
  b.show()
  b.onClick(onBack)
  return () => { b.offClick(onBack); b.hide() }
}

export function openInvoice(link: string): Promise<'paid' | 'cancelled' | 'failed' | 'pending'> {
  return new Promise((resolve) => {
    const w = tg()
    if (!w?.openInvoice) { window.open(link, '_blank'); resolve('pending'); return }
    w.openInvoice(link, (status: string) => resolve(status as any))
  })
}

export function openLink(url: string) {
  const w = tg()
  if (w?.initData) { url.startsWith('https://t.me/') ? w.openTelegramLink(url) : w.openLink(url) }
  else window.open(url, '_blank', 'noopener')
}
