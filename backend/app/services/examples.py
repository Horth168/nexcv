"""Job-specific CV library (Feature C) and the sample CVs used for template previews and tests.

Everything here is clearly labelled SAMPLE content. Users copy pieces into their own CV and edit them; NexCV never
inserts qualifications or employment history on its own. Admins can override this library from the dashboard
(system setting "examples"), which is merged on top of these defaults.
"""
from __future__ import annotations

R = ["summary", "experience", "education", "skills", "languages"]

# category -> lang -> {summary, skills[], responsibilities[]}; plus template + sections (language independent)
LIBRARY: dict[str, dict] = {
    "accounting": {"template": "ledger", "sections": R + ["certifications"], "content": {
        "en": {"title": "Accountant", "summary": "Detail-oriented accountant with 4 years of experience in bookkeeping, monthly closing and tax filing for SMEs. Skilled in QuickBooks and Excel, with a record of reducing reporting errors.",
               "skills": ["Financial reporting", "Accounts payable / receivable", "Bank reconciliation", "Tax filing (GDT)", "QuickBooks", "Advanced Excel"],
               "responsibilities": ["Prepared monthly financial statements and closing entries", "Reconciled bank accounts and resolved discrepancies within 3 days", "Filed monthly tax declarations with the General Department of Taxation"]},
        "km": {"title": "គណនេយ្យករ", "summary": "គណនេយ្យករដែលយកចិត្តទុកដាក់លើព័ត៌មានលម្អិត មានបទពិសោធន៍ ៤ ឆ្នាំក្នុងការកត់ត្រាបញ្ជី ការបិទបញ្ជីប្រចាំខែ និងការប្រកាសពន្ធសម្រាប់សហគ្រាសធុនតូច និងមធ្យម។ ជំនាញប្រើ QuickBooks និង Excel។",
               "skills": ["របាយការណ៍ហិរញ្ញវត្ថុ", "គណនីត្រូវបង់ / ត្រូវទទួល", "ការផ្ទៀងផ្ទាត់គណនីធនាគារ", "ការប្រកាសពន្ធ (អគ្គនាយកដ្ឋានពន្ធដារ)", "QuickBooks", "Excel កម្រិតខ្ពស់"],
               "responsibilities": ["រៀបចំរបាយការណ៍ហិរញ្ញវត្ថុប្រចាំខែ និងការបិទបញ្ជី", "ផ្ទៀងផ្ទាត់គណនីធនាគារ និងដោះស្រាយភាពខុសគ្នាក្នុងរយៈពេល ៣ ថ្ងៃ", "ប្រកាសពន្ធប្រចាំខែជាមួយអគ្គនាយកដ្ឋានពន្ធដារ"]},
        "zh": {"title": "会计", "summary": "注重细节的会计，拥有 4 年为中小企业处理记账、月结和报税的经验。熟练使用 QuickBooks 和 Excel，曾显著减少报表错误。",
               "skills": ["财务报表", "应付/应收账款", "银行对账", "税务申报", "QuickBooks", "高级 Excel"],
               "responsibilities": ["编制月度财务报表及结账分录", "完成银行对账并在 3 天内解决差异", "向税务总局按月申报税务"]}}},
    "finance": {"template": "capital", "sections": R + ["certifications"], "content": {
        "en": {"title": "Financial Analyst", "summary": "Financial analyst experienced in budgeting, forecasting and investment analysis for banking and microfinance. Turns data into clear recommendations for management.",
               "skills": ["Financial modelling", "Budgeting & forecasting", "Variance analysis", "Credit analysis", "Power BI", "Excel / VBA"],
               "responsibilities": ["Built quarterly forecasts used by the management team", "Analysed loan portfolio performance and risk", "Prepared variance reports against the annual budget"]},
        "km": {"title": "អ្នកវិភាគហិរញ្ញវត្ថុ", "summary": "អ្នកវិភាគហិរញ្ញវត្ថុដែលមានបទពិសោធន៍ក្នុងការរៀបចំថវិកា ការព្យាករណ៍ និងការវិភាគវិនិយោគសម្រាប់វិស័យធនាគារ និងមីក្រូហិរញ្ញវត្ថុ។",
               "skills": ["ការបង្កើតគំរូហិរញ្ញវត្ថុ", "ការរៀបចំថវិកា និងការព្យាករណ៍", "ការវិភាគគម្លាត", "ការវិភាគឥណទាន", "Power BI", "Excel / VBA"],
               "responsibilities": ["បង្កើតការព្យាករណ៍ប្រចាំត្រីមាសសម្រាប់ក្រុមគ្រប់គ្រង", "វិភាគដំណើរការ និងហានិភ័យនៃផលប័ត្រកម្ចី", "រៀបចំរបាយការណ៍គម្លាតធៀបនឹងថវិកាប្រចាំឆ្នាំ"]},
        "zh": {"title": "财务分析师", "summary": "具有银行和小额信贷行业预算、预测及投资分析经验的财务分析师，善于将数据转化为清晰的管理建议。",
               "skills": ["财务建模", "预算与预测", "差异分析", "信贷分析", "Power BI", "Excel / VBA"],
               "responsibilities": ["编制供管理层使用的季度预测", "分析贷款组合表现与风险", "编制与年度预算对比的差异报告"]}}},
    "administration": {"template": "clarity", "sections": R, "content": {
        "en": {"title": "Administrative Officer", "summary": "Organised administrative officer who keeps offices running smoothly: scheduling, records, procurement and front-desk support.",
               "skills": ["Office management", "Document control", "Scheduling", "Procurement", "Microsoft Office", "Customer service"],
               "responsibilities": ["Managed calendars and meetings for a team of 25", "Maintained filing system and digital records", "Processed purchase requests and supplier invoices"]},
        "km": {"title": "មន្ត្រីរដ្ឋបាល", "summary": "មន្ត្រីរដ្ឋបាលដែលមានការរៀបចំល្អ ធានាឱ្យការិយាល័យដំណើរការរលូន៖ ការកំណត់កាលវិភាគ ឯកសារ លទ្ធកម្ម និងការគាំទ្រផ្នែកទទួលភ្ញៀវ។",
               "skills": ["ការគ្រប់គ្រងការិយាល័យ", "ការគ្រប់គ្រងឯកសារ", "ការកំណត់កាលវិភាគ", "លទ្ធកម្ម", "Microsoft Office", "សេវាអតិថិជន"],
               "responsibilities": ["គ្រប់គ្រងប្រតិទិន និងកិច្ចប្រជុំសម្រាប់ក្រុមចំនួន ២៥ នាក់", "ថែរក្សាប្រព័ន្ធឯកសារ និងកំណត់ត្រាឌីជីថល", "ដំណើរការសំណើទិញ និងវិក្កយបត្រអ្នកផ្គត់ផ្គង់"]},
        "zh": {"title": "行政专员", "summary": "条理清晰的行政专员，负责日程安排、档案管理、采购和前台支持，确保办公室高效运转。",
               "skills": ["办公室管理", "文件管理", "日程安排", "采购", "Microsoft Office", "客户服务"],
               "responsibilities": ["为 25 人团队管理日程和会议", "维护文件归档及电子档案", "处理采购申请和供应商发票"]}}},
    "sales": {"template": "pulse", "sections": R + ["awards"], "content": {
        "en": {"title": "Sales Executive", "summary": "Results-driven sales executive who grew a B2B territory by 35% in one year through prospecting, relationship building and clear follow-up.",
               "skills": ["B2B sales", "Negotiation", "CRM (HubSpot)", "Lead generation", "Presentation", "Customer retention"],
               "responsibilities": ["Managed a portfolio of 60+ corporate clients", "Generated new leads through calls, events and referrals", "Prepared quotations and negotiated contracts"]},
        "km": {"title": "នាយកផ្នែកលក់", "summary": "នាយកផ្នែកលក់ដែលផ្តោតលើលទ្ធផល បានបង្កើនការលក់ B2B ៣៥% ក្នុងរយៈពេលមួយឆ្នាំ តាមរយៈការស្វែងរកអតិថិជន និងការកសាងទំនាក់ទំនង។",
               "skills": ["ការលក់ B2B", "ការចរចា", "CRM (HubSpot)", "ការស្វែងរកអតិថិជនថ្មី", "ការធ្វើបទបង្ហាញ", "ការរក្សាអតិថិជន"],
               "responsibilities": ["គ្រប់គ្រងអតិថិជនក្រុមហ៊ុនជាង ៦០", "ស្វែងរកអតិថិជនថ្មីតាមរយៈការហៅទូរស័ព្ទ ព្រឹត្តិការណ៍ និងការណែនាំ", "រៀបចំសម្រង់តម្លៃ និងចរចាកិច្ចសន្យា"]},
        "zh": {"title": "销售主管", "summary": "以结果为导向的销售主管，通过开发客户、维护关系和及时跟进，一年内使 B2B 区域业绩增长 35%。",
               "skills": ["B2B 销售", "谈判", "CRM (HubSpot)", "潜在客户开发", "演示汇报", "客户维护"],
               "responsibilities": ["管理 60 多家企业客户", "通过电话、活动和推荐开发新客户", "编制报价并谈判合同"]}}},
    "marketing": {"template": "aurora", "sections": R + ["projects"], "content": {
        "en": {"title": "Digital Marketing Specialist", "summary": "Digital marketer focused on social media, content and paid ads for Cambodian consumer brands, with measurable growth in reach and leads.",
               "skills": ["Facebook & TikTok ads", "Content strategy", "SEO", "Google Analytics", "Copywriting", "Canva / Figma"],
               "responsibilities": ["Planned monthly content calendars for 3 brands", "Ran paid campaigns with a $5,000 monthly budget", "Reported campaign results and optimised targeting"]},
        "km": {"title": "អ្នកឯកទេសទីផ្សារឌីជីថល", "summary": "អ្នកទីផ្សារឌីជីថលផ្តោតលើបណ្តាញសង្គម មាតិកា និងការផ្សាយពាណិជ្ជកម្មបង់ប្រាក់ សម្រាប់ម៉ាកផលិតផលកម្ពុជា ជាមួយកំណើនដែលអាចវាស់វែងបាន។",
               "skills": ["ការផ្សាយពាណិជ្ជកម្ម Facebook និង TikTok", "យុទ្ធសាស្ត្រមាតិកា", "SEO", "Google Analytics", "ការសរសេរអត្ថបទផ្សាយ", "Canva / Figma"],
               "responsibilities": ["រៀបចំផែនការមាតិកាប្រចាំខែសម្រាប់ម៉ាកចំនួន ៣", "ដំណើរការយុទ្ធនាការបង់ប្រាក់ជាមួយថវិកា ៥.០០០ ដុល្លារក្នុងមួយខែ", "រាយការណ៍លទ្ធផល និងកែលម្អការកំណត់គោលដៅ"]},
        "zh": {"title": "数字营销专员", "summary": "专注于柬埔寨消费品牌社交媒体、内容和付费广告的数字营销人员，在曝光和线索方面取得可衡量的增长。",
               "skills": ["Facebook 与 TikTok 广告", "内容策略", "SEO", "Google Analytics", "文案写作", "Canva / Figma"],
               "responsibilities": ["为 3 个品牌制定月度内容日历", "管理每月 5,000 美元预算的付费广告", "汇报活动效果并优化投放定位"]}}},
    "it": {"template": "vertex", "sections": R + ["projects", "certifications"], "content": {
        "en": {"title": "Software Developer", "summary": "Full-stack developer building web applications with React and Python. Comfortable with databases, APIs and cloud deployment.",
               "skills": ["JavaScript / TypeScript", "React", "Python / FastAPI", "PostgreSQL", "Git", "Docker"],
               "responsibilities": ["Developed and maintained customer-facing web features", "Designed REST APIs and database schemas", "Reviewed code and wrote automated tests"]},
        "km": {"title": "អ្នកអភិវឌ្ឍន៍កម្មវិធី", "summary": "អ្នកអភិវឌ្ឍន៍ Full-stack ដែលបង្កើតកម្មវិធីគេហទំព័រជាមួយ React និង Python។ ស្ទាត់ជំនាញលើមូលដ្ឋានទិន្នន័យ API និងការដាក់ឱ្យដំណើរការលើ Cloud។",
               "skills": ["JavaScript / TypeScript", "React", "Python / FastAPI", "PostgreSQL", "Git", "Docker"],
               "responsibilities": ["អភិវឌ្ឍ និងថែទាំមុខងារគេហទំព័រសម្រាប់អតិថិជន", "រចនា REST API និងរចនាសម្ព័ន្ធមូលដ្ឋានទិន្នន័យ", "ពិនិត្យកូដ និងសរសេរតេស្តស្វ័យប្រវត្តិ"]},
        "zh": {"title": "软件开发工程师", "summary": "使用 React 和 Python 构建 Web 应用的全栈开发者，熟悉数据库、API 和云部署。",
               "skills": ["JavaScript / TypeScript", "React", "Python / FastAPI", "PostgreSQL", "Git", "Docker"],
               "responsibilities": ["开发并维护面向客户的网页功能", "设计 REST API 和数据库结构", "进行代码评审并编写自动化测试"]}}},
    "engineering": {"template": "forge", "sections": R + ["projects", "certifications"], "content": {
        "en": {"title": "Civil Engineer", "summary": "Civil engineer with site supervision and design experience on residential and commercial projects, focused on safety, quality and schedule.",
               "skills": ["AutoCAD", "Site supervision", "Structural design", "Quantity surveying", "Project scheduling", "Health & safety"],
               "responsibilities": ["Supervised construction of a 12-storey building", "Checked drawings and quantities before works started", "Coordinated contractors and reported weekly progress"]},
        "km": {"title": "វិស្វករសំណង់ស៊ីវិល", "summary": "វិស្វករសំណង់ស៊ីវិលដែលមានបទពិសោធន៍ត្រួតពិនិត្យការដ្ឋាន និងការរចនាលើគម្រោងលំនៅដ្ឋាន និងពាណិជ្ជកម្ម ផ្តោតលើសុវត្ថិភាព គុណភាព និងកាលវិភាគ។",
               "skills": ["AutoCAD", "ការត្រួតពិនិត្យការដ្ឋាន", "ការរចនារចនាសម្ព័ន្ធ", "ការប៉ាន់ស្មានបរិមាណ", "ការរៀបចំកាលវិភាគគម្រោង", "សុខភាព និងសុវត្ថិភាព"],
               "responsibilities": ["ត្រួតពិនិត្យការសាងសង់អគារ ១២ ជាន់", "ពិនិត្យប្លង់ និងបរិមាណមុនពេលចាប់ផ្តើមការងារ", "សម្របសម្រួលអ្នកម៉ៅការ និងរាយការណ៍វឌ្ឍនភាពប្រចាំសប្តាហ៍"]},
        "zh": {"title": "土木工程师", "summary": "拥有住宅和商业项目现场监督与设计经验的土木工程师，注重安全、质量和工期。",
               "skills": ["AutoCAD", "现场监督", "结构设计", "工程量计算", "项目进度管理", "健康与安全"],
               "responsibilities": ["监督一栋 12 层建筑的施工", "开工前审核图纸和工程量", "协调承包商并每周汇报进度"]}}},
    "hospitality": {"template": "harbor", "sections": R, "content": {
        "en": {"title": "Front Office Supervisor", "summary": "Guest-focused hospitality professional with 5 years in 4- and 5-star hotels in Phnom Penh and Siem Reap. Calm under pressure and fluent in three languages.",
               "skills": ["Guest relations", "Opera PMS", "Reservations", "Complaint handling", "Team supervision", "Upselling"],
               "responsibilities": ["Supervised a front office team of 8", "Handled VIP arrivals and guest complaints", "Improved guest review scores through service training"]},
        "km": {"title": "អ្នកគ្រប់គ្រងផ្នែកទទួលភ្ញៀវ", "summary": "អ្នកជំនាញបដិសណ្ឋារកិច្ចដែលផ្តោតលើភ្ញៀវ មានបទពិសោធន៍ ៥ ឆ្នាំនៅសណ្ឋាគារ ៤ និង ៥ ផ្កាយ នៅភ្នំពេញ និងសៀមរាប។",
               "skills": ["ទំនាក់ទំនងភ្ញៀវ", "Opera PMS", "ការកក់បន្ទប់", "ការដោះស្រាយបណ្តឹង", "ការគ្រប់គ្រងក្រុម", "ការលក់បន្ថែម"],
               "responsibilities": ["គ្រប់គ្រងក្រុមផ្នែកទទួលភ្ញៀវចំនួន ៨ នាក់", "ទទួលភ្ញៀវ VIP និងដោះស្រាយបណ្តឹងភ្ញៀវ", "បង្កើនពិន្ទុវាយតម្លៃពីភ្ញៀវតាមរយៈការបណ្តុះបណ្តាលសេវាកម្ម"]},
        "zh": {"title": "前台主管", "summary": "以宾客为中心的酒店从业者，在金边和暹粒的四星、五星级酒店工作 5 年，抗压能力强，精通三种语言。",
               "skills": ["宾客关系", "Opera PMS", "预订管理", "投诉处理", "团队管理", "增值销售"],
               "responsibilities": ["管理 8 人前台团队", "接待 VIP 并处理宾客投诉", "通过服务培训提升宾客评分"]}}},
    "education": {"template": "scholar", "sections": R + ["certifications"], "content": {
        "en": {"title": "English Teacher", "summary": "Patient, creative English teacher with experience teaching primary and secondary students, using interactive lessons that build confidence.",
               "skills": ["Lesson planning", "Classroom management", "Curriculum development", "Student assessment", "Google Classroom", "Public speaking"],
               "responsibilities": ["Taught English to 5 classes of 30 students", "Designed interactive lessons and assessments", "Met parents to discuss student progress"]},
        "km": {"title": "គ្រូបង្រៀនភាសាអង់គ្លេស", "summary": "គ្រូបង្រៀនភាសាអង់គ្លេសដែលអត់ធ្មត់ និងច្នៃប្រឌិត មានបទពិសោធន៍បង្រៀនសិស្សបឋមសិក្សា និងមធ្យមសិក្សា ដោយប្រើមេរៀនអន្តរកម្ម។",
               "skills": ["ការរៀបចំផែនការមេរៀន", "ការគ្រប់គ្រងថ្នាក់រៀន", "ការអភិវឌ្ឍកម្មវិធីសិក្សា", "ការវាយតម្លៃសិស្ស", "Google Classroom", "ការនិយាយជាសាធារណៈ"],
               "responsibilities": ["បង្រៀនភាសាអង់គ្លេសដល់ ៥ ថ្នាក់ ថ្នាក់ៗមានសិស្ស ៣០ នាក់", "រចនាមេរៀន និងការវាយតម្លៃអន្តរកម្ម", "ជួបមាតាបិតាដើម្បីពិភាក្សាពីវឌ្ឍនភាពសិស្ស"]},
        "zh": {"title": "英语教师", "summary": "耐心且富有创意的英语教师，具有中小学教学经验，善用互动课堂帮助学生建立自信。",
               "skills": ["备课", "课堂管理", "课程开发", "学生评估", "Google Classroom", "公众演讲"],
               "responsibilities": ["为 5 个班（每班 30 人）教授英语", "设计互动课程和测评", "与家长沟通学生学习进度"]}}},
    "customer_service": {"template": "harbor", "sections": R, "content": {
        "en": {"title": "Customer Service Representative", "summary": "Friendly customer service representative who resolves issues quickly by phone, chat and in person, with a 95% satisfaction score.",
               "skills": ["Active listening", "Problem solving", "CRM systems", "Live chat support", "Conflict resolution", "Typing 50 wpm"],
               "responsibilities": ["Answered 60+ customer enquiries per day", "Resolved complaints and escalated complex cases", "Recorded interactions accurately in the CRM"]},
        "km": {"title": "តំណាងសេវាអតិថិជន", "summary": "តំណាងសេវាអតិថិជនដែលរួសរាយ ដោះស្រាយបញ្ហាបានរហ័សតាមទូរស័ព្ទ ការជជែក និងដោយផ្ទាល់ ជាមួយពិន្ទុពេញចិត្ត ៩៥%។",
               "skills": ["ការស្តាប់យ៉ាងសកម្ម", "ការដោះស្រាយបញ្ហា", "ប្រព័ន្ធ CRM", "ការគាំទ្រតាមការជជែកផ្ទាល់", "ការដោះស្រាយជម្លោះ", "វាយអក្សរ ៥០ ពាក្យក្នុងមួយនាទី"],
               "responsibilities": ["ឆ្លើយសំណួរអតិថិជនជាង ៦០ ក្នុងមួយថ្ងៃ", "ដោះស្រាយបណ្តឹង និងបញ្ជូនករណីស្មុគស្មាញបន្ត", "កត់ត្រាអន្តរកម្មយ៉ាងត្រឹមត្រូវក្នុង CRM"]},
        "zh": {"title": "客户服务代表", "summary": "热情的客户服务代表，通过电话、在线聊天和现场快速解决问题，客户满意度达 95%。",
               "skills": ["积极倾听", "问题解决", "CRM 系统", "在线客服", "冲突处理", "打字 50 字/分钟"],
               "responsibilities": ["每天处理 60 多个客户咨询", "解决投诉并升级复杂问题", "在 CRM 中准确记录沟通内容"]}}},
    "management": {"template": "executive-gold", "sections": R + ["awards"], "content": {
        "en": {"title": "Operations Manager", "summary": "Operations manager with 10 years leading teams of up to 80 people. Improves processes, controls costs and builds strong teams.",
               "skills": ["Team leadership", "Strategic planning", "Budget management", "Process improvement", "KPI reporting", "Stakeholder management"],
               "responsibilities": ["Led daily operations across 4 branches", "Cut operating costs by 12% through process redesign", "Coached supervisors and set quarterly KPIs"]},
        "km": {"title": "អ្នកគ្រប់គ្រងប្រតិបត្តិការ", "summary": "អ្នកគ្រប់គ្រងប្រតិបត្តិការដែលមានបទពិសោធន៍ ១០ ឆ្នាំដឹកនាំក្រុមរហូតដល់ ៨០ នាក់។ កែលម្អដំណើរការ គ្រប់គ្រងចំណាយ និងកសាងក្រុមរឹងមាំ។",
               "skills": ["ភាពជាអ្នកដឹកនាំក្រុម", "ការរៀបចំផែនការយុទ្ធសាស្ត្រ", "ការគ្រប់គ្រងថវិកា", "ការកែលម្អដំណើរការ", "ការរាយការណ៍ KPI", "ការគ្រប់គ្រងភាគីពាក់ព័ន្ធ"],
               "responsibilities": ["ដឹកនាំប្រតិបត្តិការប្រចាំថ្ងៃនៅសាខាចំនួន ៤", "កាត់បន្ថយចំណាយប្រតិបត្តិការ ១២% តាមរយៈការរៀបចំដំណើរការឡើងវិញ", "ណែនាំអ្នកគ្រប់គ្រងផ្នែក និងកំណត់ KPI ប្រចាំត្រីមាស"]},
        "zh": {"title": "运营经理", "summary": "拥有 10 年带领 80 人团队经验的运营经理，擅长优化流程、控制成本和建设高效团队。",
               "skills": ["团队领导", "战略规划", "预算管理", "流程改进", "KPI 汇报", "利益相关方管理"],
               "responsibilities": ["负责 4 家分店的日常运营", "通过流程再造将运营成本降低 12%", "辅导主管并制定季度 KPI"]}}},
    "student": {"template": "student-start", "sections": ["summary", "education", "skills", "projects", "volunteer", "languages"], "content": {
        "en": {"title": "Business Student", "summary": "Motivated third-year business student seeking a part-time internship to apply skills in research, teamwork and communication.",
               "skills": ["Microsoft Office", "Research", "Teamwork", "Presentation", "Time management", "Social media"],
               "responsibilities": ["Led a 5-person team in a university marketing project", "Volunteered at a community English class every weekend"]},
        "km": {"title": "និស្សិតផ្នែកពាណិជ្ជកម្ម", "summary": "និស្សិតឆ្នាំទី ៣ ផ្នែកពាណិជ្ជកម្មដែលមានការលើកទឹកចិត្ត កំពុងស្វែងរកកម្មសិក្សាក្រៅម៉ោង ដើម្បីអនុវត្តជំនាញស្រាវជ្រាវ ការងារជាក្រុម និងការទំនាក់ទំនង។",
               "skills": ["Microsoft Office", "ការស្រាវជ្រាវ", "ការងារជាក្រុម", "ការធ្វើបទបង្ហាញ", "ការគ្រប់គ្រងពេលវេលា", "បណ្តាញសង្គម"],
               "responsibilities": ["ដឹកនាំក្រុម ៥ នាក់ក្នុងគម្រោងទីផ្សារនៅសាកលវិទ្យាល័យ", "ស្ម័គ្រចិត្តបង្រៀនភាសាអង់គ្លេសក្នុងសហគមន៍រៀងរាល់ចុងសប្តាហ៍"]},
        "zh": {"title": "商科学生", "summary": "积极上进的商科大三学生，希望获得兼职实习，运用调研、团队合作和沟通能力。",
               "skills": ["Microsoft Office", "调研", "团队合作", "演示汇报", "时间管理", "社交媒体"],
               "responsibilities": ["在大学营销项目中带领 5 人团队", "每周末在社区英语班做志愿者"]}}},
    "fresh_graduate": {"template": "graduate", "sections": ["summary", "education", "experience", "skills", "projects", "languages"], "content": {
        "en": {"title": "Fresh Graduate — Business Administration", "summary": "Recent Business Administration graduate with internship experience in finance and HR. Fast learner, reliable and eager to grow with a professional team.",
               "skills": ["Data entry", "Excel", "Report writing", "Communication", "Teamwork", "Problem solving"],
               "responsibilities": ["Supported the HR team with recruitment paperwork during a 3-month internship", "Prepared weekly Excel reports for the finance manager"]},
        "km": {"title": "និស្សិតបញ្ចប់ការសិក្សាថ្មី — គ្រប់គ្រងពាណិជ្ជកម្ម", "summary": "និស្សិតទើបបញ្ចប់ការសិក្សាផ្នែកគ្រប់គ្រងពាណិជ្ជកម្ម មានបទពិសោធន៍កម្មសិក្សាផ្នែកហិរញ្ញវត្ថុ និងធនធានមនុស្ស។ រៀនរហ័ស ទុកចិត្តបាន និងចង់រីកចម្រើនជាមួយក្រុមអាជីព។",
               "skills": ["ការបញ្ចូលទិន្នន័យ", "Excel", "ការសរសេររបាយការណ៍", "ការទំនាក់ទំនង", "ការងារជាក្រុម", "ការដោះស្រាយបញ្ហា"],
               "responsibilities": ["ជួយក្រុមធនធានមនុស្សលើឯកសារជ្រើសរើសបុគ្គលិក ក្នុងកម្មសិក្សា ៣ ខែ", "រៀបចំរបាយការណ៍ Excel ប្រចាំសប្តាហ៍សម្រាប់អ្នកគ្រប់គ្រងហិរញ្ញវត្ថុ"]},
        "zh": {"title": "应届毕业生 — 工商管理", "summary": "工商管理专业应届毕业生，拥有财务和人力资源实习经验。学习能力强、可靠，渴望在专业团队中成长。",
               "skills": ["数据录入", "Excel", "报告撰写", "沟通", "团队合作", "问题解决"],
               "responsibilities": ["3 个月实习期间协助人力资源团队处理招聘文件", "为财务经理编制每周 Excel 报告"]}}},
    "international": {"template": "atlas", "sections": R + ["certifications", "references"], "content": {
        "en": {"title": "Project Coordinator (International)", "summary": "Bilingual project coordinator with experience in NGOs and multinational teams. Comfortable working across cultures, time zones and donor requirements.",
               "skills": ["Project coordination", "Donor reporting", "Cross-cultural communication", "Monitoring & evaluation", "English (fluent)", "Microsoft Project"],
               "responsibilities": ["Coordinated a 2-year project funded by an international donor", "Prepared quarterly reports in English for partners abroad", "Organised workshops with participants from 6 countries"]},
        "km": {"title": "អ្នកសម្របសម្រួលគម្រោង (អន្តរជាតិ)", "summary": "អ្នកសម្របសម្រួលគម្រោងដែលចេះពីរភាសា មានបទពិសោធន៍នៅអង្គការក្រៅរដ្ឋាភិបាល និងក្រុមពហុជាតិ។ ងាយសម្របខ្លួនតាមវប្បធម៌ និងល្វែងម៉ោងផ្សេងៗ។",
               "skills": ["ការសម្របសម្រួលគម្រោង", "ការរាយការណ៍ទៅម្ចាស់ជំនួយ", "ការទំនាក់ទំនងឆ្លងវប្បធម៌", "ការតាមដាន និងវាយតម្លៃ", "ភាសាអង់គ្លេស (ស្ទាត់)", "Microsoft Project"],
               "responsibilities": ["សម្របសម្រួលគម្រោងរយៈពេល ២ ឆ្នាំដែលឧបត្ថម្ភដោយម្ចាស់ជំនួយអន្តរជាតិ", "រៀបចំរបាយការណ៍ប្រចាំត្រីមាសជាភាសាអង់គ្លេសសម្រាប់ដៃគូនៅបរទេស", "រៀបចំសិក្ខាសាលាជាមួយអ្នកចូលរួមមកពី ៦ ប្រទេស"]},
        "zh": {"title": "项目协调员（国际）", "summary": "具有非政府组织和跨国团队经验的双语项目协调员，适应跨文化、跨时区工作及捐助方要求。",
               "skills": ["项目协调", "捐助方报告", "跨文化沟通", "监测与评估", "英语（流利）", "Microsoft Project"],
               "responsibilities": ["协调一个由国际捐助方资助的两年期项目", "为海外合作伙伴撰写英文季度报告", "组织来自 6 个国家参与者的研讨会"]}}},
}


