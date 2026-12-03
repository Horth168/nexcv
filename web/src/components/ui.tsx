import { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/** Prefix links with /tg inside the Mini App so navigation stays in the Telegram shell. */
export function useBase() {
  const { pathname } = useLocation()
  return pathname.startsWith('/tg') ? '/tg' : ''
}
export function useGo() {
  const nav = useNavigate()
  const base = useBase()
  return (to: string, opts?: { replace?: boolean }) => nav(to.startsWith('/') ? (to === '/' && base ? base : base + to) : to, opts)
}
export function L({ to, ...rest }: { to: string } & Omit<Parameters<typeof Link>[0], 'to'>) {
  const base = useBase()
  return <Link to={to.startsWith('/') ? base + (to === '/' && base ? '' : to) || '/' : to} {...rest} />
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold'; size?: 'sm' | 'md' | 'lg' }
export function Button({ variant = 'primary', size = 'md', className, ...p }: BtnProps) {
  return <button {...p} className={cx('press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
    size === 'sm' && 'px-3 py-1.5 text-sm', size === 'md' && 'px-4 py-2.5 text-sm', size === 'lg' && 'px-6 py-3.5 text-base',
    variant === 'primary' && 'bg-brand text-white hover:bg-brand-600 shadow-sm',
    variant === 'secondary' && 'bg-white text-navy border border-slate-200 hover:border-slate-300 hover:bg-slate-50',
    variant === 'ghost' && 'text-navy hover:bg-slate-100',
    variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
    variant === 'gold' && 'bg-navy text-white hover:bg-navy-800 ring-1 ring-gold/60', className)} />
}

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return <label className={cx('block', className)}>
    <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
  </label>
}

const inputCls = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[15px] text-navy placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, p.className)} />
export const TextArea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={4} {...p} className={cx(inputCls, 'leading-relaxed', p.className)} />
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, 'pr-8', p.className)} />

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-2xl border border-slate-200/80 bg-white shadow-card transition-shadow', className)}>{children}</div>
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'gold' | 'green' | 'blue' | 'red' }) {
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
    tone === 'slate' && 'bg-slate-100 text-slate-700', tone === 'gold' && 'bg-gold-50 text-[#8A6A2E] ring-1 ring-gold/40',
    tone === 'green' && 'bg-emerald-50 text-success', tone === 'blue' && 'bg-brand-50 text-brand', tone === 'red' && 'bg-red-50 text-red-700')}>{children}</span>
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx('inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand/30 border-t-brand', className)} />
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [open, onClose])
  const phone = typeof window !== 'undefined' && window.innerWidth < 640
  return <AnimatePresence>
    {open && <motion.div key="modal" className="fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose} role="dialog" aria-modal initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.2 }}>
      <motion.div className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl', wide ? 'sm:max-w-4xl' : 'sm:max-w-md')}
        onClick={(e) => e.stopPropagation()}
        initial={phone ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 12 }}
        animate={phone ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
        exit={phone ? { y: '100%', transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } } : { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.14 } }}
        transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
        {phone && <div className="mx-auto -mt-2 mb-3 h-1.5 w-10 rounded-full bg-slate-200" />}
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-navy">{title}</h2>
          <button onClick={onClose} className="press rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label="close"><X size={18} /></button>
        </div>
        {children}
      </motion.div>
    </motion.div>}
  </AnimatePresence>
}

/** Fade-and-rise when scrolled into view (once). Respects reduced motion through MotionConfig. */
export function Reveal({ children, delay = 0, className, y = 18 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
    transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}>{children}</motion.div>
}

export function Notice({ tone = 'blue', children }: { tone?: 'blue' | 'gold' | 'red' | 'green'; children: ReactNode }) {
  return <div className={cx('rounded-xl px-4 py-3 text-sm', tone === 'blue' && 'bg-brand-50 text-navy', tone === 'gold' && 'bg-gold-50 text-navy ring-1 ring-gold/40',
    tone === 'red' && 'bg-red-50 text-red-800', tone === 'green' && 'bg-emerald-50 text-emerald-900')}>{children}</div>
}

export function PageTitle({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-slate-600">{sub}</p>}</div>
    {action}
  </div>
}
