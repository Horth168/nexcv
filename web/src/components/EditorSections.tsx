import { ReactNode, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, GripVertical, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useT } from '../i18n'
import { api, errKey, isLoggedIn } from '../lib/api'
import { CvData, Education, Experience, Item, Reference, SectionKey, Skill, newEducation, newExperience, newItem, newReference } from '../lib/cv'
import { Button, Field, Input, Select, TextArea, cx } from './ui'

type Upd = (fn: (d: CvData) => CvData) => void

export function Section({ title, children, open, onToggle, badge }: { title: ReactNode; children: ReactNode; open: boolean; onToggle: () => void; badge?: ReactNode }) {
  return <div className={cx('rounded-xl border bg-white transition-[border-color,box-shadow] duration-300', open ? 'border-brand/40 shadow-card' : 'border-slate-200')}>
    <button className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left" onClick={onToggle} aria-expanded={open}>
      <span className="font-semibold text-navy">{title}</span>
      <span className="flex items-center gap-2">{badge}<motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }} className="flex"><ChevronDown size={18} className="text-slate-400" /></motion.span></span>
    </button>
    <AnimatePresence initial={false}>
      {open && <motion.div key="body" className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }} transition={{ height: { duration: 0.32, ease: [0.16, 1, 0.3, 1] }, opacity: { duration: 0.2 } }}>
        <div className="space-y-3 border-t border-slate-100 px-4 py-4">{children}</div>
      </motion.div>}
    </AnimatePresence>
  </div>
}

function move<T>(arr: T[], i: number, d: number): T[] {
  const j = i + d
  if (j < 0 || j >= arr.length) return arr
  const out = [...arr]
  ;[out[i], out[j]] = [out[j], out[i]]
  return out
}

function ListControls({ i, n, onMove, onRemove }: { i: number; n: number; onMove: (d: number) => void; onRemove: () => void }) {
  const { t } = useT()
  return <div className="flex gap-1">
    <button className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === 0} onClick={() => onMove(-1)} aria-label={t('ed.moveUp')}><ArrowUp size={15} /></button>
    <button className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === n - 1} onClick={() => onMove(1)} aria-label={t('ed.moveDown')}><ArrowDown size={15} /></button>
    <button className="rounded p-1.5 text-red-600 hover:bg-red-50" onClick={onRemove} aria-label={t('ed.remove')}><Trash2 size={15} /></button>
  </div>
}

/** Downscale a photo in the browser before upload / local storage (keeps drafts small and fast on low-end phones). */
async function resizePhoto(file: File): Promise<Blob> {
  const img = await createImageBitmap(file)
  const s = Math.min(1, 600 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * s)
  c.height = Math.round(img.height * s)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/jpeg', 0.86))
}

export function PersonalForm({ d, upd }: { d: CvData; upd: Upd }) {
  const { t } = useT()
  const [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const p = d.personal
  const set = (k: keyof CvData['personal']) => (e: { target: { value: string } }) => upd((x) => ({ ...x, personal: { ...x.personal, [k]: e.target.value } }))
  const onPhoto = async (f: File | undefined) => {
    if (!f) return
    setErr('')
    try {
      const blob = await resizePhoto(f)
      if (isLoggedIn()) {
        const fd = new FormData()
        fd.append('file', blob, 'photo.jpg')
        const r = await api<{ photo: string }>('/api/uploads/photo', { form: fd })
        upd((x) => ({ ...x, personal: { ...x.personal, photo: r.photo } }))
      } else {
        const url = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result as string); fr.readAsDataURL(blob) })
        upd((x) => ({ ...x, personal: { ...x.personal, photo: url } }))
      }
    } catch (e) { setErr(t(errKey(e) as any)) }
  }
  return <>
    <div className="flex items-center gap-3">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-slate-400">
        {p.photo.startsWith('data:') ? <img src={p.photo} alt="" className="h-full w-full object-cover" /> : p.photo ? <span className="text-xs">✓</span> : <ImagePlus />}
      </div>
      <div className="text-sm">
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => file.current?.click()}>{t('ed.photoUpload')}</Button>
          {p.photo && <Button size="sm" variant="ghost" onClick={() => upd((x) => ({ ...x, personal: { ...x.personal, photo: '' } }))}>{t('ed.photoRemove')}</Button>}
        </div>
        <p className="mt-1 text-xs text-slate-500">{t('ed.photoHint')}</p>
        {err && <p className="text-xs text-red-600">{err}</p>}
      </div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t('f.fullName')}><Input value={p.fullName} onChange={set('fullName')} autoComplete="name" /></Field>
      <Field label={t('f.title')}><Input value={p.title} onChange={set('title')} /></Field>
      <Field label={t('f.phone')}><Input value={p.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" /></Field>
      <Field label={t('f.email')}><Input value={p.email} onChange={set('email')} type="email" autoComplete="email" /></Field>
      <Field label={t('f.address')}><Input value={p.address} onChange={set('address')} /></Field>
      <Field label={t('f.city')}><Input value={p.city} onChange={set('city')} /></Field>
      <Field label={t('f.country')}><Input value={p.country} onChange={set('country')} /></Field>
      <Field label={t('f.linkedin')}><Input value={p.linkedin} onChange={set('linkedin')} /></Field>
      <Field label={t('f.portfolio')}><Input value={p.portfolio} onChange={set('portfolio')} /></Field>
      <Field label={t('f.website')}><Input value={p.website} onChange={set('website')} /></Field>
    </div>
  </>
}

