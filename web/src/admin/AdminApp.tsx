// Admin dashboard (translated through the same dictionaries). Access is enforced by the backend (role admin/support).
import { useEffect, useState } from 'react'
import { Activity, BarChart3, CreditCard, FileClock, LayoutTemplate, Settings, Shield, Users, Webhook } from 'lucide-react'
import { Layout } from '../components/Layout'
import { Badge, Button, Card, Field, Input, Notice, Spinner, TextArea, cx } from '../components/ui'
import { fmtDate, fmtMoney, useT } from '../i18n'
import { api, errKey } from '../lib/api'
import { useApp } from '../lib/app'

type Tab = 'overview' | 'users' | 'payments' | 'templates' | 'settings' | 'webhooks' | 'audit' | 'health'

export default function AdminApp() {
  const { t } = useT()
  const { me, ready } = useApp()
  const [tab, setTab] = useState<Tab>('overview')
  if (!ready) return <Layout><div className="flex justify-center p-16"><Spinner /></div></Layout>
  if (!me || !['admin', 'support'].includes(me.role)) return <Layout><div className="mx-auto max-w-md p-16"><Notice tone="red">{t('admin.forbidden')}</Notice></div></Layout>
  const tabs: [Tab, any, string][] = [['overview', BarChart3, t('admin.overview')], ['users', Users, t('admin.users')], ['payments', CreditCard, t('admin.payments')],
    ['templates', LayoutTemplate, t('admin.templates')], ['settings', Settings, t('admin.settings')], ['webhooks', Webhook, t('admin.webhooks')],
    ['audit', FileClock, t('admin.audit')], ['health', Activity, t('admin.health')]]
  return <Layout bare><div className="mx-auto max-w-7xl px-4 py-6">
    <h1 className="mb-4 flex items-center gap-2 text-2xl font-bold text-navy"><Shield className="text-gold" />{t('admin.title')}</h1>
    <div className="mb-5 flex gap-1 overflow-x-auto">{tabs.map(([k, Icon, label]) => <button key={k} onClick={() => setTab(k)}
      className={cx('flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium', tab === k ? 'bg-navy text-white' : 'bg-white text-slate-700 shadow-card')}><Icon size={16} />{label}</button>)}</div>
    {tab === 'overview' && <Overview />}{tab === 'users' && <UsersTab admin={me.role === 'admin'} />}{tab === 'payments' && <Payments admin={me.role === 'admin'} />}
    {tab === 'templates' && <Templates admin={me.role === 'admin'} />}{tab === 'settings' && <SettingsTab admin={me.role === 'admin'} />}
    {tab === 'webhooks' && <JsonList path="/api/admin/webhook-events" />}{tab === 'audit' && <JsonList path="/api/admin/audit-logs" />}{tab === 'health' && <Health />}
  </div></Layout>
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return <Card className="p-4"><div className="text-xs font-medium text-slate-500">{label}</div><div className="mt-1 text-2xl font-bold text-navy">{value}</div></Card>
}

