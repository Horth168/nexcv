import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { previewSrc, useTemplates } from '../components/Templates'
import { AlertCircle, Check, Loader2, Lock } from 'lucide-react'
import { Layout } from '../components/Layout'
import { Logo } from '../components/Logo'
import { Button, Card, Field, Input, L, Notice, PasswordInput, cx, useGo } from '../components/ui'
import { useT } from '../i18n'
import { api, errKey, Tokens } from '../lib/api'
import { useApp } from '../lib/app'
import { useTheme } from '../lib/theme'

function Shell({ title, children }: { title: string; children: ReactNode }) {
  const { dark } = useTheme()
  return <Layout><div className="mx-auto max-w-md px-4 py-12">
    <div className="mb-6 flex justify-center"><Logo size={36} dark={dark} /></div>
    <Card className="p-6"><h1 className="mb-5 text-center font-display text-2xl text-navy">{title}</h1>{children}</Card>
  </div></Layout>
}

function useNext() {
  const [p] = useSearchParams()
  const n = p.get('next') || '/dashboard'
  return n.startsWith('/') && !n.startsWith('//') ? n : '/dashboard'   // never redirect off-site
}

function loadScript(src: string): Promise<void> {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) { res(); return }
    const s = document.createElement('script')
    s.src = src; s.async = true; s.onload = () => res(); s.onerror = () => rej(new Error('script'))
    document.body.appendChild(s)
  })
}

const GoogleG = () => <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
const TelegramIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M21.9 4.6 18.6 20c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.2-8.3c.4-.4-.1-.6-.6-.2L6.1 13.6l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6L20.5 3c.9-.3 1.7.2 1.4 1.6z" /></svg>

/** Google + Telegram sign-in with NexCV's own buttons. Both providers are verified by the backend. */
function SocialButtons({ onTokens }: { onTokens: (t: Tokens) => Promise<void> }) {
  const { t, lang } = useT()
  const { config } = useApp()
  const [busy, setBusy] = useState<'' | 'google' | 'telegram'>('')
  const [msg, setMsg] = useState('')
  const googleReady = !!config?.google_client_id
  const tgReady = !!config?.telegram_bot_id
  const google = async () => {
    setMsg('')
    if (!googleReady) { setMsg(t('auth.notReady')); return }
    setBusy('google')
    try {
      await loadScript('https://accounts.google.com/gsi/client')
      const g = (window as any).google
      g.accounts.oauth2.initTokenClient({
        client_id: config!.google_client_id, scope: 'openid email profile',
        callback: async (r: any) => {
          try { if (r?.access_token) await onTokens(await api<Tokens>('/api/auth/google', { body: { access_token: r.access_token, language: lang }, auth: false })) }
          catch (e) { setMsg(t(errKey(e) as any)) } finally { setBusy('') }
        },
        error_callback: () => setBusy(''),
      }).requestAccessToken()
    } catch { setBusy(''); setMsg(t('common.error')) }
  }
  const telegram = async () => {
    setMsg('')
    if (!tgReady) { setMsg(t('auth.notReady')); return }
    setBusy('telegram')
    try {
      await loadScript('https://telegram.org/js/telegram-widget.js?22')
      ;(window as any).Telegram.Login.auth({ bot_id: config!.telegram_bot_id, request_access: 'write', lang }, async (user: any) => {
        try { if (user) await onTokens(await api<Tokens>('/api/auth/telegram/widget', { body: user, auth: false })) }
        catch (e) { setMsg(t(errKey(e) as any)) } finally { setBusy('') }
      })
    } catch { setBusy(''); setMsg(t('common.error')) }
  }
  const base = 'press group relative flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] pl-10 pr-3 py-2 text-sm text-[15px] font-semibold transition-[box-shadow,transform,background-color]'
  return <div className="space-y-3">
    <div className="grid grid-cols-2 gap-3">
    <button onClick={google} disabled={!!busy} className={cx(base, 'border border-slate-200 bg-white text-navy shadow-[0_1px_0_rgba(16,24,39,.04)] hover:border-slate-300 hover:shadow-card')}>
      <span className="absolute left-3.5 flex">{busy === 'google' ? <Loader2 size={20} className="animate-spin" /> : <GoogleG />}</span>
      <span className="flex flex-col items-center leading-tight">{'Google'}{!googleReady && <span className="mt-0.5 text-[10.5px] font-medium text-slate-400">{t('auth.comingSoon')}</span>}</span>
    </button>
    <button onClick={telegram} disabled={!!busy} className={cx(base, 'bg-[#229ED9] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.2),0_10px_24px_-12px_rgba(34,158,217,.9)] hover:bg-[#1E8FC4]')}>
      <span className="absolute left-3.5 flex">{busy === 'telegram' ? <Loader2 size={20} className="animate-spin" /> : <TelegramIcon />}</span>
      <span className="flex flex-col items-center leading-tight">{'Telegram'}{!tgReady && <span className="mt-0.5 text-[10.5px] font-medium text-white/75">{t('auth.comingSoon')}</span>}</span>
    </button>
    </div>
    <AnimatePresence>{msg && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Notice tone="gold">{msg}</Notice></motion.div>}</AnimatePresence>
    <p className="flex items-center justify-center gap-1.5 pt-1 text-xs text-slate-500"><Lock size={12} />{t('auth.secure')}</p>
  </div>
}

