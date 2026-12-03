import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Circle, CloudOff, Crown, Download, Eye, FileCheck2, LayoutTemplate, Lightbulb, Loader2, Pencil,
  Redo2, Share2, Sparkles, Undo2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Layout } from '../components/Layout'
import { Preview } from '../components/Preview'
import { QualityReport } from '../components/QualityReport'
import { RegisterPrompt, RegisterReason } from '../components/Prompts'
import { SharePanel } from '../components/SharePanel'
import { TemplateGrid, useTemplates } from '../components/Templates'
import { EducationForm, ExperienceForm, HobbiesForm, ItemsForm, LanguagesForm, PersonalForm, ReferencesForm, Section, SectionManager, SkillsForm,
  SummaryForm } from '../components/EditorSections'
import { Button, Input, Modal, Notice, Select, Spinner, cx, useGo } from '../components/ui'
import { LANGS, fmtDate, useT } from '../i18n'
import { downloadPdf, errKey } from '../lib/api'
import { useApp } from '../lib/app'
import { track } from '../lib/analytics'
import { ALL_SECTIONS, CvData, completion, emptyCv, hydrate } from '../lib/cv'
import { SaveStatus } from '../lib/sync'
import { useDocument } from '../lib/useDocument'
import { ExamplePicker } from '../components/ExamplePicker'

export function SaveBadge({ status }: { status: SaveStatus }) {
  const { t } = useT()
  const map: Record<SaveStatus, [string, any, string]> = {
    idle: ['', null, ''], saving: [t('save.saving'), Loader2, 'text-slate-500'], saved: [t('save.saved'), CheckCircle2, 'text-success'],
    offline: [t('save.offline'), CloudOff, 'text-amber-600'], failed: [t('save.failed'), AlertTriangle, 'text-red-600'],
    local: [t('save.local'), CheckCircle2, 'text-slate-500'], conflict: [t('save.conflictTitle'), AlertTriangle, 'text-red-600'],
  }
  const [label, Icon, cls] = map[status]
  if (!label) return null
  return <span className="relative inline-flex min-w-[1.5rem] items-center" role="status" aria-live="polite">
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={status} className={cx('inline-flex items-center gap-1 text-xs font-medium', cls)}
        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
        <Icon size={14} className={status === 'saving' ? 'animate-spin' : ''} /><span className="hidden sm:inline">{label}</span></motion.span>
    </AnimatePresence></span>
}

