import { useEffect, useRef } from 'react'
import { animate, motion, useInView, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import { ArrowRight, Check, Crown, FileCheck2, FileText, Languages, Layers, Lock, Mail, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { Layout } from '../components/Layout'
import { TemplateCard, previewSrc, useTemplates } from '../components/Templates'
import { Button, L, Reveal, useGo } from '../components/ui'
import { useT } from '../i18n'
import { track } from '../lib/analytics'
import { Faq } from './Info'
import { PricingCards } from './Pricing'

const EASE = [0.16, 1, 0.3, 1] as const
const SIGNATURE = ['meridian', 'apex', 'aurum', 'cobalt', 'monochrome', 'contour', 'lumen']

function CountUp({ to, prefix = '', suffix = '' }: { to: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const mv = useMotionValue(0)
  useEffect(() => {
    if (!inView) return
    const c = animate(mv, to, { duration: 1.4, ease: EASE })
    const unsub = mv.on('change', (v) => { if (ref.current) ref.current.textContent = `${prefix}${Math.round(v)}${suffix}` })
    return () => { c.stop(); unsub() }
  }, [inView, to, mv, prefix, suffix])
  return <span ref={ref}>{prefix}0{suffix}</span>
}

function HeroCards() {
  const tpls = useTemplates()
  const picks = ['meridian', 'lumen', 'apex'].map((id) => tpls.find((x) => x.id === id)).filter(Boolean) as typeof tpls
  const shown = picks.length === 3 ? picks : tpls.slice(0, 3)
  // pointer parallax: cards tilt slightly toward the cursor (transform only)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-1, 1], [6, -6]), { stiffness: 120, damping: 18 })
  const ry = useSpring(useTransform(mx, [-1, 1], [-8, 8]), { stiffness: 120, damping: 18 })
  return <motion.div className="relative hidden h-[460px] [perspective:1200px] md:block" aria-hidden
    onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set(((e.clientX - r.left) / r.width) * 2 - 1); my.set(((e.clientY - r.top) / r.height) * 2 - 1) }}
    onPointerLeave={() => { mx.set(0); my.set(0) }}>
    <motion.div className="absolute inset-0" style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}>
      {shown.map((x, i) => <motion.img key={x.id} src={previewSrc(x)} alt="" className="float absolute w-56 rounded-xl shadow-2xl ring-1 ring-white/10 lg:w-60"
        style={{ left: `${[2, 30, 58][i]}%`, top: [60, 0, 80][i], zIndex: i === 1 ? 3 : 1, ['--r' as any]: `${[-7, 0, 7][i]}deg`, animationDelay: `${i * -2.3}s` }}
        initial={{ opacity: 0, y: 60, rotate: [-7, 0, 7][i] }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.25 + i * 0.12, ease: EASE }} />)}
    </motion.div>
  </motion.div>
}

