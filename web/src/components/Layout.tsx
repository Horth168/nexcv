import { ReactNode, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, FileText, Globe, Home, LayoutTemplate, LogOut, Mail, Menu, Monitor, Moon, Settings, Shield, Star, Sun, User, X } from 'lucide-react'
import { LANGS, Lang, detectLang, useT } from '../i18n'
import { useApp } from '../lib/app'
import { backButton, inTelegram } from '../lib/telegram'
import { ThemeChoice, useTheme } from '../lib/theme'
import { Logo } from './Logo'
import { Button, Dropdown, L, cx, useBase } from './ui'

const EASE = [0.16, 1, 0.3, 1] as const
const LANG_META: Record<Lang, { short: string; english: string }> = {
  km: { short: 'ខ្មែរ', english: 'Khmer' }, en: { short: 'EN', english: 'English' }, zh: { short: '中文', english: 'Chinese' },
}

/** Language picker: globe + short code; menu shows native names with English hints. */
export function LangSelect({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useT()
  return <Dropdown value={lang} onChange={(v) => setLang(v as Lang)} ariaLabel={t('lang.label')} menuWidth={190} align="end"
    options={LANGS.map((l) => ({ value: l.code, label: l.label, hint: LANG_META[l.code].english,
      icon: <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-bold text-navy">{LANG_META[l.code].short}</span> }))}
    className={cx('press flex items-center gap-1.5 rounded-xl font-medium text-navy transition-colors hover:bg-slate-100', compact ? 'h-9 px-2 text-xs' : 'h-9 px-2.5 text-sm')}
    trigger={({ open }) => <>
      <Globe size={16} className={cx('transition-transform duration-500', open && 'rotate-180')} />
      <span>{LANG_META[lang].short}</span>
    </>} />
}

/** Theme picker: the button always shows the CURRENT appearance (sun or moon); the menu offers Light, Dark, Match device. */
export function ThemeToggle() {
  const { t } = useT()
  const { choice, dark, setChoice } = useTheme()
  const opts: { value: ThemeChoice; label: string; icon: ReactNode }[] = [
    { value: 'light', label: t('theme.light'), icon: <Sun size={16} /> },
    { value: 'dark', label: t('theme.dark'), icon: <Moon size={16} /> },
    { value: 'system', label: t('theme.system'), icon: <Monitor size={16} /> },
  ]
  return <Dropdown value={choice} onChange={(v) => setChoice(v as ThemeChoice)} ariaLabel={t('theme.label')} options={opts} menuWidth={200} align="end"
    className="press relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl text-navy transition-colors hover:bg-slate-100"
    trigger={() => <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={dark ? 'moon' : 'sun'} className="flex" initial={{ y: 18, rotate: -60, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }}
        exit={{ y: -18, rotate: 60, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 26 }}>
        {dark ? <Moon size={18} /> : <Sun size={18} />}
      </motion.span>
    </AnimatePresence>} />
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

/** Floating capsule navigation. */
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
    const on = () => setScrolled(window.scrollY > 12)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const links = [['/templates', t('nav.templates')], ['/examples', t('nav.examples')], ['/pricing', t('nav.pricing')],
    ...(me ? [['/dashboard', t('nav.myCvs')], ['/letters', t('nav.letters')]] : [])] as [string, string][]
  return <header className="sticky top-0 z-40 px-3 pt-3">
    <motion.div className={cx('capsule mx-auto max-w-6xl rounded-[22px] border transition-[box-shadow,border-color] duration-500',
      scrolled ? 'border-slate-200 shadow-float' : 'hairline border-slate-200/70')} layout>
      <div className="flex h-14 items-center gap-2 pl-4 pr-2">
        <L to="/" className="shrink-0"><Logo dark={dark} size={26} /></L>
        <nav className="relative ml-6 hidden items-center md:flex">
          {links.map(([to, label]) => {
            const active = loc.pathname.startsWith(to)
            return <L key={to} to={to} className={cx('relative rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors', active ? 'text-navy' : 'text-slate-500 hover:text-navy')}>
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-0 rounded-xl bg-slate-100" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <span className="relative">{label}</span>
            </L>
          })}
        </nav>
        <div className="ml-auto flex items-center gap-0.5">
          <LangSelect compact />
          <ThemeToggle />
          <span className="mx-1 hidden h-5 w-px bg-slate-200 md:block" />
          {me ? <>
            {(me.role === 'admin' || me.role === 'support') && <L to="/admin" className="press hidden h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 md:flex" title={t('nav.admin')}><Shield size={17} /></L>}
            <L to="/account" className="press hidden items-center gap-1.5 rounded-xl px-2.5 py-2 text-[13.5px] font-medium text-navy hover:bg-slate-100 md:flex">
              <User size={16} />{me.premium && <Star size={13} className="text-gold" fill="#C7A66A" />}{t('nav.account')}
            </L>
          </> : <L to="/login" className="press hidden rounded-xl px-3 py-2 text-[13.5px] font-medium text-navy hover:bg-slate-100 md:block">{t('nav.login')}</L>}
          <Button size="sm" className="ml-1 hidden !rounded-[14px] md:inline-flex" onClick={() => nav('/editor')}>{t('nav.createCv')}<ArrowUpRight size={15} /></Button>
          <button className="press flex h-9 w-9 items-center justify-center rounded-xl md:hidden" onClick={() => setOpen(!open)} aria-label={t('nav.menu')} aria-expanded={open}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={open ? 'x' : 'm'} className="flex" initial={{ opacity: 0, rotate: -45 }} animate={{ opacity: 1, rotate: 0 }} exit={{ opacity: 0, rotate: 45 }} transition={{ duration: 0.18 }}>
                {open ? <X size={20} /> : <Menu size={20} />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && <motion.div key="menu" className="overflow-hidden md:hidden"
          initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.32, ease: EASE }}>
          <motion.div className="px-3 pb-3" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.035, delayChildren: 0.05 } } }}>
            {[...links, ['/quality', t('nav.quality')], ['/faq', t('nav.faq')], ...(me ? [['/account', t('nav.account')]] : [['/login', t('nav.login')]]),
              ...(me && (me.role === 'admin' || me.role === 'support') ? [['/admin', t('nav.admin')]] : [])].map(([to, label]) =>
              <motion.div key={to} variants={{ hidden: { opacity: 0, y: -6 }, show: { opacity: 1, y: 0 } }}>
                <L to={to} className="flex items-center justify-between rounded-xl px-3 py-3 font-medium text-navy hover:bg-slate-100">{label}<ArrowUpRight size={16} className="text-slate-400" /></L>
              </motion.div>)}
            <motion.div variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }} className="mt-2 flex gap-2 px-1">
              <Button className="flex-1" onClick={() => nav('/editor')}>{t('nav.createCv')}</Button>
              {me && <Button variant="secondary" onClick={() => logout().then(() => nav('/'))}><LogOut size={16} /></Button>}
            </motion.div>
          </motion.div>
        </motion.div>}
      </AnimatePresence>
    </motion.div>
  </header>
}