def library(lang: str, overrides: dict | None = None) -> list[dict]:
    out = []
    for key, spec in LIBRARY.items():
        content = (overrides or {}).get(key, {}).get(lang) or spec["content"].get(lang) or spec["content"]["en"]
        out.append({"category": key, "template": spec["template"], "sections": spec["sections"], "sample": True,
                    **content})
    return out


# ---------------------------------------------------------------- full sample CVs (template previews, tests)
def sample_cv(lang: str = "en", *, long: bool = False) -> dict:
    lib = LIBRARY["marketing"]["content"][lang]
    names = {"en": "Sophea Chan", "km": "ចាន់ សុភា", "zh": "陈素菲"}
    langs = {"en": [("Khmer", 5), ("English", 4), ("Chinese", 3)], "km": [("ខ្មែរ", 5), ("អង់គ្លេស", 4), ("ចិន", 3)],
             "zh": [("高棉语", 5), ("英语", 4), ("中文", 3)]}
    edu = {"en": ("Royal University of Phnom Penh", "Bachelor of Business", "Marketing"),
           "km": ("សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ", "បរិញ្ញាបត្រពាណិជ្ជកម្ម", "ទីផ្សារ"),
           "zh": ("金边皇家大学", "商学学士", "市场营销")}[lang]
    exp = [{"id": f"e{i}", "jobTitle": lib["title"], "company": ["Angkor Digital Co., Ltd.", "Mekong Retail Group", "Kampuchea Media"][i % 3],
            "location": "Phnom Penh", "start": f"{2024 - 2 * i}-0{1 + i % 8}", "end": "" if i == 0 else f"{2026 - 2 * i}-12",
            "current": i == 0, "responsibilities": "\n".join(lib["responsibilities"]),
            "achievements": "Grew page followers from 20k to 85k in 12 months" if lang == "en" else lib["responsibilities"][0]}
           for i in range(6 if long else 2)]
    return {
        "personal": {"fullName": names[lang], "title": lib["title"], "phone": "+855 12 345 678", "email": "sophea@example.com",
                     "city": "Phnom Penh", "country": "Cambodia" if lang == "en" else ("កម្ពុជា" if lang == "km" else "柬埔寨"),
                     "linkedin": "linkedin.com/in/sophea-example", "photo": ""},
        "summary": {"kind": "summary", "text": lib["summary"] * (3 if long else 1)},
        "experience": exp,
        "education": [{"id": "ed1", "school": edu[0], "degree": edu[1], "major": edu[2], "start": "2014", "end": "2018"}],
        "skills": {"technical": [{"name": s, "level": 4} for s in lib["skills"]],
                   "soft": [], "languages": [{"name": n, "level": lv} for n, lv in langs[lang]], "showLevels": True},
        "certifications": [{"id": "c1", "name": "Google Analytics Certification", "org": "Google", "start": "2023"}],
        "hobbies": ["Photography", "Travel"] if lang == "en" else (["ថតរូប", "ធ្វើដំណើរ"] if lang == "km" else ["摄影", "旅行"]),
        "sections": ["summary", "experience", "education", "skills", "languages", "certifications", "hobbies"],
    }


def sample_photo() -> str:
    """A neutral illustrated avatar (not a real person) used only in template previews."""
    import base64
    import io

    from PIL import Image, ImageDraw
    size = 400
    img = Image.new("RGB", (size, size), "#DCE3EE")
    d = ImageDraw.Draw(img)
    for y in range(size):   # soft vertical gradient
        c = int(232 - 30 * y / size)
        d.line([(0, y), (size, y)], fill=(c - 12, c - 4, c + 8))
    d.ellipse([60, 250, 340, 520], fill="#334155")          # shoulders
    d.polygon([(200, 300), (165, 250), (235, 250)], fill="#F1F5F9")   # collar
    d.ellipse([130, 85, 270, 245], fill="#E7C3A4")           # face
    d.pieslice([122, 70, 278, 210], 180, 360, fill="#2B2B33")  # hair
    out = io.BytesIO()
    img.save(out, "JPEG", quality=85)
    return "data:image/jpeg;base64," + base64.b64encode(out.getvalue()).decode()
