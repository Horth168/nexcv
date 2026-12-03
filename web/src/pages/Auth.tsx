import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Loader2, Lock, Mail } from 'lucide-react'
import { Layout } from '../components/Layout'
import { Logo } from '../components/Logo'
import { Button, Card, Field, Input, L, Notice, cx, useGo } from '../components/ui'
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
  const base = 'press group relative flex min-h-[54px] w-full items-center justify-center gap-3 rounded-[14px] px-12 py-2.5 text-[15px] font-semibold transition-[box-shadow,transform,background-color]'
  return <div className="space-y-3">
    <button onClick={google} disabled={!!busy} className={cx(base, 'border border-slate-200 bg-white text-navy shadow-[0_1px_0_rgba(16,24,39,.04)] hover:border-slate-300 hover:shadow-card')}>
      <span className="absolute left-4 flex">{busy === 'google' ? <Loader2 size={20} className="animate-spin" /> : <GoogleG />}</span>
      <span className="flex flex-col items-center leading-tight">{t('auth.google')}{!googleReady && <span className="mt-0.5 text-[10.5px] font-medium text-slate-400">{t('auth.comingSoon')}</span>}</span>
    </button>
    <button onClick={telegram} disabled={!!busy} className={cx(base, 'bg-[#229ED9] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.2),0_10px_24px_-12px_rgba(34,158,217,.9)] hover:bg-[#1E8FC4]')}>
      <span className="absolute left-4 flex">{busy === 'telegram' ? <Loader2 size={20} className="animate-spin" /> : <TelegramIcon />}</span>
      <span className="flex flex-col items-center leading-tight">{t('auth.telegram')}{!tgReady && <span className="mt-0.5 text-[10.5px] font-medium text-white/75">{t('auth.comingSoon')}</span>}</span>
    </button>
    <AnimatePresence>{msg && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Notice tone="gold">{msg}</Notice></motion.div>}</AnimatePresence>
    <p className="flex items-center justify-center gap-1.5 pt-1 text-xs text-slate-500"><Lock size={12} />{t('auth.secure')}</p>
  </div>
}

function EmailForm({ mode, onTokens }: { mode: 'login' | 'register'; onTokens: (t: Tokens) => Promise<void> }) {
  const { t, lang } = useT()
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      await onTokens(await api<Tokens>(mode === 'login' ? '/api/auth/login' : '/api/auth/register',
        { body: mode === 'login' ? { email: f.email, password: f.password } : { ...f, language: lang }, auth: false }))
    } catch (ex) { setErr(t(errKey(ex) as any)) } finally { setBusy(false) }
  }
  return <form onSubmit={submit} className="space-y-3 pt-2">
    {mode === 'register' && <Field label={t('auth.name')}><Input autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>}
    <Field label={t('auth.email')}><Input type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
    <Field label={t('auth.password')} hint={mode === 'register' ? t('auth.minPassword') : undefined}>
      <Input type="password" required minLength={mode === 'register' ? 8 : undefined} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
    {err && <Notice tone="red">{err}</Notice>}
    <Button className="w-full" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{t(mode === 'login' ? 'auth.loginBtn' : 'auth.registerBtn')}</Button>
    {mode === 'login' && <div className="text-center text-sm"><L to="/forgot-password" className="text-brand">{t('auth.forgot')}</L></div>}
  </form>
}

function AuthScreen({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useT()
  const { login } = useApp()
  const { dark } = useTheme()
  const go = useGo()
  const next = useNext()
  const [email, setEmail] = useState(false)
  const done = async (tk: Tokens) => { await login(tk); go(next, { replace: true }) }
  useEffect(() => { window.scrollTo(0, 0) }, [])
  return <Layout>
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-[1fr_1.05fr] md:py-16 [&>*]:min-w-0">
      <div className="ink relative hidden overflow-hidden rounded-[28px] p-10 text-white md:flex md:flex-col">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-brand/40 blur-3xl" />
        <Logo size={30} dark />
        <h2 className="mt-auto font-display text-3xl leading-tight">{t('auth.welcomeSide')}</h2>
        <ul className="mt-6 space-y-3 text-sm text-white/80">{(['auth.perk1', 'auth.perk2', 'auth.perk3'] as const).map((k, i) =>
          <motion.li key={k} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.1 }} className="flex gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold text-navy"><Check size={13} /></span>{t(k)}</motion.li>)}</ul>
      </div>
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-card sm:p-10">
        <div className="mb-6 md:hidden"><Logo size={30} dark={dark} /></div>
        <h1 className="font-display text-3xl text-navy">{t(mode === 'login' ? 'auth.loginTitle' : 'auth.registerTitle')}</h1>
        <p className="mb-7 mt-2 text-slate-500">{mode === 'register' ? t('auth.whyRegister') : t('auth.oneTap')}</p>
        <SocialButtons onTokens={done} />
        <button onClick={() => setEmail(!email)} className="mx-auto mt-6 flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-navy">
          <Mail size={15} />{t(email ? 'auth.hideEmail' : 'auth.useEmail')}
          <motion.span animate={{ rotate: email ? 180 : 0 }} className="flex"><ChevronDown size={15} /></motion.span></button>
        <AnimatePresence initial={false}>{email && <motion.div key="email" className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}><EmailForm mode={mode} onTokens={done} /></motion.div>}</AnimatePresence>
        <p className="mt-6 text-center text-xs text-slate-400">{mode === 'register' ? t('auth.guestMigrate') + ' ' : ''}{t('auth.terms')}</p>
        <p className="mt-3 text-center text-sm text-slate-600">{t(mode === 'login' ? 'auth.noAccount' : 'auth.haveAccount')}{' '}
          <L to={`/${mode === 'login' ? 'register' : 'login'}?next=${encodeURIComponent(next)}`} className="font-semibold text-brand">{t(mode === 'login' ? 'nav.register' : 'nav.login')}</L></p>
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
        <Field label={t('f.newPassword')} hint={t('auth.minPassword')}><Input type="password" minLength={8} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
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