function Footer() {
  const { t } = useT()
  const { config } = useApp()
  const cols: [string, [string, string][]][] = [
    [t('nav.templates'), [['/templates', t('nav.templates')], ['/examples', t('nav.examples')], ['/quality', t('nav.quality')], ['/pricing', t('nav.pricing')]]],
    [t('legal.contactTitle'), [['/faq', t('nav.faq')], ['/contact', t('footer.contact')], ['/terms', t('footer.terms')], ['/privacy', t('footer.privacy')], ['/terms#refunds', t('footer.refund')]]],
  ]
  const quick: [string, string][] = [['/templates', t('nav.templates')], ['/pricing', t('nav.pricing')], ['/faq', t('nav.faq')],
    ['/contact', t('footer.contact')], ['/terms', t('footer.terms')], ['/privacy', t('footer.privacy')]]
  return <footer className="mt-20 border-t border-slate-200 bg-white md:mt-24">
    {/* phones: one compact block — brand, the key links, settings, copyright */}
    <div className="px-5 py-8 md:hidden">
      <div className="flex items-center justify-between gap-3">
        <FooterLogo />
        <div className="flex items-center gap-0.5"><LangSelect compact /><ThemeToggle /></div>
      </div>
      <p className="mt-3 text-sm text-slate-500">{t('brand.tagline')}</p>
      <nav className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {quick.map(([to, l]) => <L key={to} to={to} className="text-slate-600 hover:text-brand">{l}</L>)}
      </nav>
      <p className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-400">© {new Date().getFullYear()} NexCV · {t('footer.rights')}</p>
    </div>
    {/* tablets and computers: full columns */}
    <div className="mx-auto hidden max-w-6xl gap-10 px-5 py-14 md:grid md:grid-cols-[1.4fr_1fr_1fr_1fr]">
      <div>
        <FooterLogo />
        <p className="mt-4 max-w-xs font-display text-xl leading-snug text-navy">{t('brand.tagline')}</p>
        <p className="mt-2 max-w-xs text-sm text-slate-500">{t('brand.supporting')}</p>
      </div>
      {cols.map(([head, items]) => <div key={head}>
        <div className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{head}</div>
        <ul className="space-y-2 text-sm">{items.map(([to, l]) => <li key={to}><L to={to} className="text-slate-600 transition-colors hover:text-brand">{l}</L></li>)}</ul>
      </div>)}
      <div>
        <div className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{t('lang.label')}</div>
        <div className="flex flex-wrap items-center gap-2"><LangSelect /><ThemeToggle /></div>
        {config?.telegram_mini_app_url && <a href={config.telegram_mini_app_url} className="press mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-navy hover:border-brand hover:text-brand">{t('footer.telegram')}<ArrowUpRight size={14} /></a>}
      </div>
    </div>
    <div className="hidden overflow-hidden border-t border-slate-200 md:block">
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-2 px-5 pt-6">
        <p className="pb-6 text-xs text-slate-400">© {new Date().getFullYear()} NexCV. {t('footer.rights')}</p>
        <span aria-hidden className="select-none font-display text-[clamp(4rem,14vw,10rem)] leading-[0.8] text-slate-100">NexCV</span>
      </div>
    </div>
  </footer>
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
    <div className="flex items-center justify-between px-4 py-2"><Logo size={24} dark={dark} /><div className="flex items-center gap-0.5"><LangSelect compact /><ThemeToggle /></div></div>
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

function FooterLogo() { const { dark } = useTheme(); return <Logo size={28} dark={dark} /> }