function Overview() {
  const { t } = useT()
  const [days, setDays] = useState(30)
  const [o, setO] = useState<any>(null)
  useEffect(() => { api(`/api/admin/overview?days=${days}`).then(setO) }, [days])
  if (!o) return <Spinner />
  const rev = (p: string) => o.revenue.filter((r: any) => r.provider === p)
  return <div className="space-y-5">
    <div className="flex gap-2">{[7, 30, 90, 365].map((n) => <button key={n} onClick={() => setDays(n)} className={cx('rounded-full px-3 py-1 text-sm', days === n ? 'bg-brand text-white' : 'bg-white shadow-card')}>{t('admin.days', { n })}</button>)}</div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Stat label={t('admin.totalUsers')} value={o.users} /><Stat label={t('admin.newUsers')} value={o.new_users} />
      <Stat label={t('admin.premiumUsers')} value={o.premium_users} /><Stat label={t('admin.freeUsers')} value={o.free_users} />
      <Stat label={t('admin.cvs')} value={o.cvs} /><Stat label={t('admin.letters')} value={o.cover_letters} />
      <Stat label={`${t('admin.revenue')} · ABA`} value={rev('aba').map((r: any) => fmtMoney(r.amount_minor, r.currency)).join(' + ') || '$0.00'} />
      <Stat label={`${t('admin.revenue')} · Stars`} value={rev('stars').map((r: any) => fmtMoney(r.amount_minor, r.currency)).join(' + ') || '0 ⭐'} />
      <Stat label={t('admin.conversion')} value={`${o.conversion_rate}%`} /><Stat label={t('admin.guestConversion')} value={`${o.guest_conversions} (${o.editor_to_signup_rate}%)`} />
    </div>
    <div className="grid gap-4 md:grid-cols-3">
      <Card className="p-4"><h3 className="mb-2 font-semibold text-navy">{t('admin.popular')}</h3>{o.popular_templates.map((p: any) => <Bar key={p.template_id} label={p.template_id} n={p.count} max={o.popular_templates[0]?.count || 1} />)}</Card>
      <Card className="p-4"><h3 className="mb-2 font-semibold text-navy">{t('admin.languages')}</h3>{o.languages.map((p: any) => <Bar key={p.language} label={p.language} n={p.count} max={Math.max(...o.languages.map((x: any) => x.count), 1)} />)}</Card>
      <Card className="p-4"><h3 className="mb-2 font-semibold text-navy">{t('admin.events')}</h3>{Object.entries(o.events).map(([k, n]: any) => <Bar key={k} label={k} n={n} max={Math.max(...(Object.values(o.events) as number[]), 1)} />)}</Card>
    </div>
  </div>
}
const Bar = ({ label, n, max }: { label: string; n: number; max: number }) => <div className="mb-1.5 text-xs">
  <div className="flex justify-between"><span className="text-slate-700">{label}</span><span className="text-slate-500">{n}</span></div>
  <div className="h-1.5 rounded bg-slate-100"><div className="h-1.5 rounded bg-brand" style={{ width: `${(100 * n) / max}%` }} /></div></div>

function UsersTab({ admin }: { admin: boolean }) {
  const { t, lang } = useT()
  const [q, setQ] = useState('')
  const [list, setList] = useState<any[]>([])
  const [sel, setSel] = useState<any>(null)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const load = () => api(`/api/admin/users?q=${encodeURIComponent(q)}`).then(setList)
  useEffect(() => { load() }, [q]) // eslint-disable-line
  const open = (id: number) => api(`/api/admin/users/${id}`).then(setSel)
  const act = async (fn: () => Promise<any>) => { setErr(''); try { await fn(); await open(sel.internal_id); load(); setReason('') } catch (e) { setErr(t(errKey(e) as any)) } }
  return <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
    <Card className="p-4"><Input placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-3 divide-y divide-slate-100 text-sm">{list.map((u) => <li key={u.id}><button className="flex w-full justify-between py-2 text-left" onClick={() => open(u.id)}>
        <span>{u.email || u.name || u.public_id.slice(0, 8)} <span className="text-xs text-slate-500">{u.language}</span></span>
        <span className="flex gap-1">{u.premium && <Badge tone="gold">PRO</Badge>}{!u.active && <Badge tone="red">off</Badge>}{u.role !== 'user' && <Badge tone="blue">{u.role}</Badge>}</span></button></li>)}</ul></Card>
    {sel && <Card className="space-y-3 p-4 text-sm">
      <h3 className="font-semibold text-navy">{sel.email || sel.name}</h3>
      <p className="text-slate-600">ID {sel.internal_id} · {sel.providers.join(', ')} · {fmtDate(sel.created_at, lang)} · CV {sel.cv_count} · {t('nav.letters')} {sel.letter_count}{sel.telegram && ` · @${sel.telegram.username}`}</p>
      <p>{sel.premium ? <Badge tone="gold">{t('acc.premium')} · {sel.premium_source}</Badge> : <Badge>{t('acc.free')}</Badge>}</p>
      {sel.entitlement?.reason && <p className="text-xs text-slate-500">{sel.entitlement.reason}</p>}
      {err && <Notice tone="red">{err}</Notice>}
      {admin && <><Field label={t('admin.reason')}><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="gold" disabled={reason.length < 3} onClick={() => act(() => api(`/api/admin/users/${sel.internal_id}/premium`, { body: { action: 'grant', reason } }))}>{t('admin.grant')}</Button>
          <Button size="sm" variant="secondary" disabled={reason.length < 3} onClick={() => act(() => api(`/api/admin/users/${sel.internal_id}/premium`, { body: { action: 'revoke', reason } }))}>{t('admin.revoke')}</Button>
          <Button size="sm" variant={sel.active ? 'danger' : 'secondary'} disabled={reason.length < 3} onClick={() => act(() => api(`/api/admin/users/${sel.internal_id}/active`, { body: { active: !sel.active, reason } }))}>{sel.active ? t('admin.disable') : t('admin.enable')}</Button>
        </div></>}
      <h4 className="pt-2 font-semibold text-navy">{t('admin.payments')}</h4>
      <ul className="text-xs">{sel.payments.map((p: any) => <li key={p.ref}>{p.ref} · {p.provider} · {fmtMoney(p.amount_minor, p.currency)} · {p.status}</li>)}</ul>
    </Card>}
  </div>
}

