import { FormEvent, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { Logo } from '../components/Logo'
import { Button, Card, Field, Input, L, Notice, useGo } from '../components/ui'
import { useT } from '../i18n'
import { api, errKey, Tokens } from '../lib/api'
import { useApp } from '../lib/app'

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return <Layout><div className="mx-auto max-w-md px-4 py-12">
    <div className="mb-6 flex justify-center"><Logo size={36} /></div>
    <Card className="p-6"><h1 className="mb-5 text-center text-xl font-bold text-navy">{title}</h1>{children}</Card>
  </div></Layout>
}

function useNext() {
  const [p] = useSearchParams()
  const n = p.get('next') || '/dashboard'
  return n.startsWith('/') && !n.startsWith('//') ? n : '/dashboard'   // never redirect off-site
}

/** Telegram Login Widget (website). The widget's signed payload is verified by the backend. */
function TelegramButton({ onTokens }: { onTokens: (t: Tokens) => void }) {
  const { config } = useApp()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!config?.telegram_bot_username || !box.current) return
    ;(window as any).onNexcvTelegramAuth = (user: any) => api<Tokens>('/api/auth/telegram/widget', { body: user, auth: false }).then(onTokens).catch(() => {})
    const s = document.createElement('script')
    s.src = 'https://telegram.org/js/telegram-widget.js?22'
    s.async = true
    s.setAttribute('data-telegram-login', config.telegram_bot_username)
    s.setAttribute('data-size', 'large')
    s.setAttribute('data-radius', '10')
    s.setAttribute('data-onauth', 'onNexcvTelegramAuth(user)')
    s.setAttribute('data-request-access', 'write')
    box.current.innerHTML = ''
    box.current.appendChild(s)
  }, [config?.telegram_bot_username]) // eslint-disable-line
  if (!config?.telegram_bot_username) return null
  return <div ref={box} className="flex justify-center" />
}

function GoogleButton({ onTokens }: { onTokens: (t: Tokens) => void }) {
  const { config } = useApp()
  const { lang } = useT()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const id = config?.google_client_id
    if (!id || !box.current) return
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => {
      const g = (window as any).google
      g.accounts.id.initialize({ client_id: id, callback: (r: any) => api<Tokens>('/api/auth/google', { body: { credential: r.credential, language: lang }, auth: false }).then(onTokens).catch(() => {}) })
      g.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', shape: 'pill', locale: lang })
    }
    document.body.appendChild(s)
  }, [config?.google_client_id]) // eslint-disable-line
  if (!config?.google_client_id) return null
  return <div ref={box} className="flex justify-center" />
}

function Social({ onTokens }: { onTokens: (t: Tokens) => void }) {
  const { t } = useT()
  const { config } = useApp()
  if (!config?.google_client_id && !config?.telegram_bot_username) return null
  return <><div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />{t('auth.or')}<span className="h-px flex-1 bg-slate-200" /></div>
    <div className="space-y-3"><GoogleButton onTokens={onTokens} /><TelegramButton onTokens={onTokens} /></div></>
}

export function Login() {
  const { t } = useT()
  const { login } = useApp()
  const go = useGo()
  const next = useNext()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const done = async (tk: Tokens) => { await login(tk); go(next, { replace: true }) }
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await done(await api<Tokens>('/api/auth/login', { body: { email, password }, auth: false })) }
    catch (ex) { setErr(t(errKey(ex) as any)) } finally { setBusy(false) }
  }
  return <Shell title={t('auth.loginTitle')}>
    <form onSubmit={submit} className="space-y-4">
      <Field label={t('auth.email')}><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label={t('auth.password')}><Input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      {err && <Notice tone="red">{err}</Notice>}
      <Button className="w-full" disabled={busy}>{t('auth.loginBtn')}</Button>
    </form>
    <div className="mt-3 text-center text-sm"><L to="/forgot-password" className="text-brand">{t('auth.forgot')}</L></div>
    <Social onTokens={done} />
    <p className="mt-5 text-center text-sm text-slate-600">{t('auth.noAccount')} <L to={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-brand">{t('nav.register')}</L></p>
  </Shell>
}

export function Register() {
  const { t, lang } = useT()
  const { login } = useApp()
  const go = useGo()
  const next = useNext()
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const done = async (tk: Tokens) => { await login(tk); go(next, { replace: true }) }
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await done(await api<Tokens>('/api/auth/register', { body: { ...f, language: lang }, auth: false })) }
    catch (ex) { setErr(t(errKey(ex) as any)) } finally { setBusy(false) }
  }
  return <Shell title={t('auth.registerTitle')}>
    <p className="-mt-2 mb-4 text-center text-sm text-slate-600">{t('auth.whyRegister')}</p>
    <form onSubmit={submit} className="space-y-4">
      <Field label={t('auth.name')}><Input autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label={t('auth.email')}><Input type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label={t('auth.password')} hint={t('auth.minPassword')}><Input type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      {err && <Notice tone="red">{err}</Notice>}
      <Button className="w-full" disabled={busy}>{t('auth.registerBtn')}</Button>
      <p className="text-center text-xs text-slate-500">{t('auth.guestMigrate')}</p>
    </form>
    <Social onTokens={done} />
    <p className="mt-5 text-center text-xs text-slate-500">{t('auth.terms')}</p>
    <p className="mt-3 text-center text-sm text-slate-600">{t('auth.haveAccount')} <L to={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-brand">{t('nav.login')}</L></p>
  </Shell>
}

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
