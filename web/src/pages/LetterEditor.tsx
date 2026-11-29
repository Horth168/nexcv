import { useEffect, useState } from 'react'
import { Download, Eye, Import, LayoutTemplate, Loader2, Pencil, Sparkles } from 'lucide-react'
import { Layout } from '../components/Layout'
import { Preview } from '../components/Preview'
import { TemplateGrid, useTemplates } from '../components/Templates'
import { Button, Field, Input, Modal, Notice, Select, Spinner, TextArea, cx } from '../components/ui'
import { LANGS, useT } from '../i18n'
import { api, downloadPdf, errKey, isLoggedIn } from '../lib/api'
import { useApp } from '../lib/app'
import { LetterData, emptyLetter } from '../lib/cv'
import { useDocument } from '../lib/useDocument'
import { SaveBadge } from './Editor'

// Example letters: templates with [placeholders] the user must replace with true information.
const EXAMPLES: Record<string, (d: LetterData) => string> = {
  en: (d) => `I am writing to apply for the ${d.jobTitle || '[job title]'} position at ${d.company || '[company]'}. With [X years] of experience in [your field], I am confident I can contribute to your team.\n\nIn my current role at [company], I [describe one real achievement with a number]. I also [describe a relevant skill or responsibility].\n\n${d.reasons || 'I am particularly interested in this role because [your reason].'}\n\nThank you for considering my application. I would welcome the opportunity to discuss how I can support ${d.company || '[company]'}.`,
  km: (d) => `ខ្ញុំសូមដាក់ពាក្យសម្រាប់មុខតំណែង ${d.jobTitle || '[តួនាទី]'} នៅ ${d.company || '[ក្រុមហ៊ុន]'}។ ដោយមានបទពិសោធន៍ [ចំនួនឆ្នាំ] ក្នុងវិស័យ [វិស័យរបស់អ្នក] ខ្ញុំជឿជាក់ថាអាចចូលរួមចំណែកដល់ក្រុមការងាររបស់លោក/លោកស្រី។\n\nក្នុងតួនាទីបច្ចុប្បន្ននៅ [ក្រុមហ៊ុន] ខ្ញុំបាន [ពិពណ៌នាសមិទ្ធផលពិតមួយ ជាមួយលេខ]។\n\n${d.reasons || 'ខ្ញុំចាប់អារម្មណ៍លើតួនាទីនេះ ដោយសារ [មូលហេតុរបស់អ្នក]។'}\n\nសូមអរគុណចំពោះការពិចារណាលើពាក្យសុំរបស់ខ្ញុំ។ ខ្ញុំរីករាយនឹងមានឱកាសពិភាក្សាបន្ថែម។`,
  zh: (d) => `我谨此申请贵公司 ${d.company || '[公司]'} 的 ${d.jobTitle || '[职位]'} 职位。我在 [你的领域] 拥有 [X 年] 经验，相信能够为团队做出贡献。\n\n在 [公司] 任职期间，我 [描述一项带数字的真实成果]。\n\n${d.reasons || '我对该职位特别感兴趣，因为 [你的原因]。'}\n\n感谢您考虑我的申请，期待有机会进一步交流。`,
}