function Payments({ admin }: { admin: boolean }) {
  const { t, lang } = useT()
  const [list, setList] = useState<any[]>([])
  const [status, setStatus] = useState('')
  const [msg, setMsg] = useState('')
  const load = () => api(`/api/admin/payments?status=${status}`).then(setList)
  useEffect(() => { load() }, [status]) // eslint-disable-line
  const act = async (fn: () => Promise<any>) => { setMsg(''); try { await fn(); load() } catch (e) { setMsg(t(errKey(e) as any)) } }
  return <Card className="overflow-x-auto p-4">
    <div className="mb-3 flex gap-2">{['', 'pending', 'paid', 'failed', 'expired', 'refunded'].map((s) => <button key={s} onClick={() => setStatus(s)} className={cx('rounded-full px-3 py-1 text-xs', status === s ? 'bg-navy text-white' : 'bg-slate-100')}>{s ? t(`pay.status.${s}` as any) : t('tpl.all')}</button>)}</div>
    {msg && <Notice tone="red">{msg}</Notice>}
    <table className="w-full text-left text-sm"><tbody>{list.map((p) => <tr key={p.ref} className="border-t border-slate-100">
      <td className="py-2 font-mono text-xs">{p.ref}</td><td>{p.provider}</td><td>{fmtMoney(p.amount_minor, p.currency)}</td><td><Badge tone={p.status === 'paid' ? 'green' : 'slate'}>{p.status}</Badge></td>
      <td className="text-xs text-slate-500">{fmtDate(p.created_at, lang)}</td><td className="text-xs text-slate-500">u{p.user_id}</td>
      <td className="space-x-1 text-right">{admin && p.provider === 'aba' && p.status !== 'paid' && <Button size="sm" variant="ghost" onClick={() => act(() => api(`/api/admin/payments/${p.ref}/verify`, { method: 'POST' }))}>{t('admin.verify')}</Button>}
        {admin && p.status === 'paid' && <Button size="sm" variant="ghost" onClick={() => { const r = prompt(t('admin.reason')); if (r && r.length >= 3) act(() => api(`/api/admin/payments/${p.ref}/refund`, { body: { reason: r } })) }}>{t('admin.refund')}</Button>}</td>
    </tr>)}</tbody></table>
  </Card>
}

