import { useEffect, useMemo, useState } from 'react'
import { Check, Crown } from 'lucide-react'
import { api } from '../lib/api'
import { useT } from '../i18n'
import { Badge, Select, cx } from './ui'

export type Template = { id: string; name: string; style: string; categories: string[]; is_premium: boolean; languages: string[];
  layout: Record<string, any>; version: number; is_active: boolean; preview_url: string }

let cache: Template[] | null = null
export function useTemplates() {
  const [list, setList] = useState<Template[]>(cache || [])
  useEffect(() => { if (!cache) api<Template[]>('/api/templates', { auth: false }).then((l) => { cache = l; setList(l) }).catch(() => {}) }, [])
  return list
}

export function TemplateGrid({ selected, onPick, compact = false }: { selected?: string; onPick: (t: Template) => void; compact?: boolean }) {
  const { t } = useT()
  const list = useTemplates()
  const [tier, setTier] = useState<'all' | 'free' | 'premium'>('all')
  const [style, setStyle] = useState('')
  const [cat, setCat] = useState('')
  const styles = useMemo(() => [...new Set(list.map((x) => x.style))], [list])
  const cats = useMemo(() => [...new Set(list.flatMap((x) => x.categories))], [list])
  const shown = list.filter((x) => (tier === 'all' || (tier === 'premium') === x.is_premium) && (!style || x.style === style) && (!cat || x.categories.includes(cat)))
  return <div>
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {(['all', 'free', 'premium'] as const).map((k) => <button key={k} onClick={() => setTier(k)}
        className={cx('rounded-full px-3.5 py-1.5 text-sm font-medium', tier === k ? 'bg-navy text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50')}>
        {k === 'all' ? t('tpl.all') : k === 'free' ? t('tpl.free') : t('tpl.premium')}</button>)}
      <Select className="!w-auto" value={style} onChange={(e) => setStyle(e.target.value)} aria-label={t('tpl.allStyles')}>
        <option value="">{t('tpl.allStyles')}</option>{styles.map((s) => <option key={s} value={s}>{t(`style.${s}` as any)}</option>)}
      </Select>
      <Select className="!w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t('tpl.allCategories')}>
        <option value="">{t('tpl.allCategories')}</option>{cats.map((s) => <option key={s} value={s}>{t(`cat.${s}` as any)}</option>)}
      </Select>
    </div>
    <div className={cx('grid gap-4', compact ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4')}>
      {shown.map((x) => <TemplateCard key={x.id} tpl={x} selected={selected === x.id} onPick={() => onPick(x)} />)}
    </div>
  </div>
}

export function TemplateCard({ tpl, selected, onPick }: { tpl: Template; selected?: boolean; onPick: () => void }) {
  const { t } = useT()
  return <button onClick={onPick} className={cx('group overflow-hidden rounded-xl bg-white text-left shadow-card ring-1 transition hover:-translate-y-0.5 hover:shadow-lg',
    selected ? 'ring-2 ring-brand' : 'ring-slate-200')}>
    <div className="relative aspect-[210/297] overflow-hidden bg-slate-100">
      <img src={tpl.preview_url} alt={tpl.name} loading="lazy" className="h-full w-full object-cover object-top" />
      {tpl.is_premium && <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-navy/90 px-2 py-0.5 text-[11px] font-semibold text-gold"><Crown size={12} />{t('tpl.premium')}</span>}
      {selected && <span className="absolute left-2 top-2 rounded-full bg-brand p-1 text-white"><Check size={14} /></span>}
    </div>
    <div className="flex items-center justify-between gap-2 p-3">
      <div><div className="text-sm font-semibold text-navy">{tpl.name}</div><div className="text-xs text-slate-500">{t(`style.${tpl.style}` as any)}</div></div>
      {!tpl.is_premium && <Badge tone="green">{t('tpl.free')}</Badge>}
    </div>
  </button>
}