/** Password strength 0-4 (length, mixed case, digits, symbols). Guidance only; the server requires 8+ characters. */
function strength(pw: string) {
  if (!pw) return 0
  let s = pw.length >= 8 ? 1 : 0
  if (pw.length >= 12) s++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++
  return Math.max(1, Math.min(4, s))
}

function EmailForm({ mode, onTokens }: { mode: 'login' | 'register'; onTokens: (t: Tokens) => Promise<void> }) {
  const { t, lang } = useT()
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const reg = mode === 'register'
  const st = strength(f.password)
  const mismatch = reg && f.confirm.length > 0 && f.confirm !== f.password
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr('')
    if (reg && f.password !== f.confirm) { setErr(t('auth.mismatch')); return }
    setBusy(true)
    try {
      await onTokens(await api<Tokens>(reg ? '/api/auth/register' : '/api/auth/login',
        { body: reg ? { name: f.name, email: f.email, password: f.password, language: lang } : { email: f.email, password: f.password }, auth: false }))
    } catch (ex) { setErr(t(errKey(ex) as any)) } finally { setBusy(false) }
  }
  const pw = { showLabel: t('auth.showPassword'), hideLabel: t('auth.hidePassword') }
  return <form onSubmit={submit} className="space-y-4" noValidate={false}>
    {reg && <Field label={t('auth.name')}><Input autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>}
    <Field label={t('auth.email')}><Input type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-600">{t('auth.password')}</span>
        {!reg && <L to="/forgot-password" className="text-xs font-semibold text-brand">{t('auth.forgot')}</L>}
      </div>
      <PasswordInput {...pw} required minLength={reg ? 8 : undefined} autoComplete={reg ? 'new-password' : 'current-password'} value={f.password}
        onChange={(e) => setF({ ...f, password: e.target.value })} aria-label={t('auth.password')} />
      {reg && <div className="mt-2">
        <div className="flex gap-1">{[1, 2, 3, 4].map((n) => <div key={n} className="h-1 flex-1 overflow-hidden rounded-full bg-slate-200">
          <motion.div className={cx('h-full rounded-full', st <= 1 ? 'bg-red-500' : st === 2 ? 'bg-amber-500' : st === 3 ? 'bg-brand' : 'bg-success')}
            initial={false} animate={{ width: st >= n ? '100%' : '0%' }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }} /></div>)}</div>
        <div className="mt-1 flex justify-between text-[11px] text-slate-500"><span>{t('auth.minPassword')}</span>{st > 0 && <span className="font-semibold">{t(`auth.s${st}` as any)}</span>}</div>
      </div>}
    </div>
    {reg && <div>
      <span className="mb-1 block text-xs font-semibold text-slate-600">{t('auth.confirmPassword')}</span>
      <PasswordInput {...pw} required autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })}
        aria-label={t('auth.confirmPassword')} aria-invalid={mismatch} className={mismatch ? '!border-red-400 focus:!ring-red-200' : ''} />
      <AnimatePresence>{f.confirm.length > 0 && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
        className={cx('mt-1 flex items-center gap-1 text-xs font-medium', mismatch ? 'text-red-600' : 'text-success')}>
        {mismatch ? <AlertCircle size={13} /> : <Check size={13} />}{t(mismatch ? 'auth.mismatch' : 'auth.match')}</motion.p>}</AnimatePresence>
    </div>}
    <AnimatePresence>{err && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}><Notice tone="red">{err}</Notice></motion.div>}</AnimatePresence>
    <Button className="w-full !py-3" disabled={busy || mismatch}>{busy && <Loader2 size={16} className="animate-spin" />}{t(reg ? 'auth.registerBtn' : 'auth.loginBtn')}</Button>
  </form>
}


/** Holographic showcase for the sign-in panel: floating CVs in 3D with an iridescent sheen, scan light,
 *  orbit ring and status chips. Tilts toward the pointer (transform-only, respects reduced motion). */
