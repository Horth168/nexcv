import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react'
import { ArrowRight, ArrowUpRight, Check, Crown, FileCheck2, Languages, Layers, Link2, Lock, Mail, Plus, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react'
import { Layout } from '../components/Layout'
import { TemplateCard, previewSrc, useTemplates } from '../components/Templates'
import { Button, L, Reveal, cx, useGo } from '../components/ui'
import { fmtMoney, useT } from '../i18n'
import { useApp } from '../lib/app'
import { track } from '../lib/analytics'
import { Faq } from './Info'
import { PricingCards } from './Pricing'

const EASE = [0.16, 1, 0.3, 1] as const
const SIGNATURE = ['meridian', 'apex', 'aurum', 'cobalt', 'monochrome', 'contour', 'lumen']
const SHOWCASE = ['meridian', 'lumen', 'apex', 'aurum', 'contour']

/** Headline: refined sans display; the last two words are set in brand blue with a soft underline sweep. */
function Headline({ text }: { text: string }) {
  const words = text.split(' ')
  const split = words.length > 3 ? words.length - 2 : words.length
  return <h1 className="font-display text-[2.15rem] leading-[1.08] text-navy sm:text-5xl lg:text-[3.6rem]">
    {words.map((w, i) => <motion.span key={i} className={cx('mr-[0.22em] inline-block', i >= split && 'bg-gradient-to-r from-brand to-[#6E95F2] bg-clip-text text-transparent')}
      initial={{ opacity: 0, y: 28, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.8, delay: 0.1 + i * 0.07, ease: EASE }}>{w}</motion.span>)}
  </h1>
}

/** The hero "product window": a mini editor whose preview cycles through real templates. */
function ProductWindow() {
  const tpls = useTemplates()
  const { t } = useT()
  const shots = SHOWCASE.map((id) => tpls.find((x) => x.id === id)).filter(Boolean) as typeof tpls
  const [i, setI] = useState(0)
  useEffect(() => {
    if (shots.length < 2) return
    const id = window.setInterval(() => setI((n) => (n + 1) % shots.length), 2800)
    return () => window.clearInterval(id)
  }, [shots.length])
  const cur = shots[i]
  return <motion.div className="relative mx-auto w-full max-w-[560px]" initial={{ opacity: 0, y: 40, rotateX: 8 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
    transition={{ duration: 1, delay: 0.35, ease: EASE }} style={{ perspective: 1200 }}>
    <div className="overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-float">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
        <span className="ml-3 flex-1 truncate rounded-lg bg-slate-100 px-3 py-1 text-[11px] text-slate-500">nexcv · editor</span>
      </div>
      <div className="grid grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-3 border-r border-slate-200 p-4">
          {[0.9, 0.6, 0.75].map((w, k) => <div key={k}>
            <div className="mb-1.5 h-2 w-14 rounded bg-slate-200" />
            <div className="relative h-7 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              <motion.div className="absolute inset-y-2 left-2 rounded bg-slate-300" initial={{ width: 0 }} animate={{ width: `${w * 80}%` }}
                transition={{ duration: 1.2, delay: 0.9 + k * 0.5, ease: EASE }} />
            </div>
          </div>)}
          <div className="rounded-xl border border-dashed border-slate-300 p-2.5">
            <div className="mb-2 h-2 w-20 rounded bg-slate-200" />
            {[1, 2, 3].map((k) => <div key={k} className="mb-1.5 flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-brand" /><div className="h-1.5 rounded bg-slate-200" style={{ width: `${90 - k * 15}%` }} /></div>)}
          </div>
          <div className="flex gap-1.5">{['ខ្មែរ', 'EN', '中文'].map((l, k) => <span key={l} className={cx('rounded-md px-2 py-1 text-[10px] font-semibold', k === 0 ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600')}>{l}</span>)}</div>
        </div>
        <div className="relative aspect-[210/260] overflow-hidden bg-slate-100">
          <AnimatePresence mode="popLayout">
            {cur && <motion.img key={cur.id} src={previewSrc(cur)} alt="" className="absolute inset-0 h-full w-full object-cover object-top"
              initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9, ease: EASE }} />}
          </AnimatePresence>
          {cur && <motion.span key={`n-${cur.id}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="absolute bottom-2 left-2 rounded-full bg-navy/85 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">{cur.name}</motion.span>}
        </div>
      </div>
    </div>
    {/* floating chips */}
    <motion.div className="float absolute -left-6 top-24 hidden rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-float sm:block" style={{ animationDelay: '-1s' }}
      initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.1, duration: 0.7, ease: EASE }}>
      <div className="flex items-center gap-2.5">
        <svg viewBox="0 0 36 36" className="h-10 w-10 -rotate-90"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#E2E8F0" strokeWidth="3.5" />
          <motion.circle cx="18" cy="18" r="15.9" fill="none" stroke="#15966A" strokeWidth="3.5" strokeLinecap="round" pathLength={100} strokeDasharray="100 100"
            initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 8 }} transition={{ delay: 1.3, duration: 1.4, ease: EASE }} /></svg>
        <div><div className="text-[10px] uppercase tracking-wider text-slate-400">{t('ql.score')}</div><div className="text-base font-bold text-navy">92<span className="text-xs text-slate-400">/100</span></div></div>
      </div>
    </motion.div>
    <motion.div className="float absolute -right-4 -top-4 hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-success shadow-float sm:flex"
      style={{ animationDelay: '-3s' }} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.5, type: 'spring', stiffness: 300, damping: 18 }}>
      <Check size={14} />{t('save.saved')}</motion.div>
    <motion.div className="float absolute -bottom-5 right-8 hidden items-center gap-2 rounded-2xl bg-navy px-3.5 py-2.5 text-xs text-white shadow-float sm:flex" style={{ animationDelay: '-5s' }}
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.7, duration: 0.7, ease: EASE }}>
      <Crown size={14} className="text-gold" /><span className="font-semibold">PDF</span><span className="text-white/60">A4 · Khmer · 中文</span></motion.div>
  </motion.div>
}

function Bento() {
  const { t } = useT()
  const tile = 'lift group relative overflow-hidden rounded-[24px] border border-slate-200 bg-white p-5 sm:p-6'
  const head = (Icon: any, k: string) => <>
    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-brand transition-transform duration-500 group-hover:rotate-[-8deg]"><Icon size={19} /></span>
    <h3 className="mt-4 text-lg font-semibold text-navy">{t(k as any)}</h3><p className="mt-1 text-sm text-slate-500">{t(`${k}t` as any)}</p></>
  return <div className="grid auto-rows-[minmax(200px,auto)] grid-cols-1 gap-4 md:grid-cols-6 [&>*]:min-w-0">
    <Reveal className="md:col-span-4"><div className={cx(tile, 'h-full')}>{head(Languages, 'home.f1')}
      <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-2 font-display text-3xl text-navy sm:text-5xl">
        {['ខ្មែរ', 'English', '中文'].map((w, k) => <motion.span key={w} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          transition={{ delay: 0.15 + k * 0.12, duration: 0.7, ease: EASE }} className={k === 1 ? 'text-brand' : ''}>{w}</motion.span>)}
      </div></div></Reveal>
    <Reveal className="md:col-span-2" delay={0.08}><div className={cx(tile, 'h-full')}>{head(FileCheck2, 'home.f2')}
      <div className="mt-5 flex items-center gap-3">
        <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#E2E8F0" strokeWidth="3" />
          <motion.circle cx="18" cy="18" r="15.9" fill="none" stroke="#356AE6" strokeWidth="3" strokeLinecap="round" pathLength={100} strokeDasharray="100 100"
            initial={{ strokeDashoffset: 100 }} whileInView={{ strokeDashoffset: 14 }} viewport={{ once: true }} transition={{ duration: 1.4, ease: EASE }} /></svg>
        <span className="num font-display text-4xl text-navy">86</span></div></div></Reveal>
    <Reveal className="md:col-span-2" delay={0.05}><div className={cx(tile, 'h-full')}>{head(Mail, 'home.f3')}
      <div className="absolute -bottom-6 -right-6 h-28 w-24 rotate-6 rounded-xl border border-slate-200 bg-slate-50 transition-transform duration-500 group-hover:rotate-0" />
      <div className="absolute -bottom-8 right-12 h-28 w-24 -rotate-6 rounded-xl border border-slate-200 bg-white shadow-card transition-transform duration-500 group-hover:-rotate-12" /></div></Reveal>
    <Reveal className="md:col-span-2" delay={0.1}><div className={cx(tile, 'h-full')}>{head(RefreshCw, 'home.f4')}
      <div className="mt-5 flex items-center gap-3 text-slate-400">
        <span className="flex h-12 w-16 items-center justify-center rounded-lg border border-slate-200 text-[10px]">WEB</span>
        <motion.span animate={{ x: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}><ArrowRight size={16} className="text-brand" /></motion.span>
        <span className="flex h-12 w-8 items-center justify-center rounded-lg border border-slate-200"><Smartphone size={14} /></span>
      </div></div></Reveal>
    <Reveal className="md:col-span-2" delay={0.15}><div className={cx(tile, 'h-full')}>{head(Lock, 'home.f6')}
      <div className="mt-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500"><Link2 size={14} className="text-brand" />nexcv/s/••••••••<Lock size={12} className="ml-auto" /></div></div></Reveal>
    <Reveal className="md:col-span-6" delay={0.05}><div className={cx(tile, 'flex min-w-0 flex-col gap-6 md:flex-row md:items-center')}>
      <div className="md:w-1/3">{head(Layers, 'home.f5')}</div>
      <div className="grid min-w-0 flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Accountant', 'ledger'], ['Marketing', 'aurora'], ['International', 'atlas'], ['Graduate', 'graduate']].map(([n], k) =>
          <motion.div key={n} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: k * 0.08, duration: 0.6, ease: EASE }}
            className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 h-1.5 w-10 rounded bg-brand/60" /><div className="truncate text-xs font-semibold text-navy">{n} CV</div>
            {[70, 50, 60].map((w) => <div key={w} className="mt-1.5 h-1.5 rounded bg-slate-200" style={{ width: `${w}%` }} />)}
          </motion.div>)}
      </div></div></Reveal>
  </div>
}

export default function Home() {
  const { t } = useT()
  const { config } = useApp()
  const go = useGo()
  const tpls = useTemplates()
  useEffect(() => track('visit'), [])
  const signature = SIGNATURE.map((id) => tpls.find((x) => x.id === id)).filter(Boolean) as typeof tpls
  const free = tpls.filter((x) => !x.is_premium).slice(0, 4)
  const { scrollYProgress } = useScroll()
  const progress = useTransform(scrollYProgress, [0, 1], [0, 1])
  const price = config ? fmtMoney(config.pricing.usd_cents, 'USD') : '$1.99'

  return <Layout>
    <motion.div className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-brand" style={{ scaleX: progress }} aria-hidden />

    {/* ------------------------------------------------ hero */}
    <section className="relative -mt-[68px] overflow-hidden pt-[68px]">
      <div className="paper-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute left-1/2 top-[-10%] h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-brand/10 blur-[110px]" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-20 [&>*]:min-w-0">
        <div>
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-card">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-60" /><span className="relative h-2 w-2 rounded-full bg-gold" /></span>
            {t('brand.tagline')}</motion.div>
          <Headline text={t('home.headline')} />
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55, duration: 0.7 }} className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">{t('home.sub')}</motion.p>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.6, ease: EASE }} className="mt-9 flex flex-wrap gap-3">
            <Button size="lg" className="group" onClick={() => go('/editor')}>{t('home.cta')}<ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" /></Button>
            <Button size="lg" variant="secondary" onClick={() => go('/templates')}>{t('home.ctaTemplates')}</Button>
          </motion.div>
          <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
            {[t('home.noSignup'), `${tpls.length || 29}+ ${t('home.statTemplates')}`, `${price} · ${t('home.statPrice')}`].map((x) =>
              <li key={x} className="flex items-center gap-1.5"><Check size={15} className="text-success" />{x}</li>)}
          </motion.ul>
        </div>
        <ProductWindow />
      </div>
    </section>

    {/* ------------------------------------------------ how it works (editorial numbers) */}
    <section className="border-y border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl md:grid-cols-3">
        {[1, 2, 3].map((n) => <Reveal key={n} delay={n * 0.08} className={cx('px-6 py-10', n > 1 && 'border-t border-slate-200 md:border-l md:border-t-0')}>
          <div className="num font-display text-5xl text-brand/80">0{n}</div>
          <h3 className="mt-3 text-lg font-semibold text-navy">{t(`home.how${n}` as any)}</h3>
          <p className="mt-1 text-sm text-slate-500">{t(`home.how${n}t` as any)}</p>
        </Reveal>)}
      </div>
    </section>

    {/* ------------------------------------------------ signature premium collection */}
    {signature.length > 0 && <section className="mx-auto max-w-6xl px-5 pt-24">
      <div className="grid gap-10 lg:grid-cols-[0.8fr_2fr] [&>*]:min-w-0">
        <Reveal>
          <div className="lg:sticky lg:top-28">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/50 px-3 py-1 text-xs font-semibold text-[#8A6A2E]"><Crown size={12} />{t('tpl.premium')}</span>
            <h2 className="mt-4 font-display text-3xl leading-tight text-navy sm:text-4xl">{t('home.signature')}</h2>
            <p className="mt-3 text-slate-500">{t('home.signatureSub')}</p>
            <L to="/templates" className="mt-6 inline-flex items-center gap-1.5 font-semibold text-brand">{t('nav.templates')}<ArrowUpRight size={16} /></L>
          </div>
        </Reveal>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*]:min-w-0">
          {signature.map((x, i) => <Reveal key={x.id} delay={(i % 3) * 0.07} className={i % 3 === 1 ? 'sm:translate-y-8' : ''}>
            <TemplateCard tpl={x} onPick={() => go(`/editor?template=${x.id}`)} /></Reveal>)}
        </div>
      </div>
    </section>}

    {/* ------------------------------------------------ bento features */}
    <section className="mx-auto max-w-6xl px-5 pt-20 sm:pt-32">
      <Reveal><h2 className="mb-10 max-w-2xl font-display text-3xl leading-tight text-navy sm:text-4xl">{t('home.featuresTitle')}</h2></Reveal>
      <Bento />
    </section>

    {/* ------------------------------------------------ free templates */}
    <section className="mx-auto max-w-6xl px-5 pt-24">
      <Reveal><div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="font-display text-3xl text-navy">{t('home.freeTitle')}</h2><p className="text-slate-500">{t('home.freeSub')}</p></div>
        <L to="/templates" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">{t('nav.templates')}<ArrowUpRight size={15} /></L>
      </div></Reveal>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 [&>*]:min-w-0">
        {free.map((x, i) => <Reveal key={x.id} delay={i * 0.06}><TemplateCard tpl={x} onPick={() => go(`/editor?template=${x.id}`)} /></Reveal>)}
      </div>
    </section>

    {/* ------------------------------------------------ pricing */}
    <section className="mx-auto max-w-4xl px-5 pt-20 sm:pt-32">
      <Reveal><h2 className="mb-3 text-center font-display text-3xl text-navy sm:text-4xl">{t('price.title')}</h2>
        <p className="mb-10 text-center text-slate-500">{t('price.sub')}</p><PricingCards /></Reveal>
    </section>

    {/* ------------------------------------------------ FAQ */}
    <section className="mx-auto grid max-w-6xl gap-10 px-5 pt-24 sm:pt-32 lg:grid-cols-[0.8fr_1.6fr] [&>*]:min-w-0">
      <Reveal><h2 className="font-display text-3xl leading-tight text-navy sm:text-4xl">{t('home.faqTitle')}</h2>
        <L to="/contact" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand">{t('footer.contact')}<ArrowUpRight size={15} /></L></Reveal>
      <Reveal delay={0.08}><Faq /></Reveal>
    </section>

    {/* ------------------------------------------------ closing statement */}
    <section className="mx-auto max-w-6xl px-5 pt-20 sm:pt-32">
      <Reveal>
        <div className="relative overflow-hidden rounded-[32px] border border-slate-200 bg-white px-6 py-20 text-center">
          <div className="paper-grid pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative">
            <h2 className="mx-auto max-w-3xl font-display text-3xl leading-tight text-navy sm:text-5xl">{t('brand.supporting')}</h2>
            <p className="mx-auto mt-5 max-w-md text-balance text-sm text-slate-500"><ShieldCheck size={16} className="-mt-0.5 mr-1.5 inline-block align-middle text-success" />{t('home.trust')}</p>
            <Button size="lg" className="group mt-8" onClick={() => go('/editor')}><Plus size={18} />{t('home.cta')}<ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></Button>
          </div>
        </div>
      </Reveal>
    </section>
  </Layout>
}
