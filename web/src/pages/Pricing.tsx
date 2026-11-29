import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Check, CheckCircle2, Crown, Loader2, ShieldCheck, Star } from 'lucide-react'
import { Layout } from '../components/Layout'
import { RegisterPrompt } from '../components/Prompts'
import { Button, Card, Notice, PageTitle, Spinner, useGo } from '../components/ui'
import { fmtMoney, useT } from '../i18n'
import { api, ApiError, errKey } from '../lib/api'
import { useApp } from '../lib/app'
import { track } from '../lib/analytics'
import { haptic, inTelegram, openInvoice } from '../lib/telegram'

export function PricingCards() {
  const { t } = useT()
  const { config, me } = useApp()
  const go = useGo()
  const [prompt, setPrompt] = useState(false)
  const usd = config ? fmtMoney(config.pricing.usd_cents, 'USD') : '$3.00'
  const stars = config?.pricing.stars ?? 250
  const tg = inTelegram()
  const buy = () => me ? go('/upgrade') : setPrompt(true)
  return <div className="grid gap-5 md:grid-cols-2">
    <Card className="p-6">
      <h3 className="text-lg font-bold text-navy">{t('price.free')}</h3>
      <div className="mt-2 text-4xl font-extrabold text-navy">{t('price.freePrice')}</div>
      <ul className="mt-5 space-y-2 text-sm text-slate-700">
        {(['price.f.freeTemplates', 'price.f.unlimitedEdit', 'price.f.freePdf', 'price.f.premiumTry', 'price.f.wmPdf'] as const).map((k) =>
          <li key={k} className="flex gap-2"><Check size={17} className="shrink-0 text-success" />{t(k)}</li>)}
      </ul>
      <Button variant="secondary" className="mt-6 w-full" onClick={() => go('/editor')}>{t('home.cta')}</Button>
    </Card>
    <Card className="relative p-6 ring-2 ring-gold/60">
      <span className="absolute -top-3 right-5 inline-flex items-center gap-1 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-gold"><Crown size={13} />{t('price.once')}</span>
      <h3 className="text-lg font-bold text-navy">{t('price.premium')}</h3>
      <div className="mt-2 text-4xl font-extrabold text-navy">{tg ? `${stars} ⭐` : usd}</div>
      <ul className="mt-5 space-y-2 text-sm text-slate-700">
        {(['price.f.allPremium', 'price.f.cleanPdf', 'price.f.lifetime', 'price.f.sync'] as const).map((k) =>
          <li key={k} className="flex gap-2"><Check size={17} className="shrink-0 text-gold" />{t(k)}</li>)}
      </ul>
      {me?.premium ? <Notice tone="green">{t('price.youArePremium')}</Notice> :
        <Button variant="gold" className="mt-6 w-full" onClick={buy}>{tg ? <><Star size={16} />{t('price.buyStars')}</> : t('price.buyAba')}</Button>}
      <p className="mt-3 text-xs text-slate-500">{tg ? t('price.starsNote') : t('pay.secure')}</p>
    </Card>
    <RegisterPrompt reason={prompt ? 'premium' : null} onClose={() => setPrompt(false)} />
  </div>
}

export default function Pricing() {
  const { t } = useT()
  useEffect(() => track('upgrade_view'), [])
  return <Layout><div className="mx-auto max-w-4xl px-4 py-10"><PageTitle title={t('price.title')} sub={t('price.sub')} /><PricingCards /></div></Layout>
}

type Pay = { ref: string; status: string; amount_minor: number; currency: string; qr_string: string; deeplink: string; expires_at: string; premium: boolean }

