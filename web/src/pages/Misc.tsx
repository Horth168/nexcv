import { FormEvent, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Crown, FileText, LayoutTemplate, Lock, Mail, Plus, Star } from 'lucide-react'
import { Layout, LogoutButton } from '../components/Layout'
import { Logo } from '../components/Logo'
import { QualityReport } from '../components/QualityReport'
import { TemplateGrid } from '../components/Templates'
import { useExamples } from '../components/ExamplePicker'
import { Badge, Button, Card, Field, Input, L, Notice, PageTitle, PasswordInput, Select, Spinner, useGo, Toggle } from '../components/ui'
import { fmtDate, fmtMoney, useT } from '../i18n'
import { api, ApiError, errKey } from '../lib/api'
import { useApp } from '../lib/app'
import { track } from '../lib/analytics'
import { emptyCv, newExperience } from '../lib/cv'
import { draftKey, listLocal, newClientId, putLocal } from '../lib/drafts'
import { inTelegram, openLink, tgInitData } from '../lib/telegram'

export function Gallery() {
  const { t } = useT()
  const go = useGo()
  return <Layout><div className="mx-auto max-w-6xl px-4 py-10">
    <PageTitle title={t('tpl.title')} sub={t('tpl.sub')} />
    <TemplateGrid onPick={(x) => { track('template_preview', { template: x.id }); go(`/editor?template=${x.id}`) }} />
    <p className="mt-6 text-sm text-slate-500">{t('tpl.premiumNote')}</p>
  </div></Layout>
}

/** Feature C: job-specific library. "Start a CV with this" creates a draft pre-filled ONLY with labelled sample text. */
export function Examples() {
  const { t, lang } = useT()
  const { me } = useApp()
  const go = useGo()
  const list = useExamples(lang)
  const start = async (ex: (typeof list)[number]) => {
    const data = { ...emptyCv(), sections: ex.sections as any, summary: { kind: 'summary' as const, text: ex.summary },
      skills: { technical: ex.skills.map((name) => ({ name, level: 3 })), soft: [], languages: [], showLevels: false },
      experience: [{ ...newExperience(), jobTitle: ex.title, responsibilities: ex.responsibilities.join('\n') }] }
    if (me) {
      const doc = await api<any>('/api/cvs', { body: { title: ex.title, template_id: ex.template, language: lang, data } })
      go(`/editor/${doc.id}`)
    } else {
      const clientId = newClientId()
      await putLocal({ key: draftKey(clientId), kind: 'cv', clientId, title: ex.title, template_id: ex.template, language: lang, data, updatedAt: 0 })
      go(`/editor?draft=${clientId}`)
    }
  }
  return <Layout><div className="mx-auto max-w-6xl px-4 py-10">
    <PageTitle title={t('ex.title')} sub={t('ex.sub')} />
    <Notice tone="gold">{t('ed.exampleNote')}</Notice>
    <div className="mt-6 grid gap-5 md:grid-cols-2">
      {list.map((ex) => <Card key={ex.category} className="p-5">
        <div className="flex items-start justify-between gap-2"><div><h2 className="text-lg font-bold text-navy">{t(`cat.${ex.category}` as any)}</h2>
          <p className="text-sm text-slate-500">{ex.title}</p></div><Badge tone="gold">{t('ed.sample')}</Badge></div>
        <p className="mt-3 text-sm text-slate-700">{ex.summary}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">{ex.skills.map((s) => <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{s}</span>)}</div>
        <ul className="mt-3 list-disc space-y-0.5 pl-5 text-sm text-slate-600">{ex.responsibilities.map((r) => <li key={r}>{r}</li>)}</ul>
        <div className="mt-3 text-xs text-slate-500">{t('ex.suggested')}: <b>{ex.template}</b> · {t('ex.sections')}: {ex.sections.map((s) => t(`sec.${s}` as any)).join(', ')}</div>
        <Button className="mt-4" size="sm" onClick={() => start(ex)}><Plus size={15} />{t('ex.startWith')}</Button>
      </Card>)}
    </div>
  </div></Layout>
}