export function SummaryForm({ d, upd }: { d: CvData; upd: Upd }) {
  const { t } = useT()
  return <>
    <Field label={t('f.summaryKind')}>
      <Select value={d.summary.kind} onChange={(e) => upd((x) => ({ ...x, summary: { ...x.summary, kind: e.target.value as any } }))}>
        <option value="summary">{t('f.kind.summary')}</option><option value="objective">{t('f.kind.objective')}</option><option value="intro">{t('f.kind.intro')}</option>
      </Select>
    </Field>
    <Field label={t('f.summaryText')} hint={`${t('ed.tip.summary')} · ${d.summary.text.length}/3000`}>
      <TextArea rows={5} maxLength={3000} value={d.summary.text} onChange={(e) => upd((x) => ({ ...x, summary: { ...x.summary, text: e.target.value } }))} />
    </Field>
  </>
}

function DateFields({ start, end, onStart, onEnd, current, onCurrent }: { start: string; end: string; onStart: (v: string) => void; onEnd: (v: string) => void;
  current?: boolean; onCurrent?: (v: boolean) => void }) {
  const { t } = useT()
  return <div className="grid grid-cols-2 gap-3">
    <Field label={t('f.start')}><Input type="month" value={start} placeholder={t('ed.dateFormat')} onChange={(e) => onStart(e.target.value)} /></Field>
    <Field label={t('f.end')}>
      <Input type="month" value={end} disabled={current} placeholder={t('ed.dateFormat')} onChange={(e) => onEnd(e.target.value)} />
      {onCurrent && <label className="mt-1.5 flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={!!current} onChange={(e) => onCurrent(e.target.checked)} />{t('ed.currentJob')}</label>}
    </Field>
  </div>
}

export function ExperienceForm({ d, upd }: { d: CvData; upd: Upd }) {
  const { t } = useT()
  const set = (i: number, patch: Partial<Experience>) => upd((x) => ({ ...x, experience: x.experience.map((e, j) => j === i ? { ...e, ...patch } : e) }))
  return <>
    {d.experience.map((e, i) => <div key={e.id} className="rounded-lg border border-slate-200 p-3">
      <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold text-navy">{e.jobTitle || t('f.jobTitle')}</span>
        <ListControls i={i} n={d.experience.length} onMove={(dd) => upd((x) => ({ ...x, experience: move(x.experience, i, dd) }))} onRemove={() => upd((x) => ({ ...x, experience: x.experience.filter((_, j) => j !== i) }))} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('f.jobTitle')}><Input value={e.jobTitle} onChange={(ev) => set(i, { jobTitle: ev.target.value })} /></Field>
        <Field label={t('f.company')}><Input value={e.company} onChange={(ev) => set(i, { company: ev.target.value })} /></Field>
        <Field label={t('f.location')}><Input value={e.location} onChange={(ev) => set(i, { location: ev.target.value })} /></Field>
      </div>
      <div className="mt-3"><DateFields start={e.start} end={e.end} current={e.current} onStart={(v) => set(i, { start: v })} onEnd={(v) => set(i, { end: v })} onCurrent={(v) => set(i, { current: v, end: v ? '' : e.end })} /></div>
      <Field className="mt-3" label={t('f.responsibilities')} hint={t('ed.oneBullet')}><TextArea value={e.responsibilities} onChange={(ev) => set(i, { responsibilities: ev.target.value })} /></Field>
      <Field className="mt-3" label={t('f.achievements')} hint={t('ed.tip.numbers')}><TextArea rows={3} value={e.achievements} onChange={(ev) => set(i, { achievements: ev.target.value })} /></Field>
    </div>)}
    <Button variant="secondary" size="sm" onClick={() => upd((x) => ({ ...x, experience: [...x.experience, newExperience()] }))}><Plus size={16} />{t('ed.add')}</Button>
  </>
}