export default function Home() {
  const { t } = useT()
  const go = useGo()
  const tpls = useTemplates()
  useEffect(() => track('visit'), [])
  const free = tpls.filter((x) => !x.is_premium).slice(0, 4)
  const signature = SIGNATURE.map((id) => tpls.find((x) => x.id === id)).filter(Boolean) as typeof tpls
  const features = [[Languages, 'home.f1'], [FileCheck2, 'home.f2'], [Mail, 'home.f3'], [Send, 'home.f4'], [Layers, 'home.f5'], [Lock, 'home.f6']] as const
  const { scrollY } = useScroll()
  const glowY = useTransform(scrollY, [0, 600], [0, 120])
  const words = t('home.headline').split(' ')

  return <Layout>
    {/* ------------------------------------------------ hero */}
    <section className="mesh relative overflow-hidden text-white">
      <motion.div style={{ y: glowY }} className="pointer-events-none absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full bg-brand/30 blur-3xl" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
        <div>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}
            className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold ring-1 ring-white/10">
            <Sparkles size={13} />{t('brand.tagline')}</motion.p>
          <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.4rem]">
            {words.map((w, i) => <motion.span key={i} className="mr-[0.25em] inline-block" initial={{ opacity: 0, y: 24, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.7, delay: 0.08 + i * 0.06, ease: EASE }}>{w}</motion.span>)}
          </h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.6 }} className="mt-5 max-w-xl text-lg text-slate-300">{t('home.sub')}</motion.p>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.62, duration: 0.6, ease: EASE }} className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" className="group shadow-lg shadow-brand/30" onClick={() => go('/editor')}>{t('home.cta')}<ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></Button>
            <Button size="lg" variant="secondary" onClick={() => go('/templates')}>{t('home.ctaTemplates')}</Button>
          </motion.div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="mt-5 flex items-center gap-2 text-sm text-slate-400">
            <Check size={16} className="text-success" />{t('home.noSignup')}</motion.p>
        </div>
        <HeroCards />
      </div>
      {/* stats strip */}
      <div className="relative border-t border-white/10 bg-white/[0.03]">
        <div className="mx-auto grid max-w-6xl grid-cols-3 gap-4 px-4 py-6 text-center">
          {[[<CountUp key="a" to={tpls.length || 29} suffix="+" />, 'home.statTemplates'], [<CountUp key="b" to={3} />, 'home.statLangs'],
            [<CountUp key="c" to={3} prefix="$" />, 'home.statPrice']].map(([v, k]) =>
            <div key={k as string}><div className="text-2xl font-extrabold sm:text-3xl">{v}</div><div className="text-xs text-slate-400 sm:text-sm">{t(k as any)}</div></div>)}
        </div>
      </div>
    </section>

    {/* ------------------------------------------------ template marquee */}
    {tpls.length > 0 && <div className="overflow-hidden border-b border-slate-200 bg-white py-6" aria-hidden>
      <div className="marquee flex w-max gap-4">
        {[...tpls, ...tpls].map((x, i) => <img key={i} src={previewSrc(x)} alt="" loading="lazy" className="h-40 w-auto rounded-lg shadow-card ring-1 ring-slate-200" />)}
      </div>
    </div>}

    {/* ------------------------------------------------ how it works */}
    <section className="mx-auto max-w-6xl px-4 py-20">
      <Reveal><h2 className="text-center text-2xl font-bold text-navy sm:text-3xl">{t('home.howTitle')}</h2></Reveal>
      <div className="relative mt-12 grid gap-6 sm:grid-cols-3">
        <motion.div className="absolute left-[16%] right-[16%] top-5 hidden h-0.5 origin-left bg-gradient-to-r from-brand/0 via-brand/40 to-brand/0 sm:block"
          initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.2, ease: EASE }} />
        {[1, 2, 3].map((n) => <Reveal key={n} delay={n * 0.12}>
          <div className="lift relative rounded-2xl bg-white p-6 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand font-bold text-white shadow-lg shadow-brand/30">{n}</span>
            <h3 className="mt-4 font-semibold text-navy">{t(`home.how${n}` as any)}</h3>
            <p className="mt-1 text-sm text-slate-600">{t(`home.how${n}t` as any)}</p>
          </div>
        </Reveal>)}
      </div>
    </section>

    {/* ------------------------------------------------ signature premium collection */}
    {signature.length > 0 && <section className="mx-auto max-w-6xl px-4 py-8">
      <Reveal>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-gold-50 px-2.5 py-1 text-xs font-semibold text-[#8A6A2E] ring-1 ring-gold/40"><Crown size={12} />{t('tpl.premium')}</span>
            <h2 className="text-2xl font-bold text-navy sm:text-3xl">{t('home.signature')}</h2>
            <p className="max-w-2xl text-slate-600">{t('home.signatureSub')}</p>
          </div>
          <L to="/templates" className="text-sm font-semibold text-brand">{t('nav.templates')} →</L>
        </div>
      </Reveal>
      <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none]">
        {signature.map((x, i) => <Reveal key={x.id} delay={i * 0.06} className="w-52 shrink-0 snap-start sm:w-60">
          <TemplateCard tpl={x} onPick={() => go(`/editor?template=${x.id}`)} />
        </Reveal>)}
      </div>
    </section>}

    {/* ------------------------------------------------ free templates */}
    <section className="mx-auto max-w-6xl px-4 py-10">
      <Reveal><div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div><h2 className="text-2xl font-bold text-navy">{t('home.freeTitle')}</h2><p className="text-slate-600">{t('home.freeSub')}</p></div>
        <L to="/templates" className="text-sm font-semibold text-brand">{t('nav.templates')} →</L>
      </div></Reveal>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {free.map((x, i) => <Reveal key={x.id} delay={i * 0.06}><TemplateCard tpl={x} onPick={() => go(`/editor?template=${x.id}`)} /></Reveal>)}
      </div>
    </section>

    {/* ------------------------------------------------ features */}
    <section className="mx-auto max-w-6xl px-4 py-20">
      <Reveal><h2 className="text-center text-2xl font-bold text-navy sm:text-3xl">{t('home.featuresTitle')}</h2></Reveal>
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([Icon, k], i) => <Reveal key={k} delay={(i % 3) * 0.08}>
          <div className="lift group h-full rounded-2xl bg-white p-6 shadow-card">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"><Icon size={22} /></span>
            <h3 className="mt-4 font-semibold text-navy">{t(k)}</h3><p className="mt-1 text-sm text-slate-600">{t(`${k}t` as any)}</p>
          </div>
        </Reveal>)}
      </div>
    </section>

    <section className="mx-auto max-w-4xl px-4 py-8"><Reveal><h2 className="mb-6 text-center text-2xl font-bold text-navy">{t('home.pricingTitle')}</h2><PricingCards /></Reveal></section>
    <section className="mx-auto max-w-3xl px-4 py-12"><Reveal><h2 className="mb-6 text-center text-2xl font-bold text-navy">{t('home.faqTitle')}</h2><Faq /></Reveal></section>
    <section className="mx-auto max-w-6xl px-4 pb-4">
      <Reveal>
        <div className="mesh relative flex flex-col items-center gap-4 overflow-hidden rounded-3xl px-6 py-14 text-center text-white">
          <FileText className="text-gold" size={32} />
          <h2 className="max-w-xl text-2xl font-bold sm:text-3xl">{t('brand.supporting')}</h2>
          <p className="flex items-center gap-2 text-sm text-slate-300"><ShieldCheck size={16} className="text-success" />{t('home.trust')}</p>
          <Button size="lg" className="group mt-2" onClick={() => go('/editor')}>{t('home.cta')}<ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></Button>
        </div>
      </Reveal>
    </section>
  </Layout>
}
