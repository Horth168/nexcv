import { ReactNode, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FileText, Globe, Home, LayoutTemplate, LogOut, Mail, Menu, Settings, Shield, Star, User, X } from 'lucide-react'
import { LANGS, Lang, detectLang, useT } from '../i18n'
import { useApp } from '../lib/app'
import { backButton, inTelegram } from '../lib/telegram'
import { Logo } from './Logo'
import { Button, L, cx, useBase } from './ui'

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
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])
  const links = [['/templates', t('nav.templates')], ['/examples', t('nav.examples')], ['/pricing', t('nav.pricing')],
    ...(me ? [['/dashboard', t('nav.myCvs')], ['/letters', t('nav.letters')]] : [])] as [string, string][]
  return <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur">
    <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
      <L to="/" className="shrink-0"><Logo /></L>
      <nav className="ml-4 hidden items-center gap-1 md:flex">
        {links.map(([to, label]) => <L key={to} to={to} className={cx('rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100', loc.pathname.startsWith(to) ? 'text-brand' : 'text-slate-700')}>{label}</L>)}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <div className="hidden sm:block"><LangSelect /></div>
        {me ? <>
          {(me.role === 'admin' || me.role === 'support') && <L to="/admin" className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:block" title={t('nav.admin')}><Shield size={18} /></L>}
          <L to="/account" className="hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-navy hover:bg-slate-100 md:flex">
            <User size={16} />{me.premium && <Star size={14} className="text-gold" fill="#C7A66A" />}{t('nav.account')}
          </L>
        </> : <>
          <L to="/login" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-navy hover:bg-slate-100 sm:block">{t('nav.login')}</L>
        </>}
        <Button size="sm" className="hidden sm:inline-flex" onClick={() => nav('/editor')}>{t('nav.createCv')}</Button>
        <button className="rounded-lg p-2 md:hidden" onClick={() => setOpen(!open)} aria-label={t('nav.menu')}>{open ? <X /> : <Menu />}</button>
      </div>
    </div>
    {open && <div className="border-t border-slate-200 bg-white px-4 pb-4 md:hidden">
      {[...links, ['/quality', t('nav.quality')], ['/faq', t('nav.faq')]].map(([to, label]) => <L key={to} to={to} className="block border-b border-slate-100 py-3 font-medium text-navy">{label}</L>)}
      {me ? <>
        <L to="/account" className="block border-b border-slate-100 py-3 font-medium text-navy">{t('nav.account')}</L>
        {(me.role === 'admin' || me.role === 'support') && <L to="/admin" className="block border-b border-slate-100 py-3 font-medium text-navy">{t('nav.admin')}</L>}
        <button className="block py-3 font-medium text-red-700" onClick={() => logout().then(() => nav('/'))}>{t('nav.logout')}</button>
      </> : <L to="/login" className="block py-3 font-medium text-navy">{t('nav.login')}</L>}
      <div className="mt-3 flex items-center justify-between"><LangSelect /><Button size="sm" onClick={() => nav('/editor')}>{t('nav.createCv')}</Button></div>
    </div>}
  </header>
}

function Footer() {
  const { t } = useT()
  const { config } = useApp()
  return <footer className="mt-16 bg-navy text-slate-300">
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
      <div><Logo dark /><p className="mt-3 text-sm text-slate-400">{t('brand.tagline')}</p><p className="text-sm text-slate-400">{t('brand.supporting')}</p></div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        {[['/templates', t('nav.templates')], ['/examples', t('nav.examples')], ['/pricing', t('nav.pricing')], ['/quality', t('nav.quality')],
          ['/faq', t('nav.faq')], ['/contact', t('footer.contact')], ['/terms', t('footer.terms')], ['/privacy', t('footer.privacy')],
          ['/terms#refunds', t('footer.refund')]].map(([to, l]) => <L key={to} to={to} className="hover:text-white">{l}</L>)}
      </div>
      <div className="text-sm">
        <LangSelectDark />
        {config?.telegram_mini_app_url && <a href={config.telegram_mini_app_url} className="mt-4 inline-block rounded-lg bg-white/10 px-3 py-2 font-medium text-white hover:bg-white/15">{t('footer.telegram')}</a>}
        <p className="mt-6 text-slate-500">© {new Date().getFullYear()} NexCV. {t('footer.rights')}</p>
      </div>
    </div>
  </footer>
}

function LangSelectDark() {
  const { lang, setLang } = useT()
  return <div className="flex gap-2">{LANGS.map((l) => <button key={l.code} onClick={() => setLang(l.code)}
    className={cx('rounded-lg px-3 py-1.5', lang === l.code ? 'bg-white text-navy' : 'bg-white/10 text-white hover:bg-white/15')}>{l.label}</button>)}</div>
}

/** Mini App shell: compact header, Telegram BackButton, bottom tab bar, safe areas. */
function TgShell({ children }: { children: ReactNode }) {
  const { t } = useT()
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => backButton(loc.pathname === '/tg' || loc.pathname === '/tg/' ? null : () => nav(-1)), [loc.pathname, nav])
  const tabs = [['/tg', Home, t('tg.home')], ['/tg/dashboard', FileText, t('nav.myCvs')], ['/tg/templates', LayoutTemplate, t('nav.templates')],
    ['/tg/letters', Mail, t('nav.letters')], ['/tg/account', Settings, t('nav.account')]] as const
  return <div className="min-h-screen bg-soft" style={{ paddingTop: 'var(--tg-safe-top, 0px)', paddingBottom: 'calc(64px + var(--tg-safe-bottom, 0px))' }}>
    <div className="flex items-center justify-between px-4 py-2"><Logo size={24} /><LangSelect compact /></div>
    <main>{children}</main>
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white" style={{ paddingBottom: 'var(--tg-safe-bottom, 0px)' }}>
      {tabs.map(([to, Icon, label]) => {
        const active = to === '/tg' ? loc.pathname === '/tg' : loc.pathname.startsWith(to)
        return <button key={to} onClick={() => nav(to)} className={cx('flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium', active ? 'text-brand' : 'text-slate-500')}>
          <Icon size={20} />{label}</button>
      })}
    </nav>
  </div>
}

export function Layout({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const base = useBase()
  if (base === '/tg' || inTelegram()) return <TgShell>{children}</TgShell>
  return <div className="flex min-h-screen flex-col bg-soft">
    <LangSuggest />
    <Header />
    <main className="flex-1">{children}</main>
    {!bare && <Footer />}
  </div>
}

export function LogoutButton() {
  const { t } = useT()
  const { logout } = useApp()
  const nav = useNavigate()
  return <Button variant="secondary" onClick={() => logout().then(() => nav('/'))}><LogOut size={16} />{t('nav.logout')}</Button>
}