function Templates({ admin }: { admin: boolean }) {
  const { t } = useT()
  const [list, setList] = useState<any[]>([])
  const load = () => api('/api/admin/templates').then(setList)
  useEffect(() => { load() }, [])
  const patch = (id: string, body: any) => api(`/api/admin/templates/${id}`, { method: 'PATCH', body }).then(load)
  const upload = (id: string, f?: File) => { if (!f) return; const fd = new FormData(); fd.append('file', f); api(`/api/admin/templates/${id}/preview`, { form: fd }).then(load) }
  return <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">{list.map((x) => <Card key={x.id} className="overflow-hidden">
    <img src={x.preview_url} alt="" className="h-40 w-full object-cover object-top" />
    <div className="space-y-1.5 p-2 text-xs"><div className="font-semibold text-navy">{x.name} <span className="text-slate-400">v{x.version}</span></div>
      <label className="flex items-center gap-1"><input type="checkbox" disabled={!admin} checked={x.is_premium} onChange={(e) => patch(x.id, { is_premium: e.target.checked })} />{t('tpl.premium')}</label>
      <label className="flex items-center gap-1"><input type="checkbox" disabled={!admin} checked={x.is_active} onChange={(e) => patch(x.id, { is_active: e.target.checked })} />{t('admin.active')}</label>
      {admin && <label className="block cursor-pointer text-brand">{t('admin.uploadPreview')}<input type="file" accept="image/*" className="hidden" onChange={(e) => upload(x.id, e.target.files?.[0])} /></label>}
    </div></Card>)}</div>
}

function SettingsTab({ admin }: { admin: boolean }) {
  const { t } = useT()
  const keys: [string, string][] = [['pricing', t('admin.pricing')], ['support', t('admin.support')], ['limits', t('admin.limits')], ['faq', t('admin.faq')],
    ['i18n_overrides', t('admin.translations')], ['examples', t('admin.examples')]]
  return <div className="grid gap-4 md:grid-cols-2">{keys.map(([k, label]) => <JsonSetting key={k} k={k} label={label} admin={admin} />)}</div>
}

function JsonSetting({ k, label, admin }: { k: string; label: string; admin: boolean }) {
  const { t } = useT()
  const [text, setText] = useState('')
  const [msg, setMsg] = useState<{ tone: 'green' | 'red'; text: string } | null>(null)
  useEffect(() => { api(`/api/admin/settings/${k}`).then((v) => setText(JSON.stringify(v, null, 2))) }, [k])
  const save = async () => {
    setMsg(null)
    try { const v = JSON.parse(text); setText(JSON.stringify(await api(`/api/admin/settings/${k}`, { method: 'PUT', body: v }), null, 2)); setMsg({ tone: 'green', text: t('acc.saved') }) }
    catch (e) { setMsg({ tone: 'red', text: e instanceof SyntaxError ? 'JSON' : t(errKey(e) as any) }) }
  }
  return <Card className="p-4"><h3 className="mb-2 font-semibold text-navy">{label}</h3>
    {k === 'pricing' && <p className="mb-2 text-xs text-slate-500">{t('admin.priceUsd')} · {t('admin.priceStars')}</p>}
    <TextArea rows={8} className="font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} readOnly={!admin} />
    {msg && <div className="mt-2"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
    {admin && <Button size="sm" className="mt-2" onClick={save}>{t('common.save')}</Button>}</Card>
}

function JsonList({ path }: { path: string }) {
  const { lang } = useT()
  const [list, setList] = useState<any[]>([])
  useEffect(() => { api(path).then(setList) }, [path])
  return <Card className="divide-y divide-slate-100 p-2 text-xs">{list.map((x) => <details key={x.id} className="px-2 py-1.5"><summary className="cursor-pointer">
    <span className="text-slate-500">{fmtDate(x.created_at, lang)}</span> · <b>{x.action || x.provider}</b> · {x.target || x.key} {x.outcome && <Badge>{x.outcome}</Badge>}</summary>
    <pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2">{JSON.stringify(x.detail || x.payload, null, 2)}</pre></details>)}</Card>
}

function Health() {
  const [h, setH] = useState<any>(null)
  useEffect(() => { api('/api/admin/health').then(setH) }, [])
  if (!h) return <Spinner />
  return <Card className="p-4"><ul className="space-y-1 text-sm">{Object.entries(h).map(([k, v]) => <li key={k} className="flex justify-between border-b border-slate-100 py-1">
    <span className="text-slate-600">{k}</span><span className="font-medium">{typeof v === 'boolean' ? (v ? <Badge tone="green">OK</Badge> : <Badge tone="red">—</Badge>) : String(v)}</span></li>)}</ul></Card>
}
