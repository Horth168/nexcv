import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { api } from '../lib/api'
import { CvData, newExperience } from '../lib/cv'
import { useT } from '../i18n'
import { Badge, Button, Notice, cx } from './ui'

export type Example = { category: string; template: string; sections: string[]; sample: boolean; title: string; summary: string;
  skills: string[]; responsibilities: string[] }

export function useExamples(language: string) {
  const [list, setList] = useState<Example[]>([])
  useEffect(() => { api<Example[]>(`/api/examples?lang=${language}`, { auth: false }).then(setList).catch(() => {}) }, [language])
  return list
}

/** Copy clearly-labelled sample text into the user's CV. Never adds employers, dates or qualifications on its own. */
export function ExamplePicker({ language, onApply }: { language: string; onApply: (fn: (d: CvData) => CvData) => void }) {
  const { t } = useT()
  const list = useExamples(language)
  const [cat, setCat] = useState('')
  const ex = list.find((x) => x.category === cat) || list[0]
  if (!ex) return null
  return <div>
    <Notice tone="gold">{t('ed.exampleNote')}</Notice>
    <div className="my-3 flex flex-wrap gap-1.5">{list.map((x) => <button key={x.category} onClick={() => setCat(x.category)}
      className={cx('rounded-full px-3 py-1 text-sm', ex.category === x.category ? 'bg-navy text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200')}>{t(`cat.${x.category}` as any)}</button>)}</div>
    <div className="space-y-4 text-sm">
      <div><div className="mb-1 flex items-center gap-2 font-semibold text-navy">{t('ex.summary')}<Badge tone="gold">{t('ed.sample')}</Badge></div>
        <p className="rounded-lg bg-slate-50 p-3 text-slate-700">{ex.summary}</p>
        <Button className="mt-2" size="sm" variant="secondary" onClick={() => onApply((d) => ({ ...d, summary: { ...d.summary, text: ex.summary } }))}><Plus size={15} />{t('ex.copySummary')}</Button></div>
      <div><div className="mb-1 font-semibold text-navy">{t('ex.skills')}</div>
        <div className="flex flex-wrap gap-1.5">{ex.skills.map((s) => <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">{s}</span>)}</div>
        <Button className="mt-2" size="sm" variant="secondary" onClick={() => onApply((d) => ({ ...d, skills: { ...d.skills,
          technical: [...d.skills.technical, ...ex.skills.filter((s) => !d.skills.technical.some((x) => x.name === s)).map((name) => ({ name, level: 3 }))] } }))}><Plus size={15} />{t('ex.copySkills')}</Button></div>
      <div><div className="mb-1 font-semibold text-navy">{t('ex.resp')}</div>
        <ul className="list-disc space-y-1 pl-5 text-slate-700">{ex.responsibilities.map((r) => <li key={r}>{r}</li>)}</ul>
        <Button className="mt-2" size="sm" variant="secondary" onClick={() => onApply((d) => ({ ...d,
          // job title only: company, dates and achievements stay empty for the user to fill with their real history
          experience: [...d.experience, { ...newExperience(), jobTitle: ex.title, responsibilities: ex.responsibilities.join('\n') }] }))}><Plus size={15} />{t('ex.copyResp')}</Button></div>
    </div>
  </div>
}
