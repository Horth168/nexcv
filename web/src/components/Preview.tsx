// Live preview: the backend renders the exact HTML used for the PDF; it is shown in a sandboxed iframe
// (no scripts allowed). Page boundaries are drawn as red lines every A4 page; page count is measured.
import { useEffect, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { api } from '../lib/api'
import { useT } from '../i18n'
import { Spinner } from './ui'

const PAGE_W = 794      // 210mm at 96dpi
const PAGE_H = 1122.5   // 297mm

export function Preview({ kind, templateId, language, data, onPages }: { kind: 'cv' | 'letter'; templateId: string; language: string;
  data: unknown; onPages?: (n: number) => void }) {
  const { t } = useT()
  const [html, setHtml] = useState('')
  const [loading, setLoading] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [fit, setFit] = useState(0.6)
  const [height, setHeight] = useState(PAGE_H)
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    const id = window.setTimeout(async () => {
      setLoading(true)
      try { setHtml(await api<string>('/api/render/preview', { body: { kind, template_id: templateId, language, data } })) }
      catch { /* keep last preview (offline) */ } finally { setLoading(false) }
    }, 450)
    return () => window.clearTimeout(id)
  }, [kind, templateId, language, data])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setFit(Math.min(1.2, (el.clientWidth - 16) / PAGE_W)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const measure = () => {
    const doc = frame.current?.contentDocument
    if (!doc) return
    const h = Math.max(doc.documentElement.scrollHeight, PAGE_H)
    setHeight(h)
    onPages?.(Math.max(1, Math.ceil((h - 4) / PAGE_H)))
  }

  const scale = fit * zoom
  return <div ref={box} className="relative h-full w-full overflow-auto rounded-xl bg-[#E5E9F0] p-2">
    <div className="sticky top-0 z-10 mb-2 flex items-center justify-end gap-1">
      {loading && <Spinner className="mr-2 h-4 w-4" />}
      <button className="rounded-lg bg-white p-1.5 shadow" onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))} aria-label={t('ed.zoomOut')}><Minus size={16} /></button>
      <span className="w-12 text-center text-xs font-medium text-slate-600">{Math.round(scale * 100)}%</span>
      <button className="rounded-lg bg-white p-1.5 shadow" onClick={() => setZoom((z) => Math.min(2, z + 0.1))} aria-label={t('ed.zoomIn')}><Plus size={16} /></button>
    </div>
    <div style={{ width: PAGE_W * scale, height: height * scale, margin: '0 auto' }}>
      <iframe ref={frame} title={t('ed.preview')} sandbox="allow-same-origin" srcDoc={html} onLoad={measure}
        style={{ width: PAGE_W, height, border: 0, transform: `scale(${scale})`, transformOrigin: '0 0', background: 'transparent' }} />
    </div>
  </div>
}
