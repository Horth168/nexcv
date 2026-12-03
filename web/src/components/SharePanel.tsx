import { useEffect, useState } from 'react'
import { Copy, Link2, Lock } from 'lucide-react'
import { api, errKey } from '../lib/api'
import { fmtDate, useT } from '../i18n'
import { Badge, Button, Field, Input, Notice, PasswordInput, Select } from './ui'

type Share = { id: number; hint: string; status: string; has_password: boolean; expires_at: string | null; created_at: string; views: number; url?: string }

export function SharePanel({ cvId }: { cvId: string }) {
  const { t, lang } = useT()
  const [list, setList] = useState<Share[]>([])
  const [days, setDays] = useState('')
  const [password, setPassword] = useState('')
  const [fresh, setFresh] = useState<Share | null>(null)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState('')
  const load = () => api<Share[]>(`/api/cvs/${cvId}/shares`).then(setList).catch(() => {})
  useEffect(() => { load() }, [cvId]) // eslint-disable-line
  const create = async () => {
    setErr('')
    try {
      const s = await api<Share>(`/api/cvs/${cvId}/shares`, { body: { expires_in_days: days ? +days : null, password } })
      setFresh(s); setPassword(''); load()
    } catch (e) { setErr(t(errKey(e) as any)) }
  }
  const copy = async (url: string) => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* ignore */ } }
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t('share.expires')}><Select value={days} onChange={(e) => setDays(e.target.value)}>
        <option value="">{t('share.never')}</option>{[1, 7, 30, 90].map((n) => <option key={n} value={n}>{t('share.days', { n })}</option>)}</Select></Field>
      <Field label={t('share.password')}><PasswordInput showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></Field>
    </div>
    <Button onClick={create}><Link2 size={16} />{t('share.create')}</Button>
    {err && <Notice tone="red">{err}</Notice>}
    {fresh?.url && <Notice tone="green">
      <p className="mb-2 font-medium">{t('share.onlyOnce')}</p>
      <div className="flex gap-2"><Input readOnly value={fresh.url} onFocus={(e) => e.target.select()} /><Button size="sm" variant="secondary" onClick={() => copy(fresh.url!)}><Copy size={15} />{copied ? t('share.copied') : t('share.copy')}</Button></div>
    </Notice>}
    <ul className="divide-y divide-slate-100">
      {list.map((s) => <li key={s.id} className="flex items-center justify-between gap-2 py-2 text-sm">
        <div><span className="font-mono text-slate-700">/s/{s.hint}…</span> {s.has_password && <Lock size={13} className="inline text-slate-500" />}
          <div className="text-xs text-slate-500">{fmtDate(s.created_at, lang)} · {t('share.views', { n: s.views })}{s.expires_at && ` · ${fmtDate(s.expires_at, lang)}`}</div></div>
        <div className="flex items-center gap-2"><Badge tone={s.status === 'active' ? 'green' : 'slate'}>{t(`share.status.${s.status}` as any)}</Badge>
          {s.status === 'active' && <Button size="sm" variant="ghost" onClick={() => api(`/api/cvs/${cvId}/shares/${s.id}`, { method: 'DELETE' }).then(load)}>{t('share.revoke')}</Button>}</div>
      </li>)}
    </ul>
  </div>
}
