import { ButtonHTMLAttributes, Children, InputHTMLAttributes, KeyboardEvent as RKeyboardEvent, ReactElement, ReactNode, TextareaHTMLAttributes, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, Eye, EyeOff, X } from 'lucide-react'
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
  return <button {...p} className={cx('press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
    size === 'sm' && 'px-3 py-1.5 text-sm', size === 'md' && 'px-4 py-2.5 text-sm', size === 'lg' && 'px-6 py-3.5 text-base',
    variant === 'primary' && 'btn-primary text-white',
    variant === 'secondary' && 'bg-white text-navy border border-slate-200 shadow-[0_1px_0_rgba(16,24,39,.04)] hover:border-slate-300 hover:bg-slate-50',
    variant === 'ghost' && 'text-navy hover:bg-slate-100',
    variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
    variant === 'gold' && 'ink text-white ring-1 ring-gold/50 hover:ring-gold shadow-[0_10px_24px_-12px_rgba(199,166,106,.8)]', className)} />
}

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return <label className={cx('block', className)}>
    <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
  </label>
}

const inputCls = 'w-full rounded-[10px] border border-slate-200 bg-white px-3 py-2 text-[15px] text-navy placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15 transition-[border-color,box-shadow]'
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, p.className)} />
/** Password field with a show/hide eye button. */
export function PasswordInput({ showLabel = 'Show password', hideLabel = 'Hide password', className, ...p }: InputHTMLAttributes<HTMLInputElement> & { showLabel?: string; hideLabel?: string }) {
  const [show, setShow] = useState(false)
  return <div className="relative">
    <input {...p} type={show ? 'text' : 'password'} className={cx(inputCls, 'pr-11', className)} />
    <button type="button" onClick={() => setShow(!show)} aria-label={show ? hideLabel : showLabel} title={show ? hideLabel : showLabel}
      className="press absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-navy">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={show ? 'off' : 'on'} className="flex" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.15 }}>
          {show ? <EyeOff size={17} /> : <Eye size={17} />}</motion.span>
      </AnimatePresence>
    </button>
  </div>
}

export const TextArea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={4} {...p} className={cx(inputCls, 'leading-relaxed', p.className)} />

// ------------------------------------------------------------------ custom pickers
export type PickOption = { value: string; label: ReactNode; hint?: ReactNode; icon?: ReactNode }

/** Accessible custom dropdown: animated popover rendered in a portal (never clipped by modals or scroll areas),
 *  keyboard support (arrows, Home/End, Enter, Escape, type-ahead), flips upward near the bottom of the screen. */
export function Dropdown({ value, onChange, options, ariaLabel, className, size = 'md', disabled, menuWidth, align = 'start', trigger }: {
  value: string; onChange: (v: string) => void; options: PickOption[]; ariaLabel?: string; className?: string; size?: 'sm' | 'md';
  disabled?: boolean; menuWidth?: number; align?: 'start' | 'end'; trigger?: (o: { open: boolean; current?: PickOption }) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [pos, setPos] = useState<{ left: number; top: number; width: number; up: boolean }>({ left: 0, top: 0, width: 200, up: false })
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const id = useId()
  const current = options.find((o) => o.value === String(value))
  const place = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const width = Math.max(menuWidth || 0, r.width, 160)
    const up = window.innerHeight - r.bottom < Math.min(320, options.length * 40 + 16) && r.top > window.innerHeight - r.bottom
    const left = align === 'end' ? Math.max(8, r.right - width) : Math.min(r.left, window.innerWidth - width - 8)
    setPos({ left, top: up ? r.top - 6 : r.bottom + 6, width, up })
  }
  useLayoutEffect(() => { if (open) place() }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return
    setActive(Math.max(0, options.findIndex((o) => o.value === String(value))))
    const close = (e: MouseEvent) => { if (!btn.current?.contains(e.target as Node) && !list.current?.contains(e.target as Node)) setOpen(false) }
    const re = () => place()
    document.addEventListener('mousedown', close)
    window.addEventListener('resize', re)
    window.addEventListener('scroll', re, true)
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('resize', re); window.removeEventListener('scroll', re, true) }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }) }, [active, open])
  const pick = (i: number) => { const o = options[i]; if (o) onChange(o.value); setOpen(false); btn.current?.focus() }
  const onKey = (e: RKeyboardEvent) => {
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setOpen(true); return }
    if (!open) return
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active) }
    else if (e.key === 'Tab') setOpen(false)
    else if (e.key.length === 1) {
      const i = options.findIndex((o) => String(typeof o.label === 'string' ? o.label : o.value).toLowerCase().startsWith(e.key.toLowerCase()))
      if (i >= 0) setActive(i)
    }
  }
  return <>
    <button ref={btn} type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-label={ariaLabel}
      onClick={(e) => { e.preventDefault(); setOpen((o) => !o) }} onKeyDown={onKey}
      className={trigger ? className : cx('press group inline-flex w-full items-center justify-between gap-2 rounded-[10px] border bg-white text-left text-navy outline-none transition-[border-color,box-shadow]',
        size === 'sm' ? 'px-2.5 py-1.5 text-sm' : 'px-3 py-2 text-[15px]',
        open ? 'border-brand ring-4 ring-brand/15' : 'border-slate-200 hover:border-slate-300 focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/15',
        disabled && 'cursor-not-allowed opacity-50', className)}>
      {trigger ? trigger({ open, current }) : <>
        <span className="flex min-w-0 items-center gap-2 truncate">{current?.icon}<span className="truncate">{current?.label ?? '—'}</span></span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} className="flex shrink-0 text-slate-400"><ChevronDown size={16} /></motion.span>
      </>}
    </button>
    {createPortal(<AnimatePresence>
      {open && <motion.ul ref={list} id={id} role="listbox" aria-label={ariaLabel} tabIndex={-1}
        initial={{ opacity: 0, y: pos.up ? 6 : -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: pos.up ? 4 : -4, scale: 0.98, transition: { duration: 0.12 } }}
        transition={{ type: 'spring', stiffness: 520, damping: 34 }}
        style={{ position: 'fixed', left: pos.left, width: pos.width, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }), transformOrigin: pos.up ? 'bottom' : 'top' }}
        className="picker-menu z-[70] max-h-80 overflow-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_24px_60px_-20px_rgba(16,24,39,.35),0_2px_6px_rgba(16,24,39,.06)]">
        {options.map((o, i) => { const sel = o.value === String(value)
          return <li key={o.value} role="option" aria-selected={sel} data-i={i} onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)}
            className={cx('relative flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-navy', sel && 'font-semibold')}>
            {i === active && <motion.span layoutId={`hl-${id}`} className="absolute inset-0 -z-0 rounded-xl bg-slate-100" transition={{ type: 'spring', stiffness: 700, damping: 45 }} />}
            <span className="relative flex min-w-0 flex-1 items-center gap-2.5">{o.icon}<span className="min-w-0 flex-1"><span className="block truncate">{o.label}</span>{o.hint && <span className="block truncate text-xs font-normal text-slate-500">{o.hint}</span>}</span></span>
            <span className="relative w-4 shrink-0 text-brand">{sel && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex"><Check size={16} /></motion.span>}</span>
          </li> })}
      </motion.ul>}
    </AnimatePresence>, document.body)}
  </>
}