function AuthShowcase() {
  const { t } = useT()
  const tpls = useTemplates()
  const cards = ['lumen', 'meridian', 'apex'].map((id) => tpls.find((x) => x.id === id)).filter(Boolean) as typeof tpls
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-1, 1], [10, -10]), { stiffness: 110, damping: 16 })
  const ry = useSpring(useTransform(mx, [-1, 1], [-14, 14]), { stiffness: 110, damping: 16 })
  const place = [{ x: -78, y: 22, r: -10, z: -70, d: 0.25 }, { x: 0, y: -8, r: 0, z: 0, d: 0.1 }, { x: 78, y: 26, r: 10, z: -70, d: 0.4 }]
  return <div className="relative my-6 flex min-h-[330px] flex-1 items-center justify-center [perspective:1100px]"
    onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set(((e.clientX - r.left) / r.width) * 2 - 1); my.set(((e.clientY - r.top) / r.height) * 2 - 1) }}
    onPointerLeave={() => { mx.set(0); my.set(0) }}>
    {/* orbit ring + glow */}
    <div className="pointer-events-none absolute h-[280px] w-[280px] rounded-full bg-brand/25 blur-[70px]" />
    <div className="orbit pointer-events-none absolute h-[320px] w-[320px] rounded-full border border-white/15">
      <span className="absolute -top-1.5 left-1/2 h-3 w-3 rounded-full bg-gold shadow-[0_0_14px_#C7A66A]" />
      <span className="absolute -bottom-1 left-1/4 h-2 w-2 rounded-full bg-[#7FD6FF] shadow-[0_0_12px_#7FD6FF]" />
    </div>
    <motion.div className="relative h-[240px] w-[180px]" style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}>
      {cards.map((c, i) => <motion.div key={c.id} className="absolute inset-0"
        initial={{ opacity: 0, y: 60, rotateZ: place[i].r }} animate={{ opacity: 1, x: place[i].x, y: place[i].y, rotateZ: place[i].r }}
        transition={{ duration: 1, delay: place[i].d, ease: [0.16, 1, 0.3, 1] }} style={{ translateZ: place[i].z, zIndex: i === 1 ? 3 : 1 }}>
        <div className="float relative h-full w-full overflow-hidden rounded-xl shadow-[0_30px_60px_-20px_rgba(0,0,0,.7)] ring-1 ring-white/20" style={{ animationDelay: `${i * -2.2}s` }}>
          <img src={previewSrc(c)} alt="" className="h-full w-full object-cover object-top" />
          <div className="holo-sheen pointer-events-none absolute inset-0" style={{ animationDelay: `${i * -1.5}s` }} />
          {i === 1 && <div className="holo-sweep pointer-events-none absolute inset-x-0 top-0 h-1/3" />}
          <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-white/30" />
        </div>
      </motion.div>)}
      {/* floating chips */}
      <motion.div className="float absolute -left-[92px] -top-6 flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-xs text-white backdrop-blur-md"
        style={{ translateZ: 90, zIndex: 10, animationDelay: '-1s' }} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.1, duration: 0.7 }}>
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-success/90 font-bold">92</span>{t('ql.score')}</motion.div>
      <motion.div className="float absolute -right-[92px] -top-7 flex whitespace-nowrap items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md"
        style={{ translateZ: 140, zIndex: 10, animationDelay: '-3s' }} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.3, duration: 0.7 }}>
        <Check size={13} className="text-success" />Telegram</motion.div>
      <motion.div className="float absolute -bottom-12 left-1/2 flex -translate-x-1/2 gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md"
        style={{ translateZ: 70, zIndex: 10, animationDelay: '-5s' }} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5, duration: 0.7 }}>
        {['ខ្មែរ', 'EN', '中文'].map((l) => <span key={l} className="rounded-full bg-white/15 px-2 py-0.5">{l}</span>)}</motion.div>
    </motion.div>
  </div>
}

