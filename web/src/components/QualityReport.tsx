import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { motion } from 'motion/react'
import { api } from '../lib/api'
import { track } from '../lib/analytics'
import { useT } from '../i18n'
import { Spinner, cx } from './ui'

type Report = { score: number; band: string; sections: Record<string, { score: number; max: number }>;
  problems: { code: string; section: string; severity: string; params: Record<string, string | number> }[]; strengths: string[] }

export function QualityReport({ data, language }: { data: unknown; language: string }) {
  const { t } = useT()
  const [r, setR] = useState<Report | null>(null)
  useEffect(() => {
    api<Report>('/api/quality/check', { body: { data, language } }).then((rep) => {
      setR(rep)
      track('quality_check', { score_band: rep.band })
    }).catch(() => {})
  }, [data, language])
  if (!r) return <div className="flex justify-center py-10"><Spinner /></div>
  const color = r.score >= 85 ? 'text-success' : r.score >= 70 ? 'text-brand' : r.score >= 50 ? 'text-amber-600' : 'text-red-600'
  return <div className="space-y-5">
    <div className="flex items-center gap-5">
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 36 36" className="h-24 w-24 -rotate-90"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#E2E8F0" strokeWidth="3" />
          <motion.circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className={color} pathLength={100}
            strokeDasharray="100 100" initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - r.score }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }} /></svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center"><span className={cx('text-2xl font-bold', color)}>{r.score}</span><span className="text-[10px] text-slate-500">/ 100</span></div>
      </div>
      <div><div className="text-sm text-slate-500">{t('ql.score')}</div><div className={cx('text-xl font-bold', color)}>{t(`ql.band.${r.band}` as any)}</div>
        <p className="mt-1 text-xs text-slate-500">{t('ql.sub')}</p></div>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {Object.entries(r.sections).map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 p-2.5">
        <div className="flex justify-between text-xs"><span className="font-medium text-slate-700">{t(`ql.sec.${k}` as any)}</span><span className="text-slate-500">{v.score}/{v.max}</span></div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-slate-200"><motion.div className="h-1.5 rounded bg-brand" initial={{ width: 0 }} animate={{ width: `${(100 * v.score) / v.max}%` }} transition={{ duration: 0.8, delay: 0.2, ease: [0.16, 1, 0.3, 1] }} /></div>
      </div>)}
    </div>
    {r.strengths.length > 0 && <div>
      <h3 className="mb-2 text-sm font-semibold text-navy">{t('ql.strengths')}</h3>
      <ul className="space-y-1.5">{r.strengths.map((s) => <li key={s} className="flex gap-2 text-sm text-slate-700"><CheckCircle2 size={17} className="shrink-0 text-success" />{t(`ql.s.${s}` as any)}</li>)}</ul>
    </div>}
    <div>
      <h3 className="mb-2 text-sm font-semibold text-navy">{t('ql.problems')}</h3>
      {r.problems.length === 0 ? <p className="text-sm text-success">{t('ql.none')}</p> :
        <ul className="space-y-1.5">{r.problems.map((p, i) => {
          const Icon = p.severity === 'error' ? XCircle : p.severity === 'warning' ? AlertCircle : Info
          return <li key={i} className="flex gap-2 text-sm text-slate-700"><Icon size={17} className={cx('shrink-0', p.severity === 'error' ? 'text-red-600' : p.severity === 'warning' ? 'text-amber-500' : 'text-slate-400')} />
            {t(`ql.p.${p.code}` as any, p.params as any)}</li>
        })}</ul>}
    </div>
    <details className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><summary className="cursor-pointer font-semibold">{t('ql.how')}</summary><p className="mt-2">{t('ql.rules')}</p><p className="mt-1">{t('ql.sub')}</p></details>
  </div>
}
