// "My CVs" and "Cover letters" dashboards: create, open, search, sort, duplicate, rename, delete, history, download.
import { useEffect, useState } from 'react'
import { Copy, Download, FileText, History, Mail, MoreVertical, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Layout } from '../components/Layout'
import { useTemplates } from '../components/Templates'
import { Button, Input, Modal, Notice, PageTitle, Select, Spinner, useGo } from '../components/ui'
import { fmtDate, useT } from '../i18n'
import { api, downloadPdf, errKey } from '../lib/api'
import { useApp } from '../lib/app'
import { listLocal, LocalDoc } from '../lib/drafts'

type Meta = { id: string; title: string; template_id: string; language: string; version: number; updated_at: string; created_at: string }

export function DocList({ kind }: { kind: 'cv' | 'letter' }) {
  const { t, lang } = useT()
  const { me, ready, migrated } = useApp()
  const go = useGo()
  const tpls = useTemplates()
  const path = kind === 'cv' ? 'cvs' : 'letters'
  const [list, setList] = useState<Meta[] | null>(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('updated')
  const [menu, setMenu] = useState<string>('')
  const [rename, setRename] = useState<Meta | null>(null)
  const [del, setDel] = useState<Meta | null>(null)
  const [hist, setHist] = useState<{ cv: Meta; versions: any[] } | null>(null)
  const [drafts, setDrafts] = useState<LocalDoc[]>([])
  const [err, setErr] = useState('')
  const load = () => api<Meta[]>(`/api/${path}?q=${encodeURIComponent(q)}&sort=${sort}`).then(setList).catch((e) => setErr(t(errKey(e) as any)))
  useEffect(() => { if (ready && me) load(); if (ready && !me) listLocal('draft:').then((d) => setDrafts(d.filter((x) => x.kind === kind))) }, [ready, me?.id, q, sort, migrated]) // eslint-disable-line

  const editor = kind === 'cv' ? '/editor' : '/letter'
  const act = async (fn: () => Promise<any>) => { setMenu(''); try { await fn(); await load() } catch (e) { setErr(t(errKey(e) as any)) } }
  if (!ready) return <Layout><div className="flex justify-center p-16"><Spinner /></div></Layout>
  const Icon = kind === 'cv' ? FileText : Mail
  return <Layout><div className="mx-auto max-w-5xl px-4 py-8">
    <PageTitle title={t(kind === 'cv' ? 'dash.title' : 'cl.title')} action={<Button onClick={() => go(editor)}><Plus size={16} />{t(kind === 'cv' ? 'dash.new' : 'cl.new')}</Button>} />
    {!me && <>
      <Notice tone="blue">{t('ed.guestNotice')}</Notice>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{drafts.map((d) => <button key={d.key} onClick={() => go(`${editor}?draft=${d.clientId}`)} className="rounded-xl bg-white p-4 text-left shadow-card">
        <div className="font-semibold text-navy">{d.title || t('ed.untitled')}</div><div className="text-xs text-slate-500">{fmtDate(new Date(d.updatedAt).toISOString(), lang)}</div></button>)}</div>
    </>}
    {me && <>
      {migrated > 0 && <div className="mb-4"><Notice tone="green">✓ {t('save.saved')}</Notice></div>}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><Input className="pl-9" placeholder={t('dash.search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select className="!w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="updated">{t('dash.sortUpdated')}</option><option value="created">{t('dash.sortCreated')}</option><option value="title">{t('dash.sortTitle')}</option></Select>
      </div>
      {err && <div className="mb-4"><Notice tone="red">{err}</Notice></div>}
      {!list ? <div className="flex justify-center p-10"><Spinner /></div> : list.length === 0 ?
        <div className="rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center text-slate-500"><Icon className="mx-auto mb-3 text-slate-300" size={40} />{t(kind === 'cv' ? 'dash.empty' : 'cl.empty')}</div> :
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((d) => { const tpl = tpls.find((x) => x.id === d.template_id)
            return <div key={d.id} className="relative overflow-hidden rounded-xl bg-white shadow-card ring-1 ring-slate-200">
              <button className="block w-full text-left" onClick={() => go(`${editor}/${d.id}`)}>
                <div className="h-36 overflow-hidden bg-slate-100">{tpl && <img src={tpl.preview_url} alt="" className="w-full object-cover object-top" />}</div>
                <div className="p-3"><div className="truncate font-semibold text-navy">{d.title}</div>
                  <div className="text-xs text-slate-500">{tpl?.name} · {t('dash.updated', { date: fmtDate(d.updated_at, lang) })}</div></div>
              </button>
              <button className="absolute bottom-3 right-2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" onClick={() => setMenu(menu === d.id ? '' : d.id)} aria-label={t('nav.menu')}><MoreVertical size={18} /></button>
              {menu === d.id && <div className="absolute bottom-12 right-2 z-10 w-48 rounded-xl bg-white py-1 text-sm shadow-xl ring-1 ring-slate-200">
                <MenuItem icon={Pencil} label={t('dash.rename')} onClick={() => { setMenu(''); setRename(d) }} />
                <MenuItem icon={Copy} label={t('dash.duplicate')} onClick={() => act(() => api(`/api/${path}/${d.id}/duplicate`, { method: 'POST' }))} />
                <MenuItem icon={Download} label={t('ed.download')} onClick={() => act(() => downloadPdf(`/api/${path}/${d.id}/pdf`, undefined, d.title))} />
                {kind === 'cv' && <MenuItem icon={History} label={t('dash.versions')} onClick={async () => { setMenu(''); setHist({ cv: d, versions: await api(`/api/cvs/${d.id}/versions`) }) }} />}
                <MenuItem icon={Trash2} label={t('dash.delete')} danger onClick={() => { setMenu(''); setDel(d) }} />
              </div>}
            </div> })}
        </div>}
    </>}
    <Modal open={!!rename} onClose={() => setRename(null)} title={t('dash.rename')}>
      {rename && <form onSubmit={(e) => { e.preventDefault(); const title = (new FormData(e.currentTarget).get('title') as string) || rename.title
        act(() => api(`/api/${path}/${rename.id}`, { method: 'PUT', body: { base_version: rename.version, title } })); setRename(null) }}>
        <Input name="title" defaultValue={rename.title} autoFocus maxLength={120} /><Button className="mt-3 w-full">{t('common.save')}</Button></form>}
    </Modal>
    <Modal open={!!del} onClose={() => setDel(null)} title={t('dash.delete')}>
      <p className="text-sm text-slate-600">{del && t('dash.deleteConfirm', { title: del.title })}</p>
      <div className="mt-4 flex gap-2"><Button variant="danger" onClick={() => { const d = del!; setDel(null); act(() => api(`/api/${path}/${d.id}`, { method: 'DELETE' })) }}>{t('dash.delete')}</Button>
        <Button variant="secondary" onClick={() => setDel(null)}>{t('common.cancel')}</Button></div>
    </Modal>
    <Modal open={!!hist} onClose={() => setHist(null)} title={t('dash.versions')}>
      <ul className="divide-y divide-slate-100">{hist?.versions.map((v) => <li key={v.id} className="flex items-center justify-between py-2 text-sm">
        <span>v{v.version} · {fmtDate(v.created_at, lang)}</span>
        <Button size="sm" variant="secondary" onClick={() => { const h = hist; setHist(null); act(() => api(`/api/cvs/${h!.cv.id}/versions/${v.id}/restore`, { method: 'POST' })) }}>{t('dash.restore')}</Button></li>)}</ul>
    </Modal>
  </div></Layout>
}

function MenuItem({ icon: Icon, label, onClick, danger }: { icon: any; label: string; onClick: () => void; danger?: boolean }) {
  return <button onClick={onClick} className={`flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 ${danger ? 'text-red-700' : 'text-navy'}`}><Icon size={15} />{label}</button>
}

export const Dashboard = () => <DocList kind="cv" />
export const Letters = () => <DocList kind="letter" />
