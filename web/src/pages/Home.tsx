import { useEffect } from 'react'
import { ArrowRight, Check, FileCheck2, FileText, Languages, Layers, Lock, Mail, Send } from 'lucide-react'
import { Layout } from '../components/Layout'
import { TemplateCard, useTemplates } from '../components/Templates'
import { Button, L, useGo } from '../components/ui'
import { useT } from '../i18n'
import { track } from '../lib/analytics'
import { Faq } from './Info'
import { PricingCards } from './Pricing'

export default function Home() {
  const { t } = useT()
  const go = useGo()
  const tpls = useTemplates()
  useEffect(() => track('visit'), [])
  const free = tpls.filter((x) => !x.is_premium).slice(0, 4)
  const premium = tpls.filter((x) => x.is_premium).slice(0, 4)
  const features = [[Languages, 'home.f1'], [FileCheck2, 'home.f2'], [Mail, 'home.f3'], [Send, 'home.f4'], [Layers, 'home.f5'], [Lock, 'home.f6']] as const
  return <Layout>
    {/* hero */}
    <section className="relative overflow-hidden bg-navy text-white">
      <div className="absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-brand/25 blur-3xl" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold">{t('brand.tagline')}</p>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">{t('home.headline')}</h1>
          <p className="mt-4 max-w-xl text-lg text-slate-300">{t('home.sub')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" onClick={() => go('/editor')}>{t('home.cta')}<ArrowRight size={18} /></Button>
            <Button size="lg" variant="secondary" onClick={() => go('/templates')}>{t('home.ctaTemplates')}</Button>
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-slate-400"><Check size={16} className="text-success" />{t('home.noSignup')}</p>
        </div>
        <div className="relative hidden h-[420px] md:block" aria-hidden>
          {tpls.slice(0, 3).map((x, i) => <img key={x.id} src={x.preview_url} alt="" className="absolute w-60 rounded-lg shadow-2xl ring-1 ring-white/10"
            style={{ left: `${i * 26}%`, top: `${[40, 0, 60][i]}px`, transform: `rotate(${[-6, 0, 6][i]}deg)`, zIndex: i === 1 ? 2 : 1 }} />)}
        </div>
      </div>
    </section>

    {/* how it works */}
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h2 className="text-center text-2xl font-bold text-navy sm:text-3xl">{t('home.howTitle')}</h2>
      <div className="mt-10 grid gap-6 sm:grid-cols-3">
        {[1, 2, 3].map((n) => <div key={n} className="rounded-2xl bg-white p-6 shadow-card">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 font-bold text-brand">{n}</span>
          <h3 className="mt-4 font-semibold text-navy">{t(`home.how${n}` as any)}</h3>
          <p className="mt-1 text-sm text-slate-600">{t(`home.how${n}t` as any)}</p>
        </div>)}
      </div>
    </section>

    {/* templates */}
    {[[free, 'home.freeTitle', 'home.freeSub'], [premium, 'home.premiumTitle', 'home.premiumSub']].map(([list, title, sub]) =>
      <section key={title as string} className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div><h2 className="text-2xl font-bold text-navy">{t(title as any)}</h2><p className="text-slate-600">{t(sub as any)}</p></div>
          <L to="/templates" className="text-sm font-semibold text-brand">{t('nav.templates')} →</L>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {(list as typeof tpls).map((x) => <TemplateCard key={x.id} tpl={x} onPick={() => go(`/editor?template=${x.id}`)} />)}
        </div>
      </section>)}

    {/* features */}
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h2 className="text-center text-2xl font-bold text-navy sm:text-3xl">{t('home.featuresTitle')}</h2>
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([Icon, k]) => <div key={k} className="rounded-2xl bg-white p-6 shadow-card">
          <Icon className="text-brand" /><h3 className="mt-3 font-semibold text-navy">{t(k)}</h3><p className="mt-1 text-sm text-slate-600">{t(`${k}t` as any)}</p>
        </div>)}
      </div>
    </section>

    <section className="mx-auto max-w-4xl px-4 py-8"><h2 className="mb-6 text-center text-2xl font-bold text-navy">{t('home.pricingTitle')}</h2><PricingCards /></section>
    <section className="mx-auto max-w-3xl px-4 py-12"><h2 className="mb-6 text-center text-2xl font-bold text-navy">{t('home.faqTitle')}</h2><Faq /></section>
    <section className="mx-auto max-w-6xl px-4 pb-4">
      <div className="flex flex-col items-center gap-4 rounded-3xl bg-navy px-6 py-12 text-center text-white">
        <FileText className="text-gold" size={32} /><h2 className="text-2xl font-bold">{t('brand.supporting')}</h2>
        <Button size="lg" onClick={() => go('/editor')}>{t('home.cta')}<ArrowRight size={18} /></Button>
      </div>
    </section>
  </Layout>
}
