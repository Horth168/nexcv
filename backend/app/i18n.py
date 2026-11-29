"""Server-side translations: Telegram bot, emails, PDF section headings, notifications.

The website/Mini App UI strings live in web/src/i18n/{en,km,zh}.ts. Every key here exists in all three
languages (tests/test_i18n.py checks this). Use t(key, lang, **fmt).
"""
from app.config import settings
from app.utils import norm_lang

B = settings.BRAND_NAME

MESSAGES: dict[str, dict[str, str]] = {
    # ---------------------------------------------------------------- CV section headings (PDF)
    "sec.summary": {"en": "Profile", "km": "ប្រវត្តិរូបសង្ខេប", "zh": "个人简介"},
    "sec.experience": {"en": "Work Experience", "km": "បទពិសោធន៍ការងារ", "zh": "工作经历"},
    "sec.education": {"en": "Education", "km": "ការសិក្សា", "zh": "教育背景"},
    "sec.skills": {"en": "Skills", "km": "ជំនាញ", "zh": "技能"},
    "sec.languages": {"en": "Languages", "km": "ភាសា", "zh": "语言能力"},
    "sec.certifications": {"en": "Certifications", "km": "វិញ្ញាបនបត្រ", "zh": "证书"},
    "sec.awards": {"en": "Awards", "km": "ពានរង្វាន់", "zh": "奖项"},
    "sec.projects": {"en": "Projects", "km": "គម្រោង", "zh": "项目经历"},
    "sec.volunteer": {"en": "Volunteer Experience", "km": "បទពិសោធន៍ស្ម័គ្រចិត្ត", "zh": "志愿者经历"},
    "sec.references": {"en": "References", "km": "អ្នកធានា", "zh": "推荐人"},
    "sec.hobbies": {"en": "Interests", "km": "ចំណូលចិត្ត", "zh": "兴趣爱好"},
    "sec.contact": {"en": "Contact", "km": "ទំនាក់ទំនង", "zh": "联系方式"},
    "cv.present": {"en": "Present", "km": "បច្ចុប្បន្ន", "zh": "至今"},
    "cv.achievements": {"en": "Key achievements", "km": "សមិទ្ធផលសំខាន់ៗ", "zh": "主要成就"},
    "cv.references_on_request": {"en": "Available on request", "km": "អាចផ្តល់ជូនតាមការស្នើសុំ", "zh": "可应要求提供"},
    "watermark": {"en": f"Created with {B} — Upgrade to Premium", "km": f"បង្កើតដោយ {B} — ដំឡើងទៅ Premium",
                  "zh": f"由 {B} 创建 — 升级至高级版"},
    "letter.dear": {"en": "Dear {name},", "km": "ជូនចំពោះ {name}", "zh": "尊敬的{name}："},
    "letter.dear_default": {"en": "Dear Hiring Manager,", "km": "ជូនចំពោះ លោក/លោកស្រី អ្នកគ្រប់គ្រងជ្រើសរើសបុគ្គលិក",
                            "zh": "尊敬的招聘经理："},
    "letter.sincerely": {"en": "Sincerely,", "km": "ដោយក្តីគោរព", "zh": "此致敬礼"},
    "letter.re": {"en": "Application for {job}", "km": "ពាក្យស្នើសុំការងារ {job}", "zh": "应聘 {job}"},

    # ---------------------------------------------------------------- Telegram bot
    "bot.welcome": {
        "en": f"👋 Welcome to <b>{B}</b>!\n<i>Your Career. Your Next Move.</i>\n\nBuild a professional CV in Khmer, English or Chinese — right here in Telegram. Tap the button below to start.",
        "km": f"👋 សូមស្វាគមន៍មកកាន់ <b>{B}</b>!\n<i>អាជីពរបស់អ្នក។ ជំហានបន្ទាប់របស់អ្នក។</i>\n\nបង្កើត CV អាជីពជាភាសាខ្មែរ អង់គ្លេស ឬចិន — នៅក្នុង Telegram នេះផ្ទាល់។ ចុចប៊ូតុងខាងក្រោមដើម្បីចាប់ផ្តើម។",
        "zh": f"👋 欢迎使用 <b>{B}</b>！\n<i>你的职业，你的下一步。</i>\n\n直接在 Telegram 中用高棉语、英语或中文制作专业简历。点击下方按钮开始。"},
    "bot.choose_language": {"en": "🌐 Choose your language:", "km": "🌐 សូមជ្រើសរើសភាសា៖", "zh": "🌐 请选择语言："},
    "bot.language_set": {"en": "✅ Language set to English.", "km": "✅ បានកំណត់ភាសាជាភាសាខ្មែរ។", "zh": "✅ 语言已设置为中文。"},
    "bot.open_app": {"en": f"Open {B}", "km": f"បើក {B}", "zh": f"打开 {B}"},
    "bot.open_app_text": {"en": "Tap to open the CV builder:", "km": "ចុចដើម្បីបើកកម្មវិធីបង្កើត CV៖", "zh": "点击打开简历制作工具："},
    "bot.not_linked": {
        "en": "Your Telegram is not linked to a NexCV account yet. Open the app once — it signs you in automatically.",
        "km": "Telegram របស់អ្នកមិនទាន់ភ្ជាប់ជាមួយគណនី NexCV នៅឡើយទេ។ សូមបើកកម្មវិធីម្តង — វានឹងចូលដោយស្វ័យប្រវត្តិ។",
        "zh": "你的 Telegram 尚未关联 NexCV 账户。打开一次应用即可自动登录。"},
    "bot.account": {
        "en": "👤 <b>Your account</b>\nName: {name}\nEmail: {email}\nPlan: {plan}\nSaved CVs: {count}",
        "km": "👤 <b>គណនីរបស់អ្នក</b>\nឈ្មោះ៖ {name}\nអ៊ីមែល៖ {email}\nគម្រោង៖ {plan}\nCV ដែលបានរក្សាទុក៖ {count}",
        "zh": "👤 <b>你的账户</b>\n姓名：{name}\n邮箱：{email}\n方案：{plan}\n已保存简历：{count}"},
    "bot.plan_free": {"en": "Free", "km": "ឥតគិតថ្លៃ", "zh": "免费版"},
    "bot.plan_premium": {"en": "⭐ Premium (lifetime)", "km": "⭐ Premium (មួយជីវិត)", "zh": "⭐ 高级版（终身）"},
    "bot.no_email": {"en": "not added", "km": "មិនទាន់បញ្ចូល", "zh": "未添加"},
    "bot.cv_list": {"en": "📄 <b>Your CVs</b>\n{items}", "km": "📄 <b>CV របស់អ្នក</b>\n{items}", "zh": "📄 <b>你的简历</b>\n{items}"},
    "bot.cv_none": {"en": "You have no saved CVs yet. Open the app to create one.",
                    "km": "អ្នកមិនទាន់មាន CV ដែលបានរក្សាទុកនៅឡើយទេ។ សូមបើកកម្មវិធីដើម្បីបង្កើត។",
                    "zh": "你还没有保存的简历。打开应用创建一份吧。"},
    "bot.premium": {
        "en": "⭐ <b>NexCV Premium — lifetime</b>\n• All premium templates\n• Unlimited watermark-free PDF exports\n• One-time payment, no subscription\n\nPrice in Telegram: <b>{stars} ⭐ Stars</b>",
        "km": "⭐ <b>NexCV Premium — មួយជីវិត</b>\n• គំរូ Premium ទាំងអស់\n• ទាញយក PDF គ្មានស្លាកសញ្ញាទឹក មិនកំណត់\n• បង់តែម្តង គ្មានការជាវប្រចាំ\n\nតម្លៃក្នុង Telegram៖ <b>{stars} ⭐ Stars</b>",
        "zh": "⭐ <b>NexCV 高级版 — 终身</b>\n• 全部高级模板\n• 无限次无水印 PDF 导出\n• 一次性付款，无需订阅\n\nTelegram 内价格：<b>{stars} ⭐ Stars</b>"},
    "bot.premium_already": {"en": "⭐ You already have lifetime Premium. Thank you!", "km": "⭐ អ្នកមាន Premium មួយជីវិតរួចហើយ។ សូមអរគុណ!",
                            "zh": "⭐ 你已拥有终身高级版。谢谢！"},
    "bot.buy_button": {"en": "Pay {stars} ⭐", "km": "បង់ {stars} ⭐", "zh": "支付 {stars} ⭐"},
    "bot.invoice_title": {"en": "NexCV Premium (lifetime)", "km": "NexCV Premium (មួយជីវិត)", "zh": "NexCV 高级版（终身）"},
    "bot.invoice_desc": {"en": "All premium CV templates and unlimited watermark-free PDF exports. One-time payment.",
                         "km": "គំរូ CV Premium ទាំងអស់ និងការទាញយក PDF គ្មានស្លាកសញ្ញាទឹកមិនកំណត់។ បង់តែម្តង។",
                         "zh": "全部高级简历模板及无限次无水印 PDF 导出。一次性付款。"},
    "bot.payment_success": {
        "en": "🎉 Payment received. <b>Premium is now active</b> on your account — on the website and in Telegram.",
        "km": "🎉 បានទទួលការបង់ប្រាក់។ <b>Premium ត្រូវបានបើកដំណើរការ</b> លើគណនីរបស់អ្នក — ទាំងលើគេហទំព័រ និងក្នុង Telegram។",
        "zh": "🎉 已收到付款。<b>高级版已在你的账户激活</b> — 网站和 Telegram 均可使用。"},
    "bot.premium_activated": {"en": "⭐ Your NexCV Premium was activated.", "km": "⭐ NexCV Premium របស់អ្នកត្រូវបានបើកដំណើរការ។",
                              "zh": "⭐ 你的 NexCV 高级版已激活。"},
    "bot.refunded": {"en": "Your Premium payment was refunded and Premium was removed from your account.",
                     "km": "ការបង់ប្រាក់ Premium របស់អ្នកត្រូវបានសងវិញ ហើយ Premium ត្រូវបានដកចេញពីគណនី។",
                     "zh": "你的高级版付款已退款，高级版已从账户中移除。"},
    "bot.account_created": {"en": "✅ Your NexCV account is ready.", "km": "✅ គណនី NexCV របស់អ្នករួចរាល់ហើយ។", "zh": "✅ 你的 NexCV 账户已创建。"},
    "bot.security_event": {"en": "🔐 Security notice: {event}. If this wasn't you, change your password now.",
                           "km": "🔐 ការជូនដំណឹងសុវត្ថិភាព៖ {event}។ ប្រសិនបើមិនមែនជាអ្នកទេ សូមប្តូរពាក្យសម្ងាត់ឥឡូវនេះ។",
                           "zh": "🔐 安全提醒：{event}。如果不是你本人操作，请立即修改密码。"},
    "bot.help": {
        "en": "ℹ️ <b>How to use NexCV</b>\n1. Tap <b>Open NexCV</b>.\n2. Pick a template and fill in your details.\n3. Check your CV score, then download the PDF.\n\nCommands: /app /mycv /myaccount /premium /language /support /terms /privacy /paysupport",
        "km": "ℹ️ <b>របៀបប្រើ NexCV</b>\n1. ចុច <b>បើក NexCV</b>។\n2. ជ្រើសរើសគំរូ ហើយបំពេញព័ត៌មានរបស់អ្នក។\n3. ពិនិត្យពិន្ទុ CV រួចទាញយក PDF។\n\nពាក្យបញ្ជា៖ /app /mycv /myaccount /premium /language /support /terms /privacy /paysupport",
        "zh": "ℹ️ <b>如何使用 NexCV</b>\n1. 点击<b>打开 NexCV</b>。\n2. 选择模板并填写信息。\n3. 检查简历评分，然后下载 PDF。\n\n命令：/app /mycv /myaccount /premium /language /support /terms /privacy /paysupport"},
    "bot.support": {"en": "💬 Need help? Contact us: {contact}", "km": "💬 ត្រូវការជំនួយ? ទាក់ទងមកយើង៖ {contact}",
                    "zh": "💬 需要帮助？联系我们：{contact}"},
    "bot.paysupport": {
        "en": "💳 <b>Payment support</b>\nFor questions about a Telegram Stars payment, send us your issue here or contact {contact}. Include the date of the payment. Refunds follow our refund policy: {url}",
        "km": "💳 <b>ជំនួយការបង់ប្រាក់</b>\nសម្រាប់សំណួរអំពីការបង់ប្រាក់ Telegram Stars សូមផ្ញើបញ្ហារបស់អ្នកនៅទីនេះ ឬទាក់ទង {contact}។ សូមបញ្ជាក់កាលបរិច្ឆេទនៃការបង់ប្រាក់។ គោលការណ៍សងប្រាក់វិញ៖ {url}",
        "zh": "💳 <b>付款支持</b>\n如对 Telegram Stars 付款有疑问，请在此发送问题或联系 {contact}，并注明付款日期。退款政策：{url}"},
    "bot.terms": {"en": "📜 Terms of Service: {url}", "km": "📜 លក្ខខណ្ឌប្រើប្រាស់៖ {url}", "zh": "📜 服务条款：{url}"},
    "bot.privacy": {"en": "🔒 Privacy Policy: {url}", "km": "🔒 គោលការណ៍ឯកជនភាព៖ {url}", "zh": "🔒 隐私政策：{url}"},
    "bot.unknown": {"en": "I didn't understand that. Try /help.", "km": "ខ្ញុំមិនយល់ទេ។ សូមសាកល្បង /help។", "zh": "我没听懂。试试 /help。"},
    "bot.precheckout_fail": {"en": "This payment is no longer valid. Please start again from /premium.",
                             "km": "ការបង់ប្រាក់នេះលែងមានសុពលភាពហើយ។ សូមចាប់ផ្តើមម្តងទៀតពី /premium។",
                             "zh": "此付款已失效，请通过 /premium 重新开始。"},

    # ---------------------------------------------------------------- email
    "email.verify_subject": {"en": f"Confirm your {B} email", "km": f"បញ្ជាក់អ៊ីមែល {B} របស់អ្នក", "zh": f"确认你的 {B} 邮箱"},
    "email.verify_body": {"en": "Confirm your email address by opening this link:\n{url}\n\nThe link expires in 48 hours.",
                          "km": "សូមបញ្ជាក់អាសយដ្ឋានអ៊ីមែលរបស់អ្នកដោយបើកតំណនេះ៖\n{url}\n\nតំណនេះផុតកំណត់ក្នុងរយៈពេល ៤៨ ម៉ោង។",
                          "zh": "请打开以下链接确认你的邮箱：\n{url}\n\n链接将在 48 小时后失效。"},
    "email.reset_subject": {"en": f"Reset your {B} password", "km": f"កំណត់ពាក្យសម្ងាត់ {B} ឡើងវិញ", "zh": f"重置你的 {B} 密码"},
    "email.reset_body": {"en": "Reset your password with this link (valid 60 minutes):\n{url}\n\nIf you didn't ask for this, ignore this email.",
                         "km": "កំណត់ពាក្យសម្ងាត់ឡើងវិញតាមតំណនេះ (មានសុពលភាព ៦០ នាទី)៖\n{url}\n\nប្រសិនបើអ្នកមិនបានស្នើ សូមមិនអើពើអ៊ីមែលនេះ។",
                         "zh": "通过此链接重置密码（60 分钟内有效）：\n{url}\n\n如果不是你本人申请，请忽略此邮件。"},
    "email.premium_subject": {"en": f"{B} Premium is active", "km": f"{B} Premium ត្រូវបានបើក", "zh": f"{B} 高级版已激活"},
    "email.premium_body": {"en": "Thank you! Lifetime Premium is now active on your account.",
                           "km": "សូមអរគុណ! Premium មួយជីវិតត្រូវបានបើកលើគណនីរបស់អ្នក។", "zh": "谢谢！终身高级版已在你的账户激活。"},
}


def t(key: str, lang: str | None = "en", **fmt) -> str:
    entry = MESSAGES.get(key)
    if not entry:
        return key
    text = entry.get(norm_lang(lang)) or entry["en"]
    return text.format(**fmt) if fmt else text