export function Quality() {
  const { t, lang } = useT()
  const { me } = useApp()
  const go = useGo()
  const [items, setItems] = useState<{ key: string; title: string; data?: any; language: string; id?: string; draft?: string }[]>([])
  const [sel, setSel] = useState('')
  const [data, setData] = useState<any>(null)
  useEffect(() => {
    (async () => {
      const out: typeof items = []
      if (me) (await api<any[]>('/api/cvs').catch(() => [])).forEach((c) => out.push({ key: c.id, id: c.id, title: c.title, language: c.language }))
      ;(await listLocal('draft:')).filter((d) => d.kind === 'cv').forEach((d) => out.push({ key: d.key, draft: d.clientId, title: d.title || t('ed.untitled'), data: d.data, language: d.language }))
      setItems(out)
      if (out[0]) setSel(out[0].key)
    })()
  }, [me?.id]) // eslint-disable-line
  const cur = items.find((x) => x.key === sel)
  useEffect(() => { if (!cur) return; if (cur.data) setData(cur.data); else api<any>(`/api/cvs/${cur.id}`).then((c) => setData(c.data)) }, [sel]) // eslint-disable-line
  return <Layout><div className="mx-auto max-w-3xl px-4 py-10">
    <PageTitle title={t('ql.title')} sub={t('ql.sub')} />
    {items.length === 0 ? <Card className="p-8 text-center"><p className="text-slate-600">{t('dash.empty')}</p><Button className="mt-4" onClick={() => go('/editor')}>{t('home.cta')}</Button></Card> : <>
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <Field label={t('ql.pickCv')} className="flex-1"><Select value={sel} onChange={(e) => setSel(e.target.value)}>{items.map((x) => <option key={x.key} value={x.key}>{x.title}</option>)}</Select></Field>
        {cur && <Button variant="secondary" onClick={() => go(cur.id ? `/editor/${cur.id}` : `/editor?draft=${cur.draft}`)}>{t('ql.openEditor')}</Button>}
      </div>
      <Card className="p-6">{data ? <QualityReport data={data} language={cur?.language || lang} /> : <Spinner />}</Card>
    </>}
  </div></Layout>
}

