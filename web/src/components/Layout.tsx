import { ReactNode, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { FileText, Globe, Home, LayoutTemplate, LogOut, Mail, Menu, Monitor, Moon, Settings, Shield, Star, Sun, User, X } from 'lucide-react'
import { LANGS, Lang, detectLang, useT } from '../i18n'
import { useApp } from '../lib/app'
import { backButton, inTelegram } from '../lib/telegram'
import { useTheme } from '../lib/theme'
import { Logo } from './Logo'
import { Button, L, cx, useBase } from './ui'

const EASE = [0.16, 1, 0.3, 1] as const

export function LangSelect({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useT()
  return <label className="inline-flex items-center gap-1.5 text-sm text-slate-600">
    <Globe size={16} aria-hidden />
    <span className="sr-only">{t('lang.label')}</span>
    <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t('lang.label')}
      className={cx('cursor-pointer rounded-lg border-0 bg-transparent py-1 pr-6 font-medium text-navy focus:ring-2 focus:ring-brand/30', compact && 'text-xs')}>
      {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
    </select>
  </label>
}

/** Light → dark → match device. The icon rotates/crossfades between states. */
export function ThemeToggle() {
  const { t } = useT()
  const { choice, cycle } = useTheme()
  const Icon = choice === 'light' ? Sun : choice === 'dark' ? Moon : Monitor
  const label = t(choice === 'light' ? 'theme.light' : choice === 'dark' ? 'theme.dark' : 'theme.system')
  return <button onClick={cycle} className="press relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl text-slate-600 hover:bg-slate-100"
    aria-label={`${t('theme.label')}: ${label}`} title={`${t('theme.label')}: ${label}`}>
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={choice} initial={{ rotate: -90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }}
        exit={{ rotate: 90, scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} className="flex">
        <Icon size={18} />
      </motion.span>
    </AnimatePresence>
  </button>
}

/** Automatic language suggestion (browser / Telegram language) shown until the user picks one. */
function LangSuggest() {
  const { lang, setLang, t, chosen } = useT()
  const suggested = detectLang()
  if (chosen || suggested === lang) return null
  const label = LANGS.find((l) => l.code === suggested)!.label
  return <div className="bg-brand-50 px-4 py-2 text-center text-sm text-navy">
    {t('lang.suggest', { lang: label })} <button className="ml-2 font-semibold text-brand underline" onClick={() => setLang(suggested)}>{t('lang.switch')}</button>
    <button className="ml-3 text-slate-500" onClick={() => setLang(lang)} aria-label="dismiss">×</button>
  </div>
}

function Header() {
  const { t } = useT()
  const { me, logout } = useApp()
  const { dark } = useTheme()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const links = [['/templates', t('nav.templates')], ['/examples', t('nav.examples')], ['/pricing', t('nav.pricing')],
    ...(me ? [['/dashboard', t('nav.myCvs')], ['/letters', t('nav.letters')]] : [])] as [string, string][]
  return <header className={cx('glass sticky top-0 z-40 border-b transition-[box-shadow,border-color] duration-300',
    scrolled ? 'border-slate-200/70 shadow-[0_8px_30px_-12px_rgba(16,24,39,.25)]' : 'border-transparent')}>
    <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
      <L to="/" className="shrink-0"><Logo dark={dark} /></L>
      <nav className="ml-4 hidden items-center gap-1 md:flex">
        {links.map(([to, label]) => {
          const active = loc.pathname.startsWith(to)
          return <L key={to} to={to} className={cx('relative rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:text-brand', active ? 'text-brand' : 'text-slate-700')}>
            {label}
            {active && <motion.span layoutId="nav-underline" className="absolute inset-x-3 -bottom-[1px] h-0.5 rounded-full bg-brand" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          </L>
        })}
      </nav>
      <div className="ml-auto flex items-center gap-1.5">
        <div className="hidden sm:block"><LangSelect /></div>
        <ThemeToggle />
        {me ? <>
          {(me.role === 'admin' || me.role === 'support') && <L to="/admin" className="press hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:block" title={t('nav.admin')}><Shield size={18} /></L>}
          <L to="/account" className="press hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-navy hover:bg-slate-100 md:flex">
            <User size={16} />{me.premium && <Star size={14} className="text-gold" fill="#C7A66A" />}{t('nav.account')}
          </L>
        </> : <L to="/login" className="press hidden rounded-lg px-3 py-2 text-sm font-medium text-navy hover:bg-slate-100 sm:block">{t('nav.login')}</L>}
        <Button size="sm" className="hidden sm:inline-flex" onClick={() => nav('/editor')}>{t('nav.createCv')}</Button>
        <button className="press rounded-lg p-2 md:hidden" onClick={() => setOpen(!open)} aria-label={t('nav.menu')} aria-expanded={open}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={open ? 'x' : 'm'} className="flex" initial={{ opacity: 0, rotate: -45 }} animate={{ opacity: 1, rotate: 0 }} exit={{ opacity: 0, rotate: 45 }} transition={{ duration: 0.18 }}>
              {open ? <X /> : <Menu />}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
    </div>
    <AnimatePresence>
      {open && <motion.div key="menu" className="overflow-hidden border-t border-slate-200 md:hidden"
        initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: EASE }}>
        <motion.div className="px-4 pb-4" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.035 } } }}>
          {[...links, ['/quality', t('nav.quality')], ['/faq', t('nav.faq')]].map(([to, label]) =>
            <motion.div key={to} variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}>
              <L to={to} className="block border-b border-slate-100 py-3 font-medium text-navy">{label}</L></motion.div>)}
          {me ? <>
            <L to="/account" className="block border-b border-slate-100 py-3 font-medium text-navy">{t('nav.account')}</L>
            {(me.role === 'admin' || me.role === 'support') && <L to="/admin" className="block border-b border-slate-100 py-3 font-medium text-navy">{t('nav.admin')}</L>}
            <button className="block py-3 font-medium text-red-700" onClick={() => logout().then(() => nav('/'))}>{t('nav.logout')}</button>
          </> : <L to="/login" className="block py-3 font-medium text-navy">{t('nav.login')}</L>}
          <div className="mt-3 flex items-center justify-between"><LangSelect /><Button size="sm" onClick={() => nav('/editor')}>{t('nav.createCv')}</Button></div>
        </motion.div>
      </motion.div>}
    </AnimatePresence>
  </header>
}