export default function LetterEditor() {
  const { t, lang } = useT()
  const { me } = useApp()
  const templates = useTemplates()
  const D = useDocument('letter', emptyLetter, (x) => ({ ...emptyLetter(), ...(x || {}) }), { language: lang, template_id: 'clarity' })
  const { doc, update, updData, save } = D
  const [view, setView] = useState<'edit' | 'preview'>('edit')
  const [modal, setModal] = useState<'' | 'template' | 'import'>('')
  const [cvs, setCvs] = useState<{ id: string; title: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => { if (isLoggedIn()) api('/api/cvs').then(setCvs).catch(() => {}) }, [me?.id])
  if (D.error) return <Layout><div className="p-10 text-center">{t(D.error as any)}</div></Layout>
  if (!doc) return <Layout bare><div className="flex justify-center p-16"><Spinner /></div></Layout>
  const d = doc.data as LetterData
  const set = (k: keyof LetterData) => (e: { target: { value: string } }) => updData((x: LetterData) => ({ ...x, [k]: e.target.value }))
  const tpl = templates.find((x) => x.id === doc.template_id)
  const importCv = async (id: string) => {
    const cv = await api<any>(`/api/cvs/${id}`)
    const p = cv.data.personal
    updData((x: LetterData) => ({ ...x, senderName: p.fullName, senderTitle: p.title, senderEmail: p.email, senderPhone: p.phone,
      senderAddress: [p.city, p.country].filter(Boolean).join(', ') }))
    update((x) => ({ ...x, template_id: cv.template_id }))   // match the CV design
    setModal('')
  }
  const download = async () => {
    setBusy(true); setMsg('')
    try {
      if (D.target.id) await downloadPdf(`/api/letters/${D.target.id}/pdf`, undefined, doc.title || 'Cover letter')
      else await downloadPdf('/api/render/pdf', { kind: 'letter', template_id: doc.template_id, language: doc.language, data: d, title: doc.title }, 'Cover letter')
    } catch (e) { setMsg(t(errKey(e) as any)) } finally { setBusy(false) }
  }
  return <Layout bare><div className="mx-auto max-w-[1500px] px-3 py-3 sm:px-4">
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-white p-2 shadow-card">
      <Input className="!w-48" value={doc.title} placeholder={t('cl.new')} onChange={(e) => update((x) => ({ ...x, title: e.target.value }))} aria-label={t('ed.title')} />
      <Select className="!w-auto" value={doc.language} onChange={(e) => update((x) => ({ ...x, language: e.target.value }))} aria-label={t('ed.cvLanguage')}>
        {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</Select>
      <Button size="sm" variant="secondary" onClick={() => setModal('template')}><LayoutTemplate size={16} />{tpl?.name}</Button>
      {cvs.length > 0 && <Button size="sm" variant="secondary" onClick={() => setModal('import')}><Import size={16} />{t('cl.fromCv')}</Button>}
      <SaveBadge status={save.status} />
      <Button size="sm" className="ml-auto" onClick={download} disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}{t('ed.download')}</Button>
    </div>
    {msg && <div className="mb-3"><Notice tone="red">{msg}</Notice></div>}
    {tpl?.is_premium && !me?.premium && <div className="mb-3"><Notice tone="gold">{t('ed.watermarkWarn')}</Notice></div>}
    <div className="mb-3 grid grid-cols-2 rounded-xl bg-white p-1 shadow-card lg:hidden">
      <button className={cx('flex items-center justify-center gap-1 rounded-lg py-2 text-sm font-semibold', view === 'edit' ? 'bg-navy text-white' : 'text-slate-600')} onClick={() => setView('edit')}><Pencil size={15} />{t('ed.edit')}</button>
      <button className={cx('flex items-center justify-center gap-1 rounded-lg py-2 text-sm font-semibold', view === 'preview' ? 'bg-navy text-white' : 'text-slate-600')} onClick={() => setView('preview')}><Eye size={15} />{t('ed.preview')}</button>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={cx('space-y-4 rounded-xl bg-white p-4 shadow-card', view === 'preview' && 'hidden lg:block')}>
        <h2 className="font-semibold text-navy">{t('cl.sender')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('f.fullName')}><Input value={d.senderName} onChange={set('senderName')} /></Field>
          <Field label={t('f.title')}><Input value={d.senderTitle} onChange={set('senderTitle')} /></Field>
          <Field label={t('f.email')}><Input value={d.senderEmail} onChange={set('senderEmail')} /></Field>
          <Field label={t('f.phone')}><Input value={d.senderPhone} onChange={set('senderPhone')} /></Field>
          <Field label={t('f.address')}><Input value={d.senderAddress} onChange={set('senderAddress')} /></Field>
          <Field label={t('cl.date')}><Input value={d.date} onChange={set('date')} /></Field>
        </div>
        <h2 className="pt-2 font-semibold text-navy">{t('cl.recipient')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('cl.company')}><Input value={d.company} onChange={set('company')} /></Field>
          <Field label={t('cl.jobTitle')}><Input value={d.jobTitle} onChange={set('jobTitle')} /></Field>
          <Field label={t('cl.manager')}><Input value={d.hiringManager} onChange={set('hiringManager')} /></Field>
          <Field label={t('cl.companyAddress')}><Input value={d.companyAddress} onChange={set('companyAddress')} /></Field>
        </div>
        <Field label={t('cl.jobDescription')}><TextArea rows={3} value={d.jobDescription} onChange={set('jobDescription')} /></Field>
        <Field label={t('cl.reasons')}><TextArea rows={3} value={d.reasons} onChange={set('reasons')} /></Field>
        <div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-600">{t('cl.body')}</span>
          <Button size="sm" variant="ghost" onClick={() => updData((x: LetterData) => ({ ...x, body: (EXAMPLES[doc.language] || EXAMPLES.en)(x) }))}><Sparkles size={15} className="text-gold" />{t('cl.useExample')}</Button></div>
        <TextArea rows={12} value={d.body} onChange={set('body')} aria-label={t('cl.body')} />
        <p className="text-xs text-slate-500">{t('cl.exampleNote')}</p>
        <Field label={t('cl.closing')}><Input value={d.closing} onChange={set('closing')} /></Field>
      </div>
      <div className={cx('lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]', view === 'edit' && 'hidden lg:block')}><div className="h-[75vh] lg:h-full">
        <Preview kind="letter" templateId={doc.template_id} language={doc.language} data={d} /></div></div>
    </div>
    <Modal open={modal === 'template'} onClose={() => setModal('')} title={t('cl.style')} wide>
      <TemplateGrid compact selected={doc.template_id} onPick={(x) => { update((c) => ({ ...c, template_id: x.id })); setModal('') }} /></Modal>
    <Modal open={modal === 'import'} onClose={() => setModal('')} title={t('cl.fromCv')}>
      <ul className="space-y-2">{cvs.map((c) => <li key={c.id}><Button variant="secondary" className="w-full justify-start" onClick={() => importCv(c.id)}>{c.title}</Button></li>)}</ul></Modal>
    <Modal open={save.status === 'conflict'} onClose={() => {}} title={t('save.conflictTitle')}>
      <p className="text-sm text-slate-600">{t('save.conflictText')}</p>
      <div className="mt-4 flex gap-2"><Button onClick={save.keepMine}>{t('save.keepMine')}</Button><Button variant="secondary" onClick={D.applyServer}>{t('save.useTheirs')}</Button></div></Modal>
  </div></Layout>
}
