// FAQ, Terms (incl. refund policy), Privacy, Contact — all translated through the central dictionaries/settings.
import { ReactNode, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { Mail, Send } from 'lucide-react'
import { Layout } from '../components/Layout'
import { Card, PageTitle, cx } from '../components/ui'
import { fmtMoney, useT } from '../i18n'
import { useApp } from '../lib/app'

export function Faq() {
  const { t, lang } = useT()
  const { config } = useApp()
  const custom = (config?.faq?.items || []) as { q: Record<string, string>; a: Record<string, string> }[]
  const items = custom.length ? custom.map((x) => [x.q[lang] || x.q.en, x.a[lang] || x.a.en]) :
    [1, 2, 3, 4, 5, 6].map((n) => [t(`faq.q${n}` as any), t(`faq.a${n}` as any, { price: config ? fmtMoney(config.pricing.usd_cents, 'USD') : '$1.99' })])
  return <div className="divide-y divide-slate-200 border-y border-slate-200">{items.map(([q, a]) => <FaqItem key={q} q={q} a={a} />)}</div>
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return <div>
    <button className="flex w-full items-center justify-between gap-4 py-5 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
      <span className="text-[17px] font-medium text-navy">{q}</span>
      <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors', open ? 'border-brand bg-brand text-white' : 'border-slate-200 text-slate-500')}><Plus size={16} /></motion.span>
    </button>
    <AnimatePresence initial={false}>{open && <motion.div key="a" className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}><p className="max-w-2xl pb-5 text-slate-500">{a}</p></motion.div>}</AnimatePresence>
  </div>
}

export function FaqPage() {
  const { t } = useT()
  return <Layout><div className="mx-auto max-w-3xl px-4 py-10"><PageTitle title={t('faq.title')} /><Faq /></div></Layout>
}