export function Account() {
  const { t, lang } = useT()
  const { me, ready, refreshMe, config } = useApp()
  const go = useGo()
  const [name, setName] = useState('')
  const [pays, setPays] = useState<any[]>([])
  const [msg, setMsg] = useState<{ tone: 'green' | 'red'; text: string } | null>(null)
  const [pw, setPw] = useState({ current_password: '', new_password: '' })
  const [addEmail, setAddEmail] = useState({ email: '', password: '' })
  const [delText, setDelText] = useState('')
  const [delPw, setDelPw] = useState('')
  useEffect(() => { if (me) { setName(me.name); api('/api/me/payments').then(setPays).catch(() => {}) } }, [me?.id]) // eslint-disable-line
  if (!ready) return <Layout><div className="flex justify-center p-16"><Spinner /></div></Layout>
  if (!me) { go('/login?next=/account', { replace: true }); return null }
  const run = async (fn: () => Promise<any>, ok = t('acc.saved')) => {
    setMsg(null)
    try { await fn(); await refreshMe(); setMsg({ tone: 'green', text: ok }) } catch (e) { setMsg({ tone: 'red', text: t(errKey(e) as any) }) }
  }
  const exportData = async () => {
    const data = await api('/api/me/export')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    a.download = 'nexcv-my-data.json'
    a.click()
  }
  return <Layout><div className="mx-auto max-w-3xl space-y-5 px-4 py-10">
    <PageTitle title={t('acc.title')} />
    {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    <Card className="p-5">
      <div className="flex items-center justify-between"><h2 className="font-semibold text-navy">{t('acc.plan')}</h2>
        {me.premium ? <Badge tone="gold"><Crown size={12} className="mr-1" />{t('acc.premium')}</Badge> : <Badge>{t('acc.free')}</Badge>}</div>
      {me.premium ? <p className="mt-1 text-sm text-slate-600">{t('acc.since', { date: fmtDate(me.premium_since, lang) })}</p> :
        <Button className="mt-3" variant="gold" onClick={() => go('/upgrade')}><Star size={16} />{t('ed.upgrade')}</Button>}
    </Card>
    <Card className="space-y-3 p-5">
      <h2 className="font-semibold text-navy">{t('acc.profile')}</h2>
      <Field label={t('auth.name')}><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      {me.email ? <p className="text-sm text-slate-600">{t('auth.email')}: <b>{me.email}</b> {!me.email_verified && <span className="ml-2 text-amber-700">{t('acc.emailUnverified')} <button className="underline" onClick={() => run(() => api('/api/auth/resend-verification', { method: 'POST' }))}>{t('acc.resend')}</button></span>}</p> : null}
      <label className="flex items-center gap-2 text-sm"><Toggle checked={me.reminders_opt_in} onChange={(e) => run(() => api('/api/me', { method: 'PATCH', body: { reminders_opt_in: e.target.checked } }))} />{t('acc.reminders')}</label>
      <Button onClick={() => run(() => api('/api/me', { method: 'PATCH', body: { name } }))}>{t('acc.saveProfile')}</Button>
    </Card>
    {!me.email && <Card className="space-y-3 p-5"><h2 className="font-semibold text-navy">{t('acc.addEmail')}</h2><p className="text-sm text-slate-600">{t('acc.addEmailHint')}</p>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => api('/api/me/email', { body: addEmail })) }}>
        <Input type="email" required placeholder={t('auth.email')} value={addEmail.email} onChange={(e) => setAddEmail({ ...addEmail, email: e.target.value })} />
        <PasswordInput showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} required minLength={8} placeholder={t('auth.password')} value={addEmail.password} onChange={(e) => setAddEmail({ ...addEmail, password: e.target.value })} />
        <Button className="sm:col-span-2">{t('common.save')}</Button></form></Card>}
    <Card className="space-y-3 p-5">
      <h2 className="font-semibold text-navy">{t('acc.telegram')}</h2>
      {me.telegram ? <p className="text-sm text-success">{t('acc.telegramLinked', { username: me.telegram.username || me.telegram.first_name })}</p> : <>
        <p className="text-sm text-slate-600">{t('acc.telegramHint')}</p>
        {inTelegram() ? <Button onClick={() => run(() => api('/api/auth/link/telegram', { body: { init_data: tgInitData() } }))}>{t('acc.telegramLink')}</Button> :
          config?.telegram_mini_app_url && <Button variant="secondary" onClick={() => openLink(config.telegram_mini_app_url)}>{t('tg.openInTelegram')}</Button>}
      </>}
    </Card>
    <Card className="p-5"><h2 className="mb-3 font-semibold text-navy">{t('pay.history')}</h2>
      {pays.length === 0 ? <p className="text-sm text-slate-500">{t('pay.none')}</p> : <ul className="divide-y divide-slate-100 text-sm">{pays.map((p) => <li key={p.ref} className="flex justify-between py-2">
        <span><span className="font-mono text-xs text-slate-500">{p.ref}</span> · {p.provider === 'aba' ? 'ABA KHQR' : 'Telegram Stars'} · {fmtDate(p.created_at, lang)}</span>
        <span className="flex items-center gap-2"><b>{fmtMoney(p.amount_minor, p.currency)}</b><Badge tone={p.status === 'paid' ? 'green' : p.status === 'pending' ? 'blue' : 'slate'}>{t(`pay.status.${p.status}` as any)}</Badge></span></li>)}</ul>}
    </Card>
    <Card className="space-y-3 p-5">
      <h2 className="font-semibold text-navy">{t('acc.security')}</h2>
      {me.has_password && <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e: FormEvent) => { e.preventDefault(); run(async () => { const tk = await api('/api/auth/change-password', { body: pw }); (await import('../lib/api')).setTokens(tk) }) }}>
        <PasswordInput showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} required placeholder={t('f.currentPassword')} autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
        <PasswordInput showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} required minLength={8} placeholder={t('f.newPassword')} autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
        <Button variant="secondary" className="sm:col-span-2">{t('acc.changePassword')}</Button></form>}
      <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => api('/api/auth/logout-all', { method: 'POST' }).finally(() => { localStorage.removeItem('nexcv-auth'); location.href = '/' })}>{t('acc.logoutAll')}</Button><LogoutButton /></div>
    </Card>
    <Card className="space-y-3 p-5">
      <h2 className="font-semibold text-navy">{t('acc.data')}</h2>
      <Button variant="secondary" onClick={exportData}>{t('acc.export')}</Button>
      <div className="rounded-xl bg-red-50 p-4"><h3 className="font-semibold text-red-800">{t('acc.delete')}</h3><p className="mt-1 text-sm text-red-800">{t('acc.deleteText')}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2"><Input value={delText} onChange={(e) => setDelText(e.target.value)} placeholder="DELETE" />
          {me.has_password && <PasswordInput showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} value={delPw} onChange={(e) => setDelPw(e.target.value)} placeholder={t('f.password')} />}</div>
        <Button variant="danger" className="mt-3" disabled={delText !== 'DELETE'} onClick={() => run(async () => { await api('/api/me/delete', { body: { confirm: delText, password: delPw } }); localStorage.removeItem('nexcv-auth'); location.href = '/' })}>{t('acc.delete')}</Button></div>
    </Card>
  </div></Layout>
}