/** Website: ABA KHQR. Telegram: Telegram Stars (digital goods inside Telegram must use Stars). */
export function Upgrade() {
  const { t } = useT()
  const { me, ready, refreshMe, config } = useApp()
  const go = useGo()
  const [pay, setPay] = useState<Pay | null>(null)
  const [err, setErr] = useState('')
  const [starsState, setStarsState] = useState('')
  const poll = useRef<number>()

  const start = async () => {
    setErr(''); setPay(null)
    try { setPay(await api<Pay>('/api/payments/aba', { method: 'POST' })) }
    catch (e) {
      if (e instanceof ApiError && e.code === 'aba_not_configured') {
        if (import.meta.env.DEV) { try { setPay(await api<Pay>('/api/payments/dev-order', { method: 'POST' })); return } catch { /* fallthrough */ } }
        setErr(t('pay.notConfigured'))
      } else setErr(t(errKey(e) as any))
    }
  }
  const startStars = async () => {
    setErr('')
    try {
      const r = await api<{ invoice_link: string }>('/api/payments/stars/link', { method: 'POST' })
      const status = await openInvoice(r.invoice_link)
      if (status === 'paid') { haptic('success'); setStarsState('paid'); setTimeout(refreshMe, 1500) }
      else setStarsState(status === 'cancelled' ? 'cancelled' : '')
    } catch (e) { setErr(t(errKey(e) as any)) }
  }
  useEffect(() => { if (ready && me && !me.premium && !inTelegram()) start() }, [ready, me?.id]) // eslint-disable-line
  useEffect(() => {
    window.clearInterval(poll.current)
    if (pay?.status !== 'pending') return
    poll.current = window.setInterval(async () => {
      try {
        const p = await api<Pay>(`/api/payments/${pay.ref}`)
        setPay(p)
        if (p.status === 'paid') { haptic('success'); refreshMe() }
      } catch { /* keep polling */ }
    }, 4000)
    return () => window.clearInterval(poll.current)
  }, [pay?.ref, pay?.status, refreshMe])

  if (!ready) return <Layout><div className="flex justify-center p-16"><Spinner /></div></Layout>
  if (!me) { go('/register?next=/upgrade', { replace: true }); return null }
  return <Layout><div className="mx-auto max-w-md px-4 py-10">
    {me.premium || pay?.status === 'paid' || starsState === 'paid' ? <Card className="p-8 text-center">
      <CheckCircle2 size={48} className="mx-auto text-success" /><h1 className="mt-3 text-xl font-bold text-navy">{t('pay.success')}</h1>
      <Button className="mt-6" onClick={() => go('/dashboard')}>{t('nav.myCvs')}</Button></Card>
    : inTelegram() ? <Card className="p-6 text-center">
      <Star size={40} className="mx-auto text-gold" fill="#C7A66A" /><h1 className="mt-3 text-xl font-bold text-navy">{t('pay.starsTitle')}</h1>
      <div className="my-4 text-3xl font-extrabold">{config?.pricing.stars ?? 250} ⭐</div>
      <Button variant="gold" className="w-full" onClick={startStars}>{t('price.buyStars')}</Button>
      {starsState === 'cancelled' && <p className="mt-3 text-sm text-slate-500">{t('pay.starsCancelled')}</p>}
      {err && <div className="mt-3"><Notice tone="red">{err}</Notice></div>}
    </Card>
    : <Card className="p-6">
      <h1 className="text-xl font-bold text-navy">{t('pay.title')}</h1>
      <p className="text-sm text-slate-600">{t('pay.scan')}</p>
      {err && <div className="mt-4"><Notice tone="red">{err}</Notice></div>}
      {!pay && !err && <div className="flex justify-center p-10"><Spinner /></div>}
      {pay && <div className="mt-5 text-center">
        <div className="mx-auto w-fit rounded-2xl border-4 border-[#E1232E] bg-white p-3">
          <div className="mb-2 rounded bg-[#E1232E] py-1 text-sm font-bold tracking-widest text-white">KHQR</div>
          {pay.status === 'pending' ? <QRCodeSVG value={pay.qr_string} size={220} level="M" /> : <div className="flex h-[220px] w-[220px] items-center justify-center text-slate-400">—</div>}
        </div>
        <div className="mt-3 text-sm text-slate-600">{t('pay.amount')}: <b className="text-navy">{fmtMoney(pay.amount_minor, pay.currency)}</b></div>
        {pay.status === 'pending' && <>
          {pay.deeplink && <a href={pay.deeplink} className="mt-3 inline-block"><Button variant="secondary">{t('pay.openAba')}</Button></a>}
          <p className="mt-3 flex items-center justify-center gap-2 text-sm text-slate-500"><Loader2 size={15} className="animate-spin" />{t('pay.waiting')}</p>
          <p className="text-xs text-slate-400">{t('pay.expires', { time: new Date(pay.expires_at).toLocaleTimeString() })}</p>
          {import.meta.env.DEV && pay.qr_string.startsWith('DEV-') && <Button size="sm" variant="ghost" className="mt-2" onClick={() => api<Pay>(`/api/payments/${pay.ref}/dev-simulate-paid`, { method: 'POST' }).then((p) => { setPay(p); refreshMe() })}>{t('pay.devSimulate')}</Button>}
        </>}
        {(pay.status === 'failed' || pay.status === 'expired') && <div className="mt-3"><Notice tone="red">{t(pay.status === 'failed' ? 'pay.failed' : 'pay.expired')}</Notice><Button className="mt-3" onClick={start}>{t('pay.retry')}</Button></div>}
      </div>}
      <p className="mt-5 flex items-start gap-2 text-xs text-slate-500"><ShieldCheck size={15} className="shrink-0 text-success" />{t('pay.secure')}</p>
    </Card>}
  </div></Layout>
}