export default function Editor() {
  const { t, lang } = useT()
  const { me } = useApp()
  const go = useGo()
  const templates = useTemplates()
  const D = useDocument('cv', emptyCv, hydrate, { language: lang, template_id: 'clarity' })
  const { doc, update, updData, save } = D
  const [open, setOpen] = useState<string>('personal')
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit')
  const [modal, setModal] = useState<'' | 'template' | 'quality' | 'share' | 'examples'>('')
  const [prompt, setPrompt] = useState<RegisterReason | null>(null)
  const [pages, setPages] = useState(1)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const tpl = templates.find((x) => x.id === doc?.template_id)
  const premiumLocked = !!tpl?.is_premium && !me?.premium
  const comp = useMemo(() => doc ? completion(doc.data as CvData) : null, [doc])

  useEffect(() => { track('editor_open', { template: doc?.template_id || '' }) }, [!!doc]) // eslint-disable-line
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); D.undo() }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); D.redo() }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (D.target.id) save.saveNow(); else setPrompt('save') }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [D, save])

  if (D.error) return <Layout><div className="mx-auto max-w-lg p-10 text-center text-slate-600">{t(D.error as any)}</div></Layout>
  if (!doc) return <Layout bare><div className="flex justify-center p-16"><Spinner /></div></Layout>
  const d = doc.data as CvData

  const download = async () => {
    setBusy(true); setMsg('')
    try {
      const name = d.personal.fullName || doc.title || 'NexCV'
      if (D.target.id) await downloadPdf(`/api/cvs/${D.target.id}/pdf`, undefined, name)
      else await downloadPdf('/api/render/pdf', { kind: 'cv', template_id: doc.template_id, language: doc.language, data: d, title: name }, name)
    } catch (e) { setMsg(t(errKey(e) as any)) } finally { setBusy(false) }
  }
  const sectionForm = (k: string) => {
    switch (k) {
      case 'summary': return <SummaryForm d={d} upd={updData} />
      case 'experience': return <ExperienceForm d={d} upd={updData} />
      case 'education': return <EducationForm d={d} upd={updData} />
      case 'skills': return <SkillsForm d={d} upd={updData} />
      case 'languages': return <LanguagesForm d={d} upd={updData} />
      case 'references': return <ReferencesForm d={d} upd={updData} />
      case 'hobbies': return <HobbiesForm d={d} upd={updData} />
      default: return <ItemsForm d={d} upd={updData} k={k as any} />
    }
  }

  return <Layout bare>
    <div className="mx-auto max-w-[1500px] px-3 py-3 sm:px-4">
      {/* toolbar */}
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-white p-2 shadow-card">
        <Input aria-label={t('ed.title')} className="!w-44 sm:!w-56" value={doc.title} placeholder={t('ed.untitled')} onChange={(e) => update((x) => ({ ...x, title: e.target.value }))} />
        <Select aria-label={t('ed.cvLanguage')} className="!w-auto" value={doc.language} onChange={(e) => update((x) => ({ ...x, language: e.target.value }))}>
          {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </Select>
        <Button variant="secondary" size="sm" onClick={() => setModal('template')}><LayoutTemplate size={16} /><span className="hidden sm:inline">{tpl?.name || t('ed.template')}</span>{tpl?.is_premium && <Crown size={14} className="text-gold" />}</Button>
        <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30" onClick={D.undo} aria-label={t('ed.undo')} title={t('ed.undo')}><Undo2 size={18} /></button>
        <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30" onClick={D.redo} aria-label={t('ed.redo')} title={t('ed.redo')}><Redo2 size={18} /></button>
        <SaveBadge status={save.status} />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="hidden text-xs text-slate-500 md:inline">{t('ed.pages', { n: pages })}</span>
          <Button variant="secondary" size="sm" onClick={() => setModal('quality')}><FileCheck2 size={16} /><span className="hidden sm:inline">{t('ed.check')}</span></Button>
          <Button variant="secondary" size="sm" onClick={() => D.target.id ? setModal('share') : setPrompt('save')}><Share2 size={16} /><span className="hidden sm:inline">{t('ed.share')}</span></Button>
          {!D.target.id && <Button variant="secondary" size="sm" onClick={() => setPrompt('save')}>{t('ed.save')}</Button>}
          <Button size="sm" onClick={download} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}{busy ? t('ed.downloading') : t('ed.download')}</Button>
        </div>
      </div>

      {msg && <div className="mb-3"><Notice tone="red">{msg}</Notice></div>}
      {!D.target.id && <div className="mb-3"><Notice tone="blue">{t('ed.guestNotice')} <button className="ml-1 font-semibold text-brand underline" onClick={() => setPrompt('save')}>{t('ed.guestSave')}</button></Notice></div>}
      {premiumLocked && <div className="mb-3"><Notice tone="gold"><Crown size={15} className="mr-1 inline text-gold" />{t('ed.watermarkWarn')} <button className="ml-1 font-semibold text-navy underline" onClick={() => me ? go('/upgrade') : setPrompt('premium')}>{t('ed.upgrade')}</button></Notice></div>}
      {D.recover && <div className="mb-3"><Notice tone="gold">{t('ed.recover', { date: fmtDate(new Date(D.recover.updatedAt).toISOString(), lang) })}
        <button className="ml-2 font-semibold underline" onClick={() => D.restore(D.recover)}>{t('ed.recoverBtn')}</button>
        <button className="ml-3 text-slate-600 underline" onClick={D.discard}>{t('ed.discard')}</button></Notice></div>}

      {/* mobile switch */}
      <div className="mb-3 grid grid-cols-2 rounded-xl bg-white p-1 shadow-card lg:hidden">
        <button className={cx('flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold', mobileView === 'edit' ? 'bg-navy text-white' : 'text-slate-600')} onClick={() => setMobileView('edit')}><Pencil size={15} />{t('ed.edit')}</button>
        <button className={cx('flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold', mobileView === 'preview' ? 'bg-navy text-white' : 'text-slate-600')} onClick={() => setMobileView('preview')}><Eye size={15} />{t('ed.preview')}</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className={cx('space-y-3', mobileView === 'preview' && 'hidden lg:block')}>
          {comp && <div className="rounded-xl bg-white p-4 shadow-card">
            <div className="flex items-center justify-between text-sm"><span className="font-semibold text-navy">{t('ed.completion')}</span><span className="font-bold text-brand">{comp.percent}%</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><motion.div className="h-2 rounded-full bg-gradient-to-r from-brand to-[#7FA4F5]" initial={false}
              animate={{ width: `${comp.percent}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} /></div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">{Object.entries(comp.items).map(([k, ok]) => <span key={k} className={cx('inline-flex items-center gap-1 text-xs', ok ? 'text-success' : 'text-slate-500')}>
              <motion.span key={String(ok)} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 18 }} className="flex">{ok ? <CheckCircle2 size={13} /> : <Circle size={13} />}</motion.span>{k === 'personal' ? t('sec.personal') : t(`ql.sec.${k}` as any)}</span>)}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" onClick={() => setModal('examples')}><Sparkles size={15} className="text-gold" />{t('ed.loadExample')}</Button>
            </div>
          </div>}

          <Section title={t('sec.personal')} open={open === 'personal'} onToggle={() => setOpen(open === 'personal' ? '' : 'personal')}><PersonalForm d={d} upd={updData} /></Section>
          {d.sections.map((k) => <Section key={k} title={t(`sec.${k}` as any)} open={open === k} onToggle={() => setOpen(open === k ? '' : k)}>{sectionForm(k)}</Section>)}
          <Section title={t('ed.sections')} open={open === '_sections'} onToggle={() => setOpen(open === '_sections' ? '' : '_sections')}><SectionManager d={d} upd={updData} all={ALL_SECTIONS} /></Section>

          <div className="rounded-xl bg-white p-4 text-sm text-slate-600 shadow-card">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-navy"><Lightbulb size={16} className="text-gold" />{t('ed.tips')}</div>
            <ul className="list-disc space-y-1 pl-5">{(['ed.tip.verbs', 'ed.tip.numbers', 'ed.tip.summary', 'ed.tip.length'] as const).map((k) => <li key={k}>{t(k)}</li>)}</ul>
          </div>
        </div>
        <div className={cx('lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]', mobileView === 'edit' && 'hidden lg:block')}>
          <div className="h-[75vh] lg:h-full"><Preview kind="cv" templateId={doc.template_id} language={doc.language} data={d} onPages={setPages} /></div>
        </div>
      </div>
    </div>

    <Modal open={modal === 'template'} onClose={() => setModal('')} title={t('ed.changeTemplate')} wide>
      <p className="mb-3 text-sm text-slate-600">{t('tpl.premiumNote')}</p>
      <TemplateGrid compact selected={doc.template_id} onPick={(x) => { update((cur) => ({ ...cur, template_id: x.id })); track('template_preview', { template: x.id }); setModal('') }} />
    </Modal>
    <Modal open={modal === 'quality'} onClose={() => setModal('')} title={t('ql.title')}>{modal === 'quality' && <QualityReport data={d} language={doc.language} />}</Modal>
    <Modal open={modal === 'share'} onClose={() => setModal('')} title={t('share.title')}>{modal === 'share' && D.target.id && <SharePanel cvId={D.target.id} />}</Modal>
    <Modal open={modal === 'examples'} onClose={() => setModal('')} title={t('ex.title')} wide>
      <ExamplePicker language={doc.language} onApply={(fn) => { updData(fn); setModal('') }} />
    </Modal>
    <Modal open={save.status === 'conflict'} onClose={() => {}} title={t('save.conflictTitle')}>
      <p className="text-sm text-slate-600">{t('save.conflictText')}</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row"><Button onClick={save.keepMine}>{t('save.keepMine')}</Button><Button variant="secondary" onClick={D.applyServer}>{t('save.useTheirs')}</Button></div>
    </Modal>
    <RegisterPrompt reason={prompt} onClose={() => setPrompt(null)} />
  </Layout>
}