export function ShareView() {
  const { t } = useT()
  const { token } = useParams()
  const [state, setState] = useState<'loading' | 'password' | 'error' | 'ok'>('loading')
  const [html, setHtml] = useState('')
  const [pw, setPw] = useState('')
  const [wrong, setWrong] = useState(false)
  useEffect(() => {
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex, nofollow'; document.head.appendChild(m)
    return () => m.remove()
  }, [])
  const open = async (password = '') => {
    try { const r = await api<{ html: string }>(`/api/share/${token}`, { body: { password }, auth: false }); setHtml(r.html); setState('ok') }
    catch (e) { if (e instanceof ApiError && e.status === 401) { setWrong(!!password); setState('password') } else setState('error') }
  }
  useEffect(() => { open() }, [token]) // eslint-disable-line
  return <div className="min-h-screen bg-[#E5E9F0]">
    <div className="flex items-center justify-between bg-white px-4 py-3 shadow-sm"><a href="/"><Logo size={26} /></a><span className="text-sm text-slate-500">{t('share.viewerTitle')}</span></div>
    {state === 'loading' && <div className="flex justify-center p-16"><Spinner /></div>}
    {state === 'error' && <div className="mx-auto max-w-md p-10"><Notice tone="red">{t('share.unavailable')}</Notice></div>}
    {state === 'password' && <form className="mx-auto mt-16 max-w-sm rounded-2xl bg-white p-6 shadow-card" onSubmit={(e) => { e.preventDefault(); open(pw) }}>
      <Lock className="mx-auto text-brand" /><p className="mt-2 text-center font-medium text-navy">{t('share.enterPassword')}</p>
      <Input className="mt-4" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />{wrong && <p className="mt-2 text-sm text-red-600">{t('share.wrongPassword')}</p>}
      <Button className="mt-4 w-full">{t('share.open')}</Button></form>}
    {state === 'ok' && <iframe title={t('share.viewerTitle')} sandbox="" srcDoc={html} className="mx-auto block h-[calc(100vh-56px)] w-full max-w-[860px] border-0" />}
  </div>
}

/** Mini App home: quick actions in the Telegram shell. */
export function TgHome() {
  const { t } = useT()
  const { me, ready } = useApp()
  const go = useGo()
  const [cvs, setCvs] = useState<any[]>([])
  useEffect(() => { if (me) api('/api/cvs').then(setCvs).catch(() => {}) }, [me?.id])
  if (!ready) return <Layout><div className="flex flex-col items-center gap-3 p-16 text-slate-500"><Spinner />{t('tg.signingIn')}</div></Layout>
  return <Layout><div className="space-y-4 px-4 py-3">
    <div className="rounded-2xl bg-navy p-5 text-white"><p className="text-xs font-semibold text-gold">{t('brand.tagline')}</p>
      <h1 className="mt-1 text-xl font-bold">{t('tg.welcome')}{me?.name ? `, ${me.name.split(' ')[0]}` : ''}</h1>
      <Button className="mt-4 w-full" onClick={() => go('/editor')}><Plus size={16} />{t('home.cta')}</Button></div>
    <div className="grid grid-cols-2 gap-3">
      {([['/templates', LayoutTemplate, 'nav.templates'], ['/letters', Mail, 'nav.letters'], ['/quality', FileText, 'nav.quality'], ['/upgrade', Star, 'ed.upgrade']] as const).map(([to, Icon, k]) =>
        <button key={to} onClick={() => go(to)} className="rounded-xl bg-white p-4 text-left shadow-card"><Icon className="text-brand" size={20} /><div className="mt-2 text-sm font-semibold text-navy">{t(k)}</div></button>)}
    </div>
    {cvs.length > 0 && <div><h2 className="mb-2 font-semibold text-navy">{t('nav.myCvs')}</h2>
      <div className="space-y-2">{cvs.slice(0, 5).map((c) => <button key={c.id} onClick={() => go(`/editor/${c.id}`)} className="flex w-full items-center justify-between rounded-xl bg-white p-3 text-left shadow-card">
        <span className="font-medium text-navy">{c.title}</span><span className="text-xs text-slate-500">{c.template_id}</span></button>)}</div></div>}
    <div className="text-center text-xs text-slate-500"><L to="/terms">{t('footer.terms')}</L> · <L to="/privacy">{t('footer.privacy')}</L> · <L to="/contact">{t('tg.support')}</L></div>
  </div></Layout>
}

export function NotFound() {
  const { t } = useT()
  return <Layout><div className="mx-auto max-w-md p-16 text-center"><p className="text-6xl font-extrabold text-slate-200">404</p><p className="mt-2 text-slate-600">{t('common.notFound')}</p><L to="/" className="mt-4 inline-block font-semibold text-brand">{t('nav.home')}</L></div></Layout>
}