function AuthScreen({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useT()
  const { login } = useApp()
  const { dark } = useTheme()
  const go = useGo()
  const next = useNext()
  const done = async (tk: Tokens) => { await login(tk); go(next, { replace: true }) }
  useEffect(() => { window.scrollTo(0, 0) }, [])
  const q = `?next=${encodeURIComponent(next)}`
  return <Layout>
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:grid-cols-[1.05fr_1fr] md:py-14 [&>*]:min-w-0">
      <div className="ink relative hidden min-h-[640px] overflow-hidden rounded-[28px] p-10 text-white md:flex md:flex-col">
        <div className="aurora pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand/40 blur-3xl" />
        <div className="aurora pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-[#7B5CFF]/25 blur-3xl" style={{ animationDelay: '-6s' }} />
        <div className="paper-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative"><Logo size={30} dark /></div>
        <AuthShowcase />
        <h2 className="relative font-display text-3xl leading-tight">{t('auth.welcomeSide')}</h2>
        <ul className="relative mt-5 space-y-3 text-sm text-white/80">{(['auth.perk1', 'auth.perk2', 'auth.perk3'] as const).map((k, i) =>
          <motion.li key={k} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.1 }} className="flex gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold text-[#101827]"><Check size={13} /></span>{t(k)}</motion.li>)}</ul>
      </div>
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-card sm:p-9">
        <div className="mb-5 md:hidden"><Logo size={28} dark={dark} /></div>
        {/* Sign in / Create account tabs */}
        <div role="tablist" className="mb-6 grid grid-cols-2 rounded-2xl border border-slate-200 bg-slate-100 p-1">
          {(['login', 'register'] as const).map((m) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => mode !== m && go(`/${m}${q}`, { replace: true })}
            className={cx('press relative rounded-xl py-2.5 text-sm font-semibold transition-colors', mode === m ? 'text-navy' : 'text-slate-500 hover:text-navy')}>
            {mode === m && <motion.span layoutId="auth-tab" className="absolute inset-0 rounded-xl bg-white shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span className="relative">{t(m === 'login' ? 'nav.login' : 'nav.register')}</span></button>)}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={mode} initial={{ opacity: 0, x: mode === 'register' ? 16 : -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: mode === 'register' ? -16 : 16 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}>
            <h1 className="font-display text-2xl text-navy sm:text-3xl">{t(mode === 'login' ? 'auth.loginTitle' : 'auth.registerTitle')}</h1>
            <p className="mb-6 mt-1.5 text-sm text-slate-500">{mode === 'register' ? t('auth.whyRegister') : t('auth.oneTap')}</p>
            <EmailForm mode={mode} onTokens={done} />
          </motion.div>
        </AnimatePresence>
        <div className="my-6 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />{t('auth.orContinue')}<span className="h-px flex-1 bg-slate-200" /></div>
        <SocialButtons onTokens={done} />
        <p className="mt-5 text-center text-xs text-slate-400">{mode === 'register' ? t('auth.guestMigrate') + ' ' : ''}{t('auth.terms')}</p>
      </motion.div>
    </div>
  </Layout>
}

export const Login = () => <AuthScreen mode="login" />
export const Register = () => <AuthScreen mode="register" />

export function ForgotPassword() {
  const { t } = useT()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  return <Shell title={t('auth.resetTitle')}>
    {sent ? <Notice tone="green">{t('auth.resetSent')}</Notice> :
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); api('/api/auth/forgot-password', { body: { email }, auth: false }).finally(() => setSent(true)) }}>
        <Field label={t('auth.email')}><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Button className="w-full">{t('auth.resetSend')}</Button>
      </form>}
  </Shell>
}

export function ResetPassword() {
  const { t } = useT()
  const [p] = useSearchParams()
  const [password, setPassword] = useState('')
  const [state, setState] = useState<'' | 'ok' | 'err'>('')
  return <Shell title={t('auth.newPasswordTitle')}>
    {state === 'ok' ? <><Notice tone="green">{t('auth.passwordChanged')}</Notice><L to="/login" className="mt-4 block text-center font-semibold text-brand">{t('nav.login')}</L></> :
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); api('/api/auth/reset-password', { body: { token: p.get('token'), password }, auth: false }).then(() => setState('ok')).catch(() => setState('err')) }}>
        <Field label={t('f.newPassword')} hint={t('auth.minPassword')}><PasswordInput showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} minLength={8} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {state === 'err' && <Notice tone="red">{t('auth.verifyFail')}</Notice>}
        <Button className="w-full">{t('common.save')}</Button>
      </form>}
  </Shell>
}

export function VerifyEmail() {
  const { t } = useT()
  const [p] = useSearchParams()
  const [state, setState] = useState<'' | 'ok' | 'err'>('')
  const { refreshMe } = useApp()
  useEffect(() => { api('/api/auth/verify-email', { body: { token: p.get('token') }, auth: false }).then(() => { setState('ok'); refreshMe() }).catch(() => setState('err')) }, []) // eslint-disable-line
  return <Shell title={t('auth.email')}>{state && <Notice tone={state === 'ok' ? 'green' : 'red'}>{t(state === 'ok' ? 'auth.verifyOk' : 'auth.verifyFail')}</Notice>}</Shell>
}