/** Drop-in replacement for <select>: same props (value, onChange(e.target.value), <option> children). */
export function Select({ value, onChange, children, className, disabled, ...rest }: { value?: string | number; onChange?: (e: { target: { value: string } }) => void;
  children?: ReactNode; className?: string; disabled?: boolean; 'aria-label'?: string }) {
  const options: PickOption[] = []
  Children.forEach(children, (c) => {
    if (Array.isArray(c)) c.forEach(add); else add(c)
  })
  function add(c: unknown) {
    if (Array.isArray(c)) { c.forEach(add); return }
    if (isValidElement(c) && c.type === 'option') { const el = c as ReactElement<any>; options.push({ value: String(el.props.value ?? ''), label: el.props.children }) }
  }
  return <Dropdown value={String(value ?? '')} options={options} disabled={disabled} ariaLabel={rest['aria-label']}
    className={cx(className?.includes('!w-auto') ? 'min-w-[9rem]' : '', className?.replace('!w-auto', '!w-auto') || '')} onChange={(v) => onChange?.({ target: { value: v } })} />
}

/** Animated switch used instead of plain checkboxes. onChange gets { target: { checked } } like an input. */
export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange?: (e: { target: { checked: boolean } }) => void; disabled?: boolean; label?: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
    onClick={(e) => { e.preventDefault(); onChange?.({ target: { checked: !checked } }) }}
    className={cx('press relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-300',
      checked ? 'bg-brand' : 'bg-slate-300', disabled && 'cursor-not-allowed opacity-50')}>
    <motion.span layout transition={{ type: 'spring', stiffness: 700, damping: 35 }}
      className={cx('block h-[18px] w-[18px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.25)]', checked && 'ml-auto')} />
  </button>
}

/** Segmented control (pill that slides between options). */
export function Segmented({ value, onChange, options, size = 'md' }: { value: string; onChange: (v: string) => void; options: PickOption[]; size?: 'sm' | 'md' }) {
  const id = useId()
  return <div role="radiogroup" className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
    {options.map((o) => { const on = o.value === value
      return <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.value)}
        className={cx('press relative flex items-center gap-1.5 rounded-lg font-medium transition-colors', size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm', on ? 'text-navy' : 'text-slate-500 hover:text-navy')}>
        {on && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-lg bg-white shadow-sm" transition={{ type: 'spring', stiffness: 550, damping: 38 }} />}
        <span className="relative flex items-center gap-1.5">{o.icon}{o.label}</span></button> })}
  </div>
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-[20px] border border-slate-200/80 bg-white shadow-card transition-shadow', className)}>{children}</div>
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
    <div><h1 className="font-display text-3xl leading-tight text-navy sm:text-4xl">{title}</h1>{sub && <p className="mt-2 max-w-2xl text-slate-600">{sub}</p>}</div>
    {action}
  </div>
}