export function EducationForm({ d, upd }: { d: CvData; upd: Upd }) {
  const { t } = useT()
  const set = (i: number, patch: Partial<Education>) => upd((x) => ({ ...x, education: x.education.map((e, j) => j === i ? { ...e, ...patch } : e) }))
  return <>
    {d.education.map((e, i) => <div key={e.id} className="rounded-lg border border-slate-200 p-3">
      <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold text-navy">{e.school || t('f.school')}</span>
        <ListControls i={i} n={d.education.length} onMove={(dd) => upd((x) => ({ ...x, education: move(x.education, i, dd) }))} onRemove={() => upd((x) => ({ ...x, education: x.education.filter((_, j) => j !== i) }))} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('f.school')}><Input value={e.school} onChange={(ev) => set(i, { school: ev.target.value })} /></Field>
        <Field label={t('f.degree')}><Input value={e.degree} onChange={(ev) => set(i, { degree: ev.target.value })} /></Field>
        <Field label={t('f.major')}><Input value={e.major} onChange={(ev) => set(i, { major: ev.target.value })} /></Field>
        <Field label={t('f.location')}><Input value={e.location} onChange={(ev) => set(i, { location: ev.target.value })} /></Field>
      </div>
      <div className="mt-3"><DateFields start={e.start} end={e.end} onStart={(v) => set(i, { start: v })} onEnd={(v) => set(i, { end: v })} /></div>
      <Field className="mt-3" label={t('f.description')}><TextArea rows={2} value={e.description} onChange={(ev) => set(i, { description: ev.target.value })} /></Field>
    </div>)}
    <Button variant="secondary" size="sm" onClick={() => upd((x) => ({ ...x, education: [...x.education, newEducation()] }))}><Plus size={16} />{t('ed.add')}</Button>
  </>
}

function SkillList({ label, items, showLevels, onChange }: { label: string; items: Skill[]; showLevels: boolean; onChange: (s: Skill[]) => void }) {
  const { t } = useT()
  const [draft, setDraft] = useState('')
  const add = () => { const names = draft.split(/[,，、\n]/).map((s) => s.trim()).filter(Boolean); if (names.length) onChange([...items, ...names.map((name) => ({ name, level: 3 }))]); setDraft('') }
  return <div>
    <div className="mb-1 text-xs font-semibold text-slate-600">{label}</div>
    <div className="space-y-1.5">
      {items.map((s, i) => <div key={i} className="flex items-center gap-2">
        <Input value={s.name} onChange={(e) => onChange(items.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
        {showLevels && <Select className="!w-20" value={s.level} aria-label={t('ed.level')} onChange={(e) => onChange(items.map((x, j) => j === i ? { ...x, level: +e.target.value } : x))}>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{'●'.repeat(n)}</option>)}</Select>}
        <ListControls i={i} n={items.length} onMove={(d) => onChange(move(items, i, d))} onRemove={() => onChange(items.filter((_, j) => j !== i))} />
      </div>)}
    </div>
    <div className="mt-2 flex gap-2">
      <Input value={draft} placeholder={t('f.skillName')} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
      <Button variant="secondary" size="sm" onClick={add}><Plus size={16} /></Button>
    </div>
  </div>
}

export function SkillsForm({ d, upd }: { d: CvData; upd: Upd }) {
  const { t } = useT()
  const s = d.skills
  return <>
    <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={s.showLevels} onChange={(e) => upd((x) => ({ ...x, skills: { ...x.skills, showLevels: e.target.checked } }))} />{t('ed.showLevels')}</label>
    <SkillList label={t('f.technical')} items={s.technical} showLevels={s.showLevels} onChange={(v) => upd((x) => ({ ...x, skills: { ...x.skills, technical: v } }))} />
    <SkillList label={t('f.soft')} items={s.soft} showLevels={s.showLevels} onChange={(v) => upd((x) => ({ ...x, skills: { ...x.skills, soft: v } }))} />
  </>
}

export function LanguagesForm({ d, upd }: { d: CvData; upd: Upd }) {
  const { t } = useT()
  return <SkillList label={t('f.language')} items={d.skills.languages} showLevels={d.skills.showLevels}
    onChange={(v) => upd((x) => ({ ...x, skills: { ...x.skills, languages: v } }))} />
}