// Legal texts are long-form documents. They are provided in all three languages; the English version prevails.
const LEGAL: Record<string, Record<string, [string, string][]>> = {
  terms: {
    en: [
      ['1. The service', 'NexCV lets you create, store, export and privately share CVs and cover letters on the website and in Telegram. You are responsible for the accuracy of the content you create. NexCV examples are samples and must be edited so they describe your real experience.'],
      ['2. Accounts', 'You can use NexCV as a guest; guest documents are stored only on your device. Accounts must be used by one person. Keep your password safe. You may delete your account at any time from Account settings.'],
      ['3. Premium', 'Premium is a one-time purchase that gives lifetime access to all premium templates and watermark-free PDF exports for your account. It is not a subscription. On the website it is paid with ABA PayWay / KHQR; inside Telegram it is paid with Telegram Stars. Premium is activated only after the payment provider confirms the payment.'],
      ['4. Refunds', 'If Premium does not work for you, contact support within 14 days of purchase with your payment reference. Telegram Stars refunds are processed through Telegram; ABA refunds are returned to the original account. A refund removes Premium from the account. Duplicate payments are always refunded.'],
      ['5. Acceptable use', 'Do not upload unlawful content, impersonate others, attempt to access other users’ documents or interfere with the service.'],
      ['6. Liability', 'NexCV is provided “as is”. The CV quality score is guidance only and does not guarantee interviews, employment or ATS results.'],
      ['7. Changes', 'We may update these terms; material changes will be announced on the website.'],
    ],
    km: [
      ['១. សេវាកម្ម', 'NexCV អនុញ្ញាតឱ្យអ្នកបង្កើត រក្សាទុក ទាញយក និងចែករំលែក CV និងលិខិតអមពាក្យជាឯកជន លើគេហទំព័រ និងក្នុង Telegram។ អ្នកទទួលខុសត្រូវចំពោះភាពត្រឹមត្រូវនៃខ្លឹមសារដែលអ្នកបង្កើត។ ឧទាហរណ៍របស់ NexCV គឺជាគំរូ ហើយត្រូវកែឱ្យពិពណ៌នាបទពិសោធន៍ពិតរបស់អ្នក។'],
      ['២. គណនី', 'អ្នកអាចប្រើ NexCV ជាភ្ញៀវ ដែលឯកសាររក្សាទុកតែលើឧបករណ៍របស់អ្នក។ គណនីត្រូវប្រើដោយមនុស្សម្នាក់។ សូមរក្សាពាក្យសម្ងាត់ឱ្យមានសុវត្ថិភាព។ អ្នកអាចលុបគណនីបានគ្រប់ពេលពីការកំណត់គណនី។'],
      ['៣. Premium', 'Premium គឺជាការទិញតែម្តង ដែលផ្តល់សិទ្ធិប្រើគំរូ Premium ទាំងអស់ និងការទាញយក PDF គ្មានស្លាកសញ្ញាទឹកមួយជីវិត។ មិនមែនជាការជាវប្រចាំទេ។ លើគេហទំព័របង់តាម ABA PayWay / KHQR ហើយក្នុង Telegram បង់តាម Telegram Stars។ Premium បើកដំណើរការតែបន្ទាប់ពីអ្នកផ្តល់សេវាបង់ប្រាក់បញ្ជាក់ប៉ុណ្ណោះ។'],
      ['៤. ការសងប្រាក់វិញ', 'ប្រសិនបើ Premium មិនដំណើរការសម្រាប់អ្នក សូមទាក់ទងផ្នែកជំនួយក្នុងរយៈពេល ១៤ ថ្ងៃបន្ទាប់ពីទិញ ជាមួយលេខយោងការបង់ប្រាក់។ ការសងប្រាក់ Telegram Stars ធ្វើតាមរយៈ Telegram ហើយការសងប្រាក់ ABA នឹងផ្ទេរទៅគណនីដើមវិញ។ ការសងប្រាក់វិញនឹងដក Premium ចេញពីគណនី។ ការបង់ប្រាក់ស្ទួនតែងតែត្រូវបានសងវិញ។'],
      ['៥. ការប្រើប្រាស់ត្រឹមត្រូវ', 'កុំផ្ទុកខ្លឹមសារខុសច្បាប់ ក្លែងខ្លួនជាអ្នកដទៃ ព្យាយាមចូលមើលឯកសាររបស់អ្នកប្រើប្រាស់ផ្សេង ឬរំខានដល់សេវាកម្ម។'],
      ['៦. ការទទួលខុសត្រូវ', 'NexCV ត្រូវបានផ្តល់ជូន “តាមស្ថានភាពជាក់ស្តែង”។ ពិន្ទុគុណភាព CV គ្រាន់តែជាការណែនាំ ហើយមិនធានាការសម្ភាសន៍ ការងារ ឬលទ្ធផល ATS ទេ។'],
      ['៧. ការផ្លាស់ប្តូរ', 'យើងអាចធ្វើបច្ចុប្បន្នភាពលក្ខខណ្ឌទាំងនេះ ហើយការផ្លាស់ប្តូរសំខាន់ៗនឹងត្រូវប្រកាសលើគេហទំព័រ។'],
    ],
    zh: [
      ['1. 服务', 'NexCV 让你在网站和 Telegram 中创建、保存、导出并私密分享简历和求职信。你对所创建内容的准确性负责。NexCV 的示例仅供参考，必须修改为你的真实经历。'],
      ['2. 账户', '你可以以访客身份使用 NexCV，访客文档仅保存在你的设备上。每个账户仅限一人使用。请妥善保管密码。你可以随时在账户设置中删除账户。'],
      ['3. 高级版', '高级版为一次性购买，账户可终身使用全部高级模板和无水印 PDF 导出。不是订阅。网站上通过 ABA PayWay / KHQR 支付；Telegram 内通过 Telegram Stars 支付。只有在支付服务商确认付款后才会激活高级版。'],
      ['4. 退款', '如高级版无法满足你的需求，请在购买后 14 天内凭付款编号联系客服。Telegram Stars 退款通过 Telegram 处理；ABA 退款退回原账户。退款后将移除账户的高级版。重复付款一律退款。'],
      ['5. 合理使用', '请勿上传违法内容、冒充他人、试图访问其他用户的文档或干扰服务。'],
      ['6. 责任', 'NexCV 按“现状”提供。简历质量评分仅供参考，不保证获得面试、工作或通过 ATS。'],
      ['7. 变更', '我们可能更新本条款，重大变更将在网站上公布。'],
    ],
  },
  privacy: {
    en: [
      ['What we store', 'Account details (name, email, language), your CVs and cover letters, profile photos you upload, payment records (amount, status, provider reference — never card or bank details) and linked Telegram ID.'],
      ['How we use it', 'Only to provide NexCV: saving and syncing your documents, generating PDFs, activating Premium and sending important account messages. We never sell your data.'],
      ['Analytics', 'We count anonymous events (for example “PDF downloaded”, template used, language). We never record the text of your CV for analytics.'],
      ['AI and third parties', 'NexCV does not send your CV content to AI services. If optional AI features are added later, they will require your explicit consent each time.'],
      ['Sharing', 'Your documents are private. Share links are created only by you, use random unguessable tokens, can be password protected, expire and can be revoked at any time. Shared pages are marked “noindex”.'],
      ['Your rights', 'You can download all your data (JSON) and delete your account, CVs and share links at any time from Account settings.'],
      ['Security', 'Passwords are hashed, connections are encrypted, Telegram sign-in is cryptographically verified and payments are confirmed server-to-server with the provider.'],
    ],
    km: [
      ['អ្វីដែលយើងរក្សាទុក', 'ព័ត៌មានគណនី (ឈ្មោះ អ៊ីមែល ភាសា) CV និងលិខិតអមពាក្យរបស់អ្នក រូបថតដែលអ្នកផ្ទុក កំណត់ត្រាការបង់ប្រាក់ (ចំនួន ស្ថានភាព លេខយោង — មិនដែលរក្សាព័ត៌មានកាត ឬគណនីធនាគារទេ) និងលេខសម្គាល់ Telegram ដែលបានភ្ជាប់។'],
      ['របៀបដែលយើងប្រើ', 'សម្រាប់ផ្តល់សេវា NexCV ប៉ុណ្ណោះ៖ រក្សាទុក និងធ្វើសមកាលកម្មឯកសារ បង្កើត PDF បើក Premium និងផ្ញើសារសំខាន់ៗអំពីគណនី។ យើងមិនលក់ទិន្នន័យរបស់អ្នកឡើយ។'],
      ['ការវិភាគ', 'យើងរាប់ព្រឹត្តិការណ៍អនាមិក (ឧ. “បានទាញយក PDF” គំរូដែលបានប្រើ ភាសា)។ យើងមិនកត់ត្រាអត្ថបទ CV របស់អ្នកសម្រាប់ការវិភាគទេ។'],
      ['AI និងភាគីទីបី', 'NexCV មិនផ្ញើខ្លឹមសារ CV របស់អ្នកទៅសេវា AI ទេ។ ប្រសិនបើមានមុខងារ AI ជាជម្រើសនៅពេលក្រោយ វានឹងត្រូវការការយល់ព្រមច្បាស់លាស់ពីអ្នករាល់ពេល។'],
      ['ការចែករំលែក', 'ឯកសាររបស់អ្នកជាឯកជន។ តំណចែករំលែកត្រូវបានបង្កើតដោយអ្នកតែប៉ុណ្ណោះ ប្រើកូដចៃដន្យដែលមិនអាចទាយបាន អាចការពារដោយពាក្យសម្ងាត់ មានកាលកំណត់ និងអាចដកហូតបានគ្រប់ពេល។'],
      ['សិទ្ធិរបស់អ្នក', 'អ្នកអាចទាញយកទិន្នន័យទាំងអស់ (JSON) និងលុបគណនី CV និងតំណចែករំលែកបានគ្រប់ពេលពីការកំណត់គណនី។'],
      ['សុវត្ថិភាព', 'ពាក្យសម្ងាត់ត្រូវបានបំប្លែង (hash) ការតភ្ជាប់ត្រូវបានអ៊ិនគ្រីប ការចូលតាម Telegram ត្រូវបានផ្ទៀងផ្ទាត់ដោយគ្រីបតូក្រាហ្វី ហើយការបង់ប្រាក់ត្រូវបានបញ្ជាក់ដោយផ្ទាល់ជាមួយអ្នកផ្តល់សេវា។'],
    ],
    zh: [
      ['我们保存什么', '账户信息（姓名、邮箱、语言）、你的简历和求职信、你上传的照片、付款记录（金额、状态、服务商编号 — 从不保存银行卡或银行账户信息）以及关联的 Telegram ID。'],
      ['如何使用', '仅用于提供 NexCV 服务：保存和同步文档、生成 PDF、激活高级版以及发送重要账户消息。我们绝不出售你的数据。'],
      ['数据分析', '我们只统计匿名事件（例如“下载 PDF”、使用的模板、语言），从不为分析目的记录你的简历内容。'],
      ['AI 与第三方', 'NexCV 不会将你的简历内容发送给 AI 服务。如果以后增加可选的 AI 功能，每次都需要你的明确同意。'],
      ['分享', '你的文档是私密的。分享链接仅由你创建，使用无法猜测的随机令牌，可设置密码和有效期，并可随时撤销。分享页面设置为不被搜索引擎收录。'],
      ['你的权利', '你可以随时在账户设置中下载全部数据（JSON）并删除账户、简历和分享链接。'],
      ['安全', '密码经过哈希处理，连接全程加密，Telegram 登录经过密码学验证，付款通过服务商服务器端确认。'],
    ],
  },
}