function Footer() {
  const { t } = useT()
  const { config } = useApp()
  return <footer className="footer-bg mt-16 bg-navy text-slate-300">
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
      <div><Logo dark /><p className="mt-3 text-sm text-slate-400">{t('brand.tagline')}</p><p className="text-sm text-slate-400">{t('brand.supporting')}</p></div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        {[['/templates', t('nav.templates')], ['/examples', t('nav.examples')], ['/pricing', t('nav.pricing')], ['/quality', t('nav.quality')],
          ['/faq', t('nav.faq')], ['/contact', t('footer.contact')], ['/terms', t('footer.terms')], ['/privacy', t('footer.privacy')],
          ['/terms#refunds', t('footer.refund')]].map(([to, l]) => <L key={to} to={to} className="transition-colors hover:text-white">{l}</L>)}
      </div>
      <div className="text-sm">
        <LangSelectDark />
        {config?.telegram_mini_app_url && <a href={config.telegram_mini_app_url} className="press mt-4 inline-block rounded-lg bg-white/10 px-3 py-2 font-medium text-white hover:bg-white/15">{t('footer.telegram')}</a>}
        <p className="mt-6 text-slate-500">© {new Date().getFullYear()} NexCV. {t('footer.rights')}</p>
      </div>
    </div>
  </footer>
}

function LangSelectDark() {
  const { lang, setLang } = useT()
  return <div className="relative flex gap-1 rounded-xl bg-white/5 p-1">{LANGS.map((l) => <button key={l.code} onClick={() => setLang(l.code)}
    className={cx('press relative z-10 rounded-lg px-3 py-1.5 transition-colors', lang === l.code ? 'text-navy' : 'text-white hover:text-white/80')}>
    {lang === l.code && <motion.span layoutId="footer-lang" className="absolute inset-0 -z-10 rounded-lg bg-[#F8FAFC]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
    <span className={lang === l.code ? 'text-[#101827]' : ''}>{l.label}</span></button>)}</div>
}

/** Mini App shell: compact header, Telegram BackButton, bottom tab bar with a sliding indicator, safe areas. */
function TgShell({ children }: { children: ReactNode }) {
  const { t } = useT()
  const { dark } = useTheme()
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => backButton(loc.pathname === '/tg' || loc.pathname === '/tg/' ? null : () => nav(-1)), [loc.pathname, nav])
  const tabs = [['/tg', Home, t('tg.home')], ['/tg/dashboard', FileText, t('nav.myCvs')], ['/tg/templates', LayoutTemplate, t('nav.templates')],
    ['/tg/letters', Mail, t('nav.letters')], ['/tg/account', Settings, t('nav.account')]] as const
  return <div className="min-h-screen bg-soft" style={{ paddingTop: 'var(--tg-safe-top, 0px)', paddingBottom: 'calc(68px + var(--tg-safe-bottom, 0px))' }}>
    <div className="flex items-center justify-between px-4 py-2"><Logo size={24} dark={dark} /><div className="flex items-center gap-1"><ThemeToggle /><LangSelect compact /></div></div>
    <PageEnter>{children}</PageEnter>
    <nav className="glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200" style={{ paddingBottom: 'var(--tg-safe-bottom, 0px)' }}>
      {tabs.map(([to, Icon, label]) => {
        const active = to === '/tg' ? loc.pathname === '/tg' : loc.pathname.startsWith(to)
        return <button key={to} onClick={() => nav(to)} className={cx('press relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors', active ? 'text-brand' : 'text-slate-500')}>
          {active && <motion.span layoutId="tg-tab" className="absolute inset-x-3 top-1 bottom-1 -z-10 rounded-xl bg-brand-50" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <Icon size={20} />{label}</button>
      })}
    </nav>
  </div>
}

/** Every page fades and rises in (pages mount fresh on navigation). */
function PageEnter({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return <motion.main key={pathname} className="flex-1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, ease: EASE }}>{children}</motion.main>
}

export function Layout({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const base = useBase()
  if (base === '/tg' || inTelegram()) return <TgShell>{children}</TgShell>
  return <div className="flex min-h-screen flex-col bg-soft">
    <LangSuggest />
    <Header />
    <PageEnter>{children}</PageEnter>
    {!bare && <Footer />}
  </div>
}

export function LogoutButton() {
  const { t } = useT()
  const { logout } = useApp()
  const nav = useNavigate()
  return <Button variant="secondary" onClick={() => logout().then(() => nav('/'))}><LogOut size={16} />{t('nav.logout')}</Button>
}