export function ItemsForm({ d, upd, k }: { d: CvData; upd: Upd; k: 'certifications' | 'projects' | 'awards' | 'volunteer' }) {
  const { t } = useT()
  const items = d[k]
  const set = (i: number, patch: Partial<Item>) => upd((x) => ({ ...x, [k]: (x[k] as Item[]).map((e, j) => j === i ? { ...e, ...patch } : e) }))
  const nameLabel = k === 'volunteer' ? t('f.role') : t('f.name')
  return <>
    {items.map((e, i) => <div key={e.id} className="rounded-lg border border-slate-200 p-3">
      <div className="mb-2 flex justify-end"><ListControls i={i} n={items.length} onMove={(dd) => upd((x) => ({ ...x, [k]: move(x[k] as Item[], i, dd) }))} onRemove={() => upd((x) => ({ ...x, [k]: (x[k] as Item[]).filter((_, j) => j !== i) }))} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={nameLabel}><Input value={e.name} onChange={(ev) => set(i, { name: ev.target.value })} /></Field>
        <Field label={t('f.issuer')}><Input value={e.org} onChange={(ev) => set(i, { org: ev.target.value })} /></Field>
        {k === 'projects' && <Field label={t('f.link')}><Input value={e.link} onChange={(ev) => set(i, { link: ev.target.value })} /></Field>}
      </div>
      <div className="mt-3"><DateFields start={e.start} end={e.end} onStart={(v) => set(i, { start: v })} onEnd={(v) => set(i, { end: v })} /></div>
      <Field className="mt-3" label={t('f.description')}><TextArea rows={2} value={e.description} onChange={(ev) => set(i, { description: ev.target.value })} /></Field>
    </div>)}
    <Button variant="secondary" size="sm" onClick={() => upd((x) => ({ ...x, [k]: [...(x[k] as Item[]), newItem()] }))}><Plus size={16} />{t('ed.add')}</Button>
  </>
}

export function ReferencesForm({ d, upd }: { d: CvData; upd: Upd }) {
  const { t } = useT()
  const set = (i: number, patch: Partial<Reference>) => upd((x) => ({ ...x, references: x.references.map((e, j) => j === i ? { ...e, ...patch } : e) }))
  return <>
    <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={d.referencesOnRequest} onChange={(e) => upd((x) => ({ ...x, referencesOnRequest: e.target.checked }))} />{t('ed.refOnRequest')}</label>
    {!d.referencesOnRequest && <>
      {d.references.map((r, i) => <div key={r.id} className="rounded-lg border border-slate-200 p-3">
        <div className="mb-2 flex justify-end"><ListControls i={i} n={d.references.length} onMove={(dd) => upd((x) => ({ ...x, references: move(x.references, i, dd) }))} onRemove={() => upd((x) => ({ ...x, references: x.references.filter((_, j) => j !== i) }))} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['name', 'position', 'company', 'phone', 'email'] as const).map((f) => <Field key={f} label={t(`f.${f}` as any)}><Input value={r[f]} onChange={(ev) => set(i, { [f]: ev.target.value })} /></Field>)}
        </div>
      </div>)}
      <Button variant="secondary" size="sm" onClick={() => upd((x) => ({ ...x, references: [...x.references, newReference()] }))}><Plus size={16} />{t('ed.add')}</Button>
    </>}
  </>
}

export function HobbiesForm({ d, upd }: { d: CvData; upd: Upd }) {
  const { t } = useT()
  return <SkillList label={t('f.hobby')} items={d.hobbies.map((name) => ({ name, level: 0 }))} showLevels={false}
    onChange={(v) => upd((x) => ({ ...x, hobbies: v.map((s) => s.name) }))} />
}

/** Section manager: show/hide and reorder sections (drag & drop on desktop, arrows everywhere). */
export function SectionManager({ d, upd, all }: { d: CvData; upd: Upd; all: SectionKey[] }) {
  const { t } = useT()
  const [drag, setDrag] = useState<number | null>(null)
  const hidden = all.filter((k) => !d.sections.includes(k))
  return <div>
    <ul className="space-y-1.5">
      {d.sections.map((k, i) => <li key={k} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()}
        onDrop={() => { if (drag !== null && drag !== i) upd((x) => { const s = [...x.sections]; const [m] = s.splice(drag, 1); s.splice(i, 0, m); return { ...x, sections: s } }); setDrag(null) }}
        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
        <GripVertical size={16} className="cursor-grab text-slate-400" />
        <span className="flex-1 text-sm font-medium text-navy">{t(`sec.${k}` as any)}</span>
        <ListControls i={i} n={d.sections.length} onMove={(dd) => upd((x) => ({ ...x, sections: move(x.sections, i, dd) }))} onRemove={() => upd((x) => ({ ...x, sections: x.sections.filter((s) => s !== k) }))} />
      </li>)}
    </ul>
    {hidden.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
      {hidden.map((k) => <button key={k} onClick={() => upd((x) => ({ ...x, sections: [...x.sections, k] }))}
        className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-3 py-1 text-sm text-slate-700 hover:border-brand hover:text-brand"><Plus size={14} />{t(`sec.${k}` as any)}</button>)}
    </div>}
  </div>
}