function Legal({ kind, title }: { kind: 'terms' | 'privacy'; title: ReactNode }) {
  const { t, lang } = useT()
  return <Layout><div className="mx-auto max-w-3xl px-4 py-10">
    <PageTitle title={title} sub={t('legal.updated', { date: '2026-11-29' })} />
    <Card className="space-y-5 p-6">{LEGAL[kind][lang].map(([h, p], i) =>
      <section key={h} id={kind === 'terms' && i === 3 ? 'refunds' : undefined}><h2 className="font-semibold text-navy">{h}</h2><p className="mt-1 text-slate-600">{p}</p></section>)}</Card>
  </div></Layout>
}
export const Terms = () => { const { t } = useT(); return <Legal kind="terms" title={t('legal.termsTitle')} /> }
export const Privacy = () => { const { t } = useT(); return <Legal kind="privacy" title={t('legal.privacyTitle')} /> }

export function Contact() {
  const { t } = useT()
  const { config } = useApp()
  const s = config?.support
  return <Layout><div className="mx-auto max-w-2xl px-4 py-10"><PageTitle title={t('legal.contactTitle')} sub={t('legal.contactText')} />
    <Card className="space-y-3 p-6">
      {s?.email && <a href={`mailto:${s.email}`} className="flex items-center gap-3 font-medium text-navy"><Mail className="text-brand" />{t('legal.contactEmail')}: {s.email}</a>}
      {s?.telegram && <a href={`https://t.me/${s.telegram.replace('@', '')}`} className="flex items-center gap-3 font-medium text-navy"><Send className="text-brand" />{t('legal.contactTelegram')}: @{s.telegram.replace('@', '')}</a>}
    </Card></div></Layout>
}
