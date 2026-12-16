import type { DataDomainId } from '../domain/supplyChain'

export type CoverageStatus = 'full' | 'partial' | 'missing'
export type RuleIssueType = 'missing' | 'invalid'
export type DatasetId = 'ports' | 'trade-1y' | 'trade-ts'

export interface ModuleHealthCard {
  id: DataDomainId
  title: string
  description: string
  coverage: number | null
  state: 'active' | 'partial' | 'soon'
  stageLabels: string[]
  counts: { full: number; partial: number; missing: number }
  datasetCount: number
  lastUpdated: string
  to?: string
  gaps: string[]
  plannedSources: string[]
}

export interface RequirementItem {
  id: number
  title: string
  status: CoverageStatus
  description: string
  datasetIds: DatasetId[]
  stageNote: string
  deepLink?: { label: string; to: string }
}

export interface QualityRule {
  id: string
  title: string
  type: RuleIssueType
  failedCount: number
  totalCount: number
  percent: number
  note: string
}

export interface DatasetSpecItem {
  label: string
  value: string
  latin?: boolean
}

export interface DatasetProfile {
  id: DatasetId
  title: string
  shortTitle: string
  entityName: string
  summary: string
  importantFields: string
  recordCount: number
  lastUpdated: string
  daysAgo: number
  needsAttention: boolean
  rules: QualityRule[]
  coOccurringNote?: string
  specs: DatasetSpecItem[]
  deepLink?: { label: string; to: string }
}

export type GraphZoneId = 'base' | 'analytics' | 'transport'

export interface GraphNodeDef {
  id: string
  labelFa: string
  labelEn: string
  category: 'place' | 'commodity' | 'flow' | 'network'
  zone: GraphZoneId
  color: string
  description: string
  recordsHint: string
}

export interface GraphEdgeDef {
  id: string
  from: string
  to: string
  label: string
  labelFa: string
  curveOffset?: number
}

export const MODULE_HEALTH_CARDS: ModuleHealthCard[] = [
  {
    id: 'raw-materials-warehousing',
    title: 'مواد اولیه و انبار آنها',
    description: 'صادرات و واردات مواد اولیه، موجودی انبارها و سطح ذخیره‌سازی',
    coverage: 38,
    state: 'active',
    stageLabels: ['مواد اولیه', 'انبار'],
    counts: { full: 3, partial: 3, missing: 6 },
    datasetCount: 3,
    lastUpdated: '۱۴۰۵/۰۶/۰۶',
    to: '/supply-chain/raw-materials',
    gaps: ['ظرفیت و موجودی انبارهای بنادر', 'اطلاعات شناورها و کشتی‌ها', 'مسیرهای غیر دریایی و داده‌های زنده'],
    plannedSources: ['گمرک و تجارت جهانی', 'پایگاه بنادر UNCTAD/AIS', 'آمار تولید FAOSTAT'],
  },
  {
    id: 'industries',
    title: 'صنایع',
    description: 'کارخانه‌های تولیدکننده محصولات اولیه و ظرفیت تبدیل صنعتی',
    coverage: 5,
    state: 'partial',
    stageLabels: ['صنایع'],
    counts: { full: 1, partial: 1, missing: 8 },
    datasetCount: 1,
    lastUpdated: '۱۴۰۵/۰۵/۲۰',
    gaps: ['موجودی مواد اولیه در سطح کارخانه‌ها', 'ظرفیت اسمی و عملیاتی خطوط تولید', 'ضرایب تبدیل مواد پایه به محصول میانی'],
    plannedSources: ['سامانه کدال بورس', 'پروانه‌های بهره‌برداری صنعتی', 'آمار مصرف انرژی واحدها'],
  },
  {
    id: 'packaging',
    title: 'بسته‌بندی',
    description: 'مواد بسته‌بندی، ظروف، رده بسته‌بندی و ظرفیت خطوط بسته‌بندی',
    coverage: 15,
    state: 'partial',
    stageLabels: ['بسته‌بندی'],
    counts: { full: 1, partial: 2, missing: 5 },
    datasetCount: 1,
    lastUpdated: '۱۴۰۵/۰۳/۱۶',
    gaps: ['تولیدکنندگان فیلم پلیمری، قوطی و کارتن', 'موجودی مواد بسته‌بندی در کارخانه‌ها', 'زمان تأمین (Lead Time) بسته‌بندی وارداتی'],
    plannedSources: ['کدهای HS مواد بسته‌بندی', 'گزارش شرکت‌های پتروشیمی و سلولزی'],
  },
  {
    id: 'distribution',
    title: 'توزیع',
    description: 'حمل‌ونقل جاده‌ای، ریلی، دریایی داخلی و مسیرهای توزیع منطقه‌ای',
    coverage: 15,
    state: 'partial',
    stageLabels: ['توزیع'],
    counts: { full: 1, partial: 2, missing: 6 },
    datasetCount: 2,
    lastUpdated: '۱۴۰۵/۰۳/۱۷',
    gaps: ['مسیرهای جاده‌ای و ریلی داخلی', 'مراکز پخش استانی و زمان توقف ناوگان', 'رهگیری زنده محموله‌ها'],
    plannedSources: ['بارنامه الکترونیک جاده‌ای', 'شبکه ریلی و پایانه‌های باری', 'پلتفرم‌های حمل‌ونقل'],
  },
  {
    id: 'retail',
    title: 'خرده‌فروشی',
    description: 'فروشگاه‌های زنجیره‌ای، موجودی قفسه و الگوی عرضه منطقه‌ای',
    coverage: 20,
    state: 'partial',
    stageLabels: ['خرده‌فروشی'],
    counts: { full: 1, partial: 2, missing: 5 },
    datasetCount: 1,
    lastUpdated: 'در حال استقرار',
    gaps: ['حجم فروش روزانه فروشگاه‌ها', 'شاخص کمبود قفسه بر اساس استان', 'قیمت مصرف‌کننده در سبد کالا'],
    plannedSources: ['شبکه فروشگاه‌های زنجیره‌ای', 'داده‌های پایانه فروشگاهی'],
  },
  {
    id: 'consumer',
    title: 'مصرف‌کننده',
    description: 'مصرف نهایی، تقاضای فصلی و رفتار مصرف‌کننده در دهک‌ها و استان‌ها',
    coverage: null,
    state: 'soon',
    stageLabels: ['مصرف‌کننده'],
    counts: { full: 0, partial: 0, missing: 6 },
    datasetCount: 0,
    lastUpdated: '—',
    gaps: ['الگوی تقاضای فصلی و مناسبتی', 'کشش قیمتی کالاهای اساسی', 'تخمین سرانه مصرف واقعی'],
    plannedSources: ['پیمایش بودجه خانوار', 'شاخص‌های قیمت مصرف‌کننده'],
  },
]

export const RAW_MATERIALS_SUMMARY = {
  coveragePercent: 38,
  totalRequirements: 12,
  counts: { full: 3, partial: 3, missing: 6 },
  totalRecords: 1089986,
  reportedDatasetsCount: 3,
  totalDatasetsCount: 3,
  datasetsNeedingAttention: 2,
  lastUpdated: '۱۴۰۵/۰۶/۰۶',
  daysAgo: 60,
  coverageFormulaNote: '۳۸٪ از ترکیب ۳ نیازمندی کامل + ۳ نیازمندی جزئی در مخرج ۱۲ نیازمندی مصوب حوزه محاسبه شده است.',
}

export const RAW_MATERIALS_REQUIREMENTS: RequirementItem[] = [
  {
    id: 1,
    title: 'طبقه‌بندی کالا و کدهای تعرفه گمرکی (HS)',
    status: 'full',
    description:
      'کدهای تعرفه گمرکی چهار رقمی برای ۱۴ کالای اساسی و کدهای تعرفه گمرکی شش رقمی برای ۱۸ گروه کالایی در داده‌ها موجود است. نام تمام مواد اولیه و دسته‌بندی بر اساس صنعت نیز موجود است.',
    datasetIds: ['trade-1y', 'trade-ts'],
    stageNote: 'مواد اولیه · پوشش کامل ساختار کدینگ',
    deepLink: { label: 'مشاهده در تحلیل جریان تجارت', to: '/trade/trends' },
  },
  {
    id: 2,
    title: 'ارزش و وزن اختصاصی برای هر قلم ماده اولیه',
    status: 'missing',
    description:
      'داده‌ای از قیمت اختصاصی هر کالا و روند تغییرات آن در طول زمان در دسترس نیست؛ تنها ارزش و وزن کل هر معامله تجاری ثبت شده است.',
    datasetIds: ['trade-1y'],
    stageNote: 'مواد اولیه · نیازمند قیمت واحد استاندارد',
  },
  {
    id: 3,
    title: 'ارزش و حجم واردات و صادرات',
    status: 'full',
    description:
      'ارزش و وزن محموله برای نزدیک به تمام معاملات تجاری ثبت شده است (کمتر از ۱٫۲٪ فاقد وزن در یک‌ساله و ۰٫۱۲٪ در سری زمانی).',
    datasetIds: ['trade-1y', 'trade-ts'],
    stageNote: 'مواد اولیه · مبنای اصلی شاخص‌های مقداری و ریالی/دلاری',
    deepLink: { label: 'مرور نمودارهای ارزش و وزن', to: '/supply-chain/raw-materials/analysis' },
  },
  {
    id: 4,
    title: 'تاریخ و زمان دقیق ورود و خروج مواد اولیه',
    status: 'missing',
    description:
      'تنها سال و ماه انجام معاملات تجاری مشخص است و اطلاعاتی از زمان دقیق ورود و خروج مواد اولیه در مبادی گمرکی یا بنادر در دسترس نیست.',
    datasetIds: ['trade-1y'],
    stageNote: 'مواد اولیه · دقت زمانی در سطح ماه',
  },
  {
    id: 5,
    title: 'روندهای شش‌ماهه و یک‌ساله',
    status: 'full',
    description:
      'داده‌های تجاری ۱۴ کالای اساسی برای ۱۲ ماه متوالی، از مه ۲۰۲۵ تا آوریل ۲۰۲۶، گردآوری شده است و امکان بررسی روندهای شش‌ماهه و یک‌ساله را فراهم می‌کند.',
    datasetIds: ['trade-1y'],
    stageNote: 'مواد اولیه · ۱۲ ماه متوالی آماده تحلیل',
    deepLink: { label: 'مشاهده فعالیت ماهانه تجارت', to: '/supply-chain/raw-materials/analysis' },
  },
  {
    id: 6,
    title: 'مسیرهای دریایی، بنادر و گلوگاه‌های عبوری',
    status: 'partial',
    description:
      'حدود ۴۱٫۲۴ درصد از داده‌های تجاری ۱۴ کالای اساسی در بازه مه ۲۰۲۵ تا آوریل ۲۰۲۶ فاقد مسیر و گلوگاه مشخص هستند. برای بخش باقی‌مانده مسیر و گلوگاه محاسبه شده است.',
    datasetIds: ['trade-1y'],
    stageNote: 'مواد اولیه · ۵۸٫۸٪ واجد شرایط و ۳۷٫۴٪ دارای گلوگاه',
    deepLink: { label: 'مشاهده مسیرها و گلوگاه‌ها روی نقشه', to: '/trade/routes' },
  },
  {
    id: 7,
    title: 'مسیرهای هوایی، جاده‌ای و ریلی',
    status: 'missing',
    description:
      'هیچ مسیری غیر از مسیرهای دریایی برای تجارت کالاهای اساسی مشخص نشده است و مسیرهای ترکیبی صرفاً در حد برچسب احتمالی طبقه‌بندی شده‌اند.',
    datasetIds: ['trade-1y'],
    stageNote: 'مواد اولیه و توزیع · فقدان شبکه زمینی و هوایی',
  },
  {
    id: 8,
    title: 'اطلاعات بنادر',
    status: 'partial',
    description:
      'نام، کشور و نوع کارکرد ۱۷٬۵۰۶ بندر مشخص شده است؛ اما حدود ۲۵٫۲٪ از بنادر فاقد موقعیت جغرافیایی معتبر هستند و داده‌های ترافیک دریایی در ۹۹٫۷۱٪ بنادر در دسترس نیست.',
    datasetIds: ['ports'],
    stageNote: 'مواد اولیه · ۲ شاخص بحرانی کیفیت در دیتاست بنادر',
    deepLink: { label: 'مرور ترکیب انواع بنادر', to: '/supply-chain/raw-materials/analysis' },
  },
  {
    id: 9,
    title: 'ظرفیت و موجودی انبارهای بنادر',
    status: 'missing',
    description:
      'هیچ داده‌ای از ظرفیت ذخیره‌سازی، سطح موجودی انبارهای بنادر یا موجودی راهبردی مواد اولیه در دسترس نیست. حلقه «انبار» در این حوزه عملاً فاقد داده است.',
    datasetIds: [],
    stageNote: 'انبار · شکاف کامل داده‌ای در حلقه دوم زنجیره',
  },
  {
    id: 10,
    title: 'اطلاعات شناورها و کشتی‌ها',
    status: 'missing',
    description:
      'داده واقعی ناوگان و مشخصات شناورها موجود نیست؛ تنها رده شناور پیش‌بینی‌شده (کشتی فله‌بر یا نفتکش) در ۵۵٫۵۹٪ رکوردها برآورد شده است.',
    datasetIds: ['trade-1y'],
    stageNote: 'مواد اولیه · بدون مشخصات واقعی ناوگان یا AIS',
  },
  {
    id: 11,
    title: 'داده‌های سری زمانی',
    status: 'partial',
    description:
      'داده‌های تجارت ۱۸ گروه کالایی برای بازه شش‌ساله ۲۰۱۹ تا ۲۰۲۴ (۷۹۰٬۷۷۹ رکورد) و داده‌های تولید FAOSTAT برای سال‌های ۱۹۶۱ تا ۲۰۲۴ گردآوری شده است؛ اما ارتباط قطعی با ۱۴ کالای اصلی مشخص نیست.',
    datasetIds: ['trade-ts'],
    stageNote: 'مواد اولیه · عدم هم‌ترازی کامل نگاشت HS4 و HS6',
    deepLink: { label: 'مقایسه تولید محصولات در طول زمان', to: '/trade/compare' },
  },
  {
    id: 12,
    title: 'داده‌های زنده',
    status: 'missing',
    description: 'هیچ جریان داده برخط، ردیابی لحظه‌ای کشتی‌ها یا دریافت خودکار گمرکی در این مرحله متصل نیست.',
    datasetIds: [],
    stageNote: 'مواد اولیه و انبار · به‌روزرسانی دوره‌ای دستی',
  },
]

export const DATASET_PROFILES: DatasetProfile[] = [
  {
    id: 'ports',
    title: 'داده‌های بنادر',
    shortTitle: 'بنادر',
    entityName: 'Port',
    summary: 'داده‌های جامع مشخصات و موقعیت بنادر در سراسر جهان.',
    importantFields: 'هر ردیف مربوط به یک بندر متمایز است و شامل نام بندر، کشور، موقعیت جغرافیایی و نوع کارکرد می‌شود.',
    recordCount: 17506,
    lastUpdated: '۱۴۰۵/۰۳/۱۷',
    daysAgo: 79,
    needsAttention: true,
    rules: [
      {
        id: 'ports-no-traffic',
        title: 'بندرهای فاقد داده ترافیک دریایی',
        type: 'missing',
        failedCount: 17456,
        totalCount: 17506,
        percent: 99.71,
        note: '۱۷٬۴۵۶ رکورد از ۱۷٬۵۰۶ رکورد بررسی‌شده این قاعده را رد کرده‌اند.',
      },
      {
        id: 'ports-invalid-geo',
        title: 'موقعیت جغرافیایی نامعتبر',
        type: 'missing',
        failedCount: 4411,
        totalCount: 17506,
        percent: 25.2,
        note: '۴٬۴۱۱ رکورد از ۱۷٬۵۰۶ رکورد بررسی‌شده فاقد مختصات جغرافیایی معتبر هستند.',
      },
      {
        id: 'ports-unknown-country',
        title: 'کشورهای نامشخص',
        type: 'invalid',
        failedCount: 24,
        totalCount: 17506,
        percent: 0.14,
        note: '۲۴ رکورد از ۱۷٬۵۰۶ رکورد بررسی‌شده کشور نامشخص دارند.',
      },
    ],
    specs: [
      { label: 'تعداد کشورهای متمایز', value: '۲۳۱ کشور' },
      { label: 'ناحیه متمایز بنادر', value: '۲۱ ناحیه' },
      { label: 'بندرهای دارای ترافیک دریایی', value: '۵۰ بندر' },
      { label: 'تاریخ آخرین به‌روزرسانی داده', value: '۱۴۰۵/۰۳/۱۷' },
    ],
    deepLink: { label: 'مشاهده بنادر در نقشه مسیرها', to: '/trade/routes' },
  },
  {
    id: 'trade-1y',
    title: 'داده‌های جریان تجارت در یک سال میلادی',
    shortTitle: 'جریان تجارت ۱ساله',
    entityName: 'TradeFlow',
    summary: 'داده‌های ماهانه تجارت ۱۴ کالای اساسی همراه با مسیر دریایی پیش‌بینی‌شده.',
    importantFields:
      'هر ردیف یک معامله ماهانه (صادرات/واردات) است و شامل کشور مبدأ و مقصد، کالا و کد تعرفه (HS4)، ارزش و وزن، ماه و سال، بنادر بارگیری و تخلیه، گلوگاه‌ها، نوع محموله و رده شناور می‌شود.',
    recordCount: 281701,
    lastUpdated: '۱۴۰۵/۰۳/۱۶',
    daysAgo: 80,
    needsAttention: true,
    rules: [
      {
        id: 't1y-vessel',
        title: 'تجارت‌های فاقد رده شناور پیش‌بینی‌شده',
        type: 'missing',
        failedCount: 125094,
        totalCount: 281701,
        percent: 44.41,
        note: '۱۲۵٬۰۹۴ رکورد از ۲۸۱٬۷۰۱ رکورد بررسی‌شده فاقد برآورد رده شناور هستند.',
      },
      {
        id: 't1y-route',
        title: 'تجارت‌های فاقد مسیر پیش‌بینی‌شده',
        type: 'missing',
        failedCount: 116165,
        totalCount: 281701,
        percent: 41.24,
        note: '۱۱۶٬۱۶۵ رکورد از ۲۸۱٬۷۰۱ رکورد فاقد مسیر دریایی نگاشت‌شده هستند.',
      },
      {
        id: 't1y-chokepoint',
        title: 'تجارت‌های فاقد گلوگاه پیش‌بینی‌شده',
        type: 'missing',
        failedCount: 116165,
        totalCount: 281701,
        percent: 41.24,
        note: '۱۱۶٬۱۶۵ رکورد از ۲۸۱٬۷۰۱ رکورد گلوگاه عبوری مشخص ندارند.',
      },
      {
        id: 't1y-mode',
        title: 'تجارت‌های فاقد نوع مسیر حمل‌ونقل پیش‌بینی‌شده',
        type: 'missing',
        failedCount: 112896,
        totalCount: 281701,
        percent: 40.08,
        note: '۱۱۲٬۸۹۶ رکورد از ۲۸۱٬۷۰۱ رکورد نوع مسیر حمل‌ونقل پیش‌بینی‌شده ندارند.',
      },
      {
        id: 't1y-importer',
        title: 'کشورهای واردکننده نامشخص',
        type: 'invalid',
        failedCount: 26060,
        totalCount: 281701,
        percent: 9.25,
        note: '۲۶٬۰۶۰ رکورد از ۲۸۱٬۷۰۱ رکورد کشور واردکننده نامشخص یا نامعتبر دارند.',
      },
      {
        id: 't1y-distance',
        title: 'تجارت‌های فاقد مسافت معتبر در مسیر شناسایی‌شده',
        type: 'missing',
        failedCount: 2231,
        totalCount: 165536,
        percent: 1.35,
        note: '۲٬۲۳۱ رکورد از ۱۶۵٬۵۳۶ مسیر شناسایی‌شده مسافت معتبر ندارند.',
      },
      {
        id: 't1y-weight',
        title: 'تجارت‌های فاقد وزن محموله',
        type: 'missing',
        failedCount: 3257,
        totalCount: 281701,
        percent: 1.16,
        note: '۳٬۲۵۷ رکورد از ۲۸۱٬۷۰۱ رکورد فاقد مقدار وزن معتبر هستند.',
      },
    ],
    coOccurringNote:
      'نبود مسیر پیش‌بینی‌شده عامل اصلی خالی ماندن گلوگاه (۴۱٫۲۴٪)، نوع مسیر (۴۰٫۰۸٪) و رده شناور (۴۴٫۴۱٪) است؛ بنابراین تکمیل داده مسیر، هر چهار شاخص را به‌طور هم‌زمان بهبود می‌دهد.',
    specs: [
      { label: 'بازه زمانی داده‌ها', value: '۲۰۲۵/۰۵ تا ۲۰۲۶/۰۴' },
      { label: 'کشورهای واردکننده متمایز', value: '۲۳۱ کشور' },
      { label: 'کشورهای صادرکننده متمایز', value: '۷۸ کشور' },
      { label: 'تعداد کالاهای متمایز', value: '۱۴ کالای اساسی' },
      { label: 'سطح طبقه‌بندی کالا', value: 'کد تعرفه گمرکی چهار رقمی (HS4)' },
      { label: 'گلوگاه‌های متمایز شناسایی‌شده', value: '۱۱ گلوگاه حیاتی' },
      { label: 'انواع جریان تجارت', value: 'صادرات · واردات · صادرات مجدد · واردات مجدد' },
      { label: 'انواع رده شناور پیش‌بینی‌شده', value: 'رده کشتی فله‌بر · رده نفتکش' },
      { label: 'انواع محموله پیش‌بینی‌شده', value: 'کیسه‌ای یا کانتینری · فله خشک · فله مایع' },
      { label: 'طبقه‌بندی مسیر بدون نگاشت', value: 'احتمالاً دریایی · دریایی + جاده‌ای · احتمالاً جاده‌ای' },
      { label: 'تاریخ آخرین به‌روزرسانی داده', value: '۱۴۰۵/۰۳/۱۶' },
    ],
    deepLink: { label: 'بررسی در نقشه مسیرها', to: '/trade/routes' },
  },
  {
    id: 'trade-ts',
    title: 'داده‌های سری زمانی جریان تجارت',
    shortTitle: 'سری زمانی تجارت',
    entityName: 'GlobalTradeFlow',
    summary: 'سری زمانی سالانه تجارت ۱۸ گروه کالای اساسی در بازه ۲۰۱۹ تا ۲۰۲۴.',
    importantFields:
      'هر ردیف یک معامله سالانه (صادرات/واردات) است و شامل کشور مبدأ و مقصد، کالا و کد تعرفه (HS6)، ارزش، وزن و سال معامله می‌شود.',
    recordCount: 790779,
    lastUpdated: '۱۴۰۵/۰۶/۰۶',
    daysAgo: 60,
    needsAttention: false,
    rules: [
      {
        id: 'tts-exporter',
        title: 'کشورهای صادرکننده نامشخص',
        type: 'invalid',
        failedCount: 93514,
        totalCount: 790779,
        percent: 11.83,
        note: '۹۳٬۵۱۴ رکورد از ۷۹۰٬۷۷۹ رکورد بررسی‌شده کشور صادرکننده نامشخص دارند.',
      },
      {
        id: 'tts-importer',
        title: 'کشورهای واردکننده نامشخص',
        type: 'invalid',
        failedCount: 60229,
        totalCount: 790779,
        percent: 7.62,
        note: '۶۰٬۲۲۹ رکورد از ۷۹۰٬۷۷۹ رکورد بررسی‌شده کشور واردکننده نامشخص دارند.',
      },
      {
        id: 'tts-weight',
        title: 'تجارت‌های فاقد وزن محموله',
        type: 'missing',
        failedCount: 917,
        totalCount: 790779,
        percent: 0.12,
        note: '۹۱۷ رکورد از ۷۹۰٬۷۷۹ رکورد وزن محموله ثبت‌شده ندارند.',
      },
    ],
    specs: [
      { label: 'بازه زمانی داده‌ها', value: '۲۰۱۹ تا ۲۰۲۴' },
      { label: 'کشورهای واردکننده متمایز', value: '۲۳۱ کشور' },
      { label: 'کشورهای صادرکننده متمایز', value: '۲۳۰ کشور' },
      { label: 'گروه‌های متمایز کالاها', value: '۱۸ گروه کالایی' },
      { label: 'تعداد کالاهای متمایز', value: '۳۸ کالا' },
      { label: 'سطح طبقه‌بندی کالا', value: 'کد تعرفه گمرکی شش رقمی (HS6)' },
      { label: 'نسخه کد تعرفه گمرکی', value: 'HS 2017 · HS 2022' },
      { label: 'انواع جریان تجارت', value: 'صادرات · واردات' },
      { label: 'تاریخ آخرین به‌روزرسانی داده', value: '۱۴۰۵/۰۶/۰۶' },
    ],
    deepLink: { label: 'تحلیل سری زمانی در جریان تجارت', to: '/trade/trends' },
  },
]

// ── Statistical Charts Data (from screenshot 4 & IA §5.3–5.4) ─────────────

export interface MonthlyTradeStat {
  key: string
  labelFa: string
  tradesCount: number
  valueBillionUsd: number
  weightMillionTonnes: number
  incomplete?: boolean
}

export const MONTHLY_TRADE_ACTIVITY: MonthlyTradeStat[] = [
  { key: '2025-05', labelFa: 'مه ۲۵', tradesCount: 25480, valueBillionUsd: 26.8, weightMillionTonnes: 695 },
  { key: '2025-06', labelFa: 'ژوئن ۲۵', tradesCount: 25120, valueBillionUsd: 26.5, weightMillionTonnes: 688 },
  { key: '2025-07', labelFa: 'ژوئیه ۲۵', tradesCount: 25390, valueBillionUsd: 26.9, weightMillionTonnes: 702 },
  { key: '2025-08', labelFa: 'اوت ۲۵', tradesCount: 25610, valueBillionUsd: 27.6, weightMillionTonnes: 718 },
  { key: '2025-09', labelFa: 'سپتامبر ۲۵', tradesCount: 24750, valueBillionUsd: 26.1, weightMillionTonnes: 680 },
  { key: '2025-10', labelFa: 'اکتبر ۲۵', tradesCount: 25310, valueBillionUsd: 27.1, weightMillionTonnes: 694 },
  { key: '2025-11', labelFa: 'نوامبر ۲۵', tradesCount: 24420, valueBillionUsd: 25.0, weightMillionTonnes: 652 },
  { key: '2025-12', labelFa: 'دسامبر ۲۵', tradesCount: 25040, valueBillionUsd: 26.4, weightMillionTonnes: 678 },
  { key: '2026-01', labelFa: 'ژانویه ۲۶', tradesCount: 23810, valueBillionUsd: 24.3, weightMillionTonnes: 625 },
  { key: '2026-02', labelFa: 'فوریه ۲۶', tradesCount: 22950, valueBillionUsd: 22.9, weightMillionTonnes: 582 },
  { key: '2026-03', labelFa: 'مارس ۲۶', tradesCount: 21490, valueBillionUsd: 20.6, weightMillionTonnes: 530, incomplete: true },
  { key: '2026-04', labelFa: 'آوریل ۲۶', tradesCount: 16331, valueBillionUsd: 16.2, weightMillionTonnes: 412, incomplete: true },
]

export interface AnnualTradeStat {
  year: number
  labelFa: string
  tradesCount: number
  valueBillionUsd: number
  weightMillionTonnes: number
}

export const ANNUAL_GLOBAL_TRADE: AnnualTradeStat[] = [
  { year: 2019, labelFa: '۲۰۱۹', tradesCount: 109420, valueBillionUsd: 78.4, weightMillionTonnes: 4380 },
  { year: 2020, labelFa: '۲۰۲۰', tradesCount: 108150, valueBillionUsd: 80.2, weightMillionTonnes: 4510 },
  { year: 2021, labelFa: '۲۰۲۱', tradesCount: 112640, valueBillionUsd: 101.6, weightMillionTonnes: 4980 },
  { year: 2022, labelFa: '۲۰۲۲', tradesCount: 111890, valueBillionUsd: 113.2, weightMillionTonnes: 4820 },
  { year: 2023, labelFa: '۲۰۲۳', tradesCount: 108540, valueBillionUsd: 107.8, weightMillionTonnes: 4790 },
  { year: 2024, labelFa: '۲۰۲۴', tradesCount: 87136, valueBillionUsd: 97.6, weightMillionTonnes: 4710 },
]

export interface ShareSlice {
  id: string
  label: string
  share: number
  count: number
  color: string
  valueMillionUsd?: number
  valueBillionUsd?: number
  weightMillionTonnes?: number
  hsCodes?: { code: string; name: string }[]
}

export const COMMODITY_COLOR_MAP = {
  coffee: '#2563eb',
  sugar: '#0d9488',
  rice: '#ea580c',
  riceLight: '#fb923c',
  fertilizer: '#d97706',
  corn: '#7c3aed',
  lpg: '#0284c7',
  palmOil: '#16a34a',
  wheat: '#e11d48',
  soybean: '#4f46e5',
  soybeanAlt: '#6366f1',
  soybeanMeal: '#3730a3',
  soybeanOil: '#10b981',
  cocoa: '#0891b2',
  coal: '#b45309',
  crude: '#475569',
  iron: '#be123c',
  copper: '#14b8a6',
  veal: '#dc2626',
  beef: '#b91c1c',
  poultryFrozen: '#ec4899',
  poultryFresh: '#db2777',
  barley: '#f59e0b',
  sunflowerOil: '#eab308',
  canolaOil: '#06b6d4',
  otherOils: '#8b5cf6',
  otherGroups: '#94a3b8',
} as const

export const COMMODITIES_14_TOTAL = 253469
export const COMMODITIES_14_SHARES: ShareSlice[] = [
  { id: 'coffee', label: 'قهوه', share: 18.4, count: 46638, color: COMMODITY_COLOR_MAP.coffee, valueBillionUsd: 52.4, weightMillionTonnes: 312.6 },
  { id: 'sugar', label: 'شکر', share: 13.5, count: 34218, color: COMMODITY_COLOR_MAP.sugar, valueBillionUsd: 38.9, weightMillionTonnes: 748.4 },
  { id: 'copper', label: 'سنگ مس و سایر اقلام', share: 9.7, count: 24588, color: COMMODITY_COLOR_MAP.copper, valueBillionUsd: 31.6, weightMillionTonnes: 492.8 },
  { id: 'rice', label: 'برنج', share: 9.2, count: 23319, color: COMMODITY_COLOR_MAP.rice, valueBillionUsd: 29.4, weightMillionTonnes: 618.2 },
  { id: 'fertilizer', label: 'کودهای نیتروژنه', share: 8.4, count: 21291, color: COMMODITY_COLOR_MAP.fertilizer, valueBillionUsd: 21.8, weightMillionTonnes: 540.5 },
  { id: 'corn', label: 'ذرت', share: 7.5, count: 19010, color: COMMODITY_COLOR_MAP.corn, valueBillionUsd: 24.1, weightMillionTonnes: 985.4 },
  { id: 'lpg', label: 'گاز نفتی', share: 7.3, count: 18503, color: COMMODITY_COLOR_MAP.lpg, valueBillionUsd: 27.6, weightMillionTonnes: 468.9 },
  { id: 'palm-oil', label: 'روغن پالم', share: 5.2, count: 13180, color: COMMODITY_COLOR_MAP.palmOil, valueBillionUsd: 16.9, weightMillionTonnes: 384.2 },
  { id: 'wheat', label: 'گندم', share: 4.6, count: 11660, color: COMMODITY_COLOR_MAP.wheat, valueBillionUsd: 18.4, weightMillionTonnes: 824.7 },
  { id: 'soybean', label: 'سویا', share: 4.4, count: 11153, color: COMMODITY_COLOR_MAP.soybean, valueBillionUsd: 17.2, weightMillionTonnes: 642.1 },
  { id: 'cocoa', label: 'دانه کاکائو', share: 3.8, count: 9632, color: COMMODITY_COLOR_MAP.cocoa, valueBillionUsd: 14.3, weightMillionTonnes: 148.6 },
  { id: 'coal', label: 'زغال‌سنگ', share: 3.7, count: 9378, color: COMMODITY_COLOR_MAP.coal, valueBillionUsd: 12.8, weightMillionTonnes: 912.3 },
  { id: 'crude', label: 'نفت خام', share: 2.4, count: 6083, color: COMMODITY_COLOR_MAP.crude, valueBillionUsd: 22.9, weightMillionTonnes: 694.5 },
  { id: 'iron', label: 'سنگ آهن', share: 1.9, count: 4816, color: COMMODITY_COLOR_MAP.iron, valueBillionUsd: 9.7, weightMillionTonnes: 758.1 },
]

export const COMMODITY_GROUPS_18_TOTAL = 637776
export const COMMODITY_GROUPS_18_SHARES: Record<string, ShareSlice[]> = {
  all: [
    {
      id: 'raw-sugar',
      label: 'شکر خام نیشکر',
      share: 10.0,
      count: 85123,
      color: COMMODITY_COLOR_MAP.sugar,
      valueMillionUsd: 43.32,
      weightMillionTonnes: 1432.32,
      hsCodes: [
        { code: '۱۷۰۱۱۴', name: 'شکر خام نیشکر' },
        { code: '۱۷۰۱۱۳', name: 'شکر نیشکر بدون افزودنی' },
      ],
    },
    {
      id: 'palm-rbd',
      label: 'روغن خام پالم و RBD',
      share: 12.9,
      count: 82273,
      color: COMMODITY_COLOR_MAP.palmOil,
      valueMillionUsd: 51.84,
      weightMillionTonnes: 1680.45,
      hsCodes: [
        { code: '۱۵۱۱۱۰', name: 'روغن پالم خام' },
        { code: '۱۵۱۱۹۰', name: 'روغن پالم تصفیه‌شده (RBD)' },
      ],
    },
    {
      id: 'soy-oil',
      label: 'روغن سویا خام',
      share: 7.3,
      count: 58673,
      color: COMMODITY_COLOR_MAP.soybeanOil,
      valueMillionUsd: 34.18,
      weightMillionTonnes: 1124.6,
      hsCodes: [{ code: '۱۵۰۲۳', name: 'روغن سویا خام' }],
    },
    {
      id: 'veal',
      label: 'گوشت گوساله',
      share: 10.2,
      count: 65053,
      color: COMMODITY_COLOR_MAP.veal,
      valueMillionUsd: 39.6,
      weightMillionTonnes: 980.15,
      hsCodes: [{ code: '۰۲۰۱۱۵', name: 'گوشت گوساله تازه یا منجمد' }],
    },
    {
      id: 'beef',
      label: 'گوشت گاو',
      share: 8.2,
      count: 52298,
      color: COMMODITY_COLOR_MAP.beef,
      valueMillionUsd: 31.45,
      weightMillionTonnes: 842.7,
      hsCodes: [{ code: '۰۲۰۲۳۰', name: 'گوشت گاو بدون استخوان منجمد' }],
    },
    {
      id: 'chicken-frozen',
      label: 'گوشت مرغ منجمد',
      share: 7.6,
      count: 48471,
      color: COMMODITY_COLOR_MAP.poultryFrozen,
      valueMillionUsd: 26.8,
      weightMillionTonnes: 915.4,
      hsCodes: [{ code: '۰۲۰۷۱۲', name: 'مرغ منجمد کامل' }],
    },
    {
      id: 'rice-semi',
      label: 'برنج نیمه‌سفید',
      share: 6.8,
      count: 43369,
      color: COMMODITY_COLOR_MAP.rice,
      valueMillionUsd: 28.92,
      weightMillionTonnes: 1210.8,
      hsCodes: [{ code: '۱۰۰۶۳۰', name: 'برنج نیمه‌سفید یا سفیدشده' }],
    },
    {
      id: 'rice-white',
      label: 'برنج کاملاً سفیدشده',
      share: 6.8,
      count: 43369,
      color: COMMODITY_COLOR_MAP.riceLight,
      valueMillionUsd: 27.54,
      weightMillionTonnes: 1185.2,
      hsCodes: [{ code: '۱۰۰۶۳۰', name: 'برنج کاملاً سفیدشده' }],
    },
    {
      id: 'other-oils',
      label: 'سایر روغن‌های خوراکی خام',
      share: 4.7,
      count: 29975,
      color: COMMODITY_COLOR_MAP.otherOils,
      valueMillionUsd: 19.76,
      weightMillionTonnes: 642.1,
      hsCodes: [{ code: '۱۵۱۵۹۰', name: 'سایر روغن‌های نباتی خام' }],
    },
    {
      id: 'feed-corn',
      label: 'ذرت خوراکی دامی',
      share: 4.0,
      count: 25511,
      color: COMMODITY_COLOR_MAP.corn,
      valueMillionUsd: 17.4,
      weightMillionTonnes: 1094.5,
      hsCodes: [{ code: '۱۰۰۵۹۰', name: 'ذرت دامی غیربذر' }],
    },
    {
      id: 'chicken-fresh',
      label: 'گوشت مرغ تازه یا سرد',
      share: 3.7,
      count: 23598,
      color: COMMODITY_COLOR_MAP.poultryFresh,
      valueMillionUsd: 14.8,
      weightMillionTonnes: 498.3,
      hsCodes: [{ code: '۰۲۰۷۱۱', name: 'گوشت مرغ تازه یا سرد' }],
    },
    {
      id: 'barley-feed',
      label: 'جو دامی',
      share: 3.7,
      count: 23598,
      color: COMMODITY_COLOR_MAP.barley,
      valueMillionUsd: 13.25,
      weightMillionTonnes: 874.6,
      hsCodes: [{ code: '۱۰۰۳۹۰', name: 'جو خوراکی و دامی' }],
    },
    {
      id: 'soy-proc',
      label: 'سویای فرآوری‌شده',
      share: 3.3,
      count: 21047,
      color: COMMODITY_COLOR_MAP.soybean,
      valueMillionUsd: 12.9,
      weightMillionTonnes: 615.4,
      hsCodes: [{ code: '۱۲۰۱۹۰', name: 'دانه سویا فرآوری‌شده' }],
    },
    {
      id: 'soy-other',
      label: 'سویا (سایر)',
      share: 3.2,
      count: 20409,
      color: COMMODITY_COLOR_MAP.soybeanAlt,
      valueMillionUsd: 12.1,
      weightMillionTonnes: 589.2,
      hsCodes: [{ code: '۱۲۰۱۱۰', name: 'دانه سویا بذر و سایر' }],
    },
    {
      id: 'wheat',
      label: 'گندم',
      share: 2.9,
      count: 18496,
      color: COMMODITY_COLOR_MAP.wheat,
      valueMillionUsd: 11.4,
      weightMillionTonnes: 742.8,
      hsCodes: [{ code: '۱۰۰۱۹۹', name: 'گندم و مخلوط گندم و چاودار' }],
    },
    {
      id: 'sunflower-oil',
      label: 'روغن خام آفتابگردان',
      share: 2.9,
      count: 18496,
      color: COMMODITY_COLOR_MAP.sunflowerOil,
      valueMillionUsd: 11.85,
      weightMillionTonnes: 412.6,
      hsCodes: [{ code: '۱۵۱۲۱۱', name: 'روغن خام آفتابگردان' }],
    },
    {
      id: 'soy-meal',
      label: 'کنجاله سویا',
      share: 2.9,
      count: 18496,
      color: COMMODITY_COLOR_MAP.soybeanMeal,
      valueMillionUsd: 10.75,
      weightMillionTonnes: 685.3,
      hsCodes: [{ code: '۲۳۰۴۰۰', name: 'کنجاله و آرد سویا' }],
    },
    {
      id: 'rapeseed-oil',
      label: 'روغن خام کلزا یا کانولا',
      share: 2.6,
      count: 16582,
      color: COMMODITY_COLOR_MAP.canolaOil,
      valueMillionUsd: 9.95,
      weightMillionTonnes: 348.9,
      hsCodes: [{ code: '۱۵۱۴۱۱', name: 'روغن کلزا خام کم‌اروسیک' }],
    },
  ],
  '2024': [
    {
      id: 'raw-sugar',
      label: 'شکر خام نیشکر',
      share: 10.4,
      count: 9062,
      color: COMMODITY_COLOR_MAP.sugar,
      valueMillionUsd: 6.42,
      weightMillionTonnes: 218.5,
      hsCodes: [{ code: '۱۷۰۱۱۴', name: 'شکر خام نیشکر' }],
    },
    {
      id: 'palm-rbd',
      label: 'روغن خام پالم و RBD',
      share: 13.4,
      count: 11676,
      color: COMMODITY_COLOR_MAP.palmOil,
      valueMillionUsd: 8.15,
      weightMillionTonnes: 264.2,
      hsCodes: [{ code: '۱۵۱۱۱۰', name: 'روغن پالم خام' }],
    },
    {
      id: 'soy-oil',
      label: 'روغن سویا خام',
      share: 7.5,
      count: 6535,
      color: COMMODITY_COLOR_MAP.soybeanOil,
      valueMillionUsd: 5.12,
      weightMillionTonnes: 171.4,
      hsCodes: [{ code: '۱۵۰۲۳', name: 'روغن سویا خام' }],
    },
    {
      id: 'veal',
      label: 'گوشت گوساله',
      share: 10.6,
      count: 9236,
      color: COMMODITY_COLOR_MAP.veal,
      valueMillionUsd: 6.1,
      weightMillionTonnes: 148.9,
      hsCodes: [{ code: '۰۲۰۱۱۵', name: 'گوشت گوساله' }],
    },
    {
      id: 'beef',
      label: 'گوشت گاو',
      share: 8.5,
      count: 7407,
      color: COMMODITY_COLOR_MAP.beef,
      valueMillionUsd: 4.95,
      weightMillionTonnes: 129.6,
      hsCodes: [{ code: '۰۲۰۲۳۰', name: 'گوشت گاو منجمد' }],
    },
    {
      id: 'chicken-frozen',
      label: 'گوشت مرغ منجمد',
      share: 7.9,
      count: 6884,
      color: COMMODITY_COLOR_MAP.poultryFrozen,
      valueMillionUsd: 4.18,
      weightMillionTonnes: 142.3,
      hsCodes: [{ code: '۰۲۰۷۱۲', name: 'مرغ منجمد' }],
    },
    {
      id: 'rice-semi',
      label: 'برنج نیمه‌سفید',
      share: 6.6,
      count: 5751,
      color: COMMODITY_COLOR_MAP.rice,
      valueMillionUsd: 4.42,
      weightMillionTonnes: 184.7,
      hsCodes: [{ code: '۱۰۰۶۳۰', name: 'برنج نیمه‌سفید' }],
    },
    {
      id: 'rice-white',
      label: 'برنج کاملاً سفیدشده',
      share: 6.4,
      count: 5577,
      color: COMMODITY_COLOR_MAP.riceLight,
      valueMillionUsd: 4.11,
      weightMillionTonnes: 176.2,
      hsCodes: [{ code: '۱۰۰۶۳۰', name: 'برنج سفیدشده' }],
    },
    {
      id: 'other-oils',
      label: 'سایر روغن‌های خوراکی خام',
      share: 4.9,
      count: 4270,
      color: COMMODITY_COLOR_MAP.otherOils,
      valueMillionUsd: 3.05,
      weightMillionTonnes: 98.4,
      hsCodes: [{ code: '۱۵۱۵۹۰', name: 'سایر روغن‌های خام' }],
    },
    {
      id: 'other-groups',
      label: 'سایر گروه‌های کالایی',
      share: 23.8,
      count: 20738,
      color: COMMODITY_COLOR_MAP.otherGroups,
      valueMillionUsd: 14.2,
      weightMillionTonnes: 495.8,
      hsCodes: [{ code: '۱۰۰۱–۲۳۰۴', name: 'سایر گروه‌های کالایی' }],
    },
  ],
  '2023': [
    {
      id: 'raw-sugar',
      label: 'شکر خام نیشکر',
      share: 9.8,
      count: 10637,
      color: COMMODITY_COLOR_MAP.sugar,
      valueMillionUsd: 7.45,
      weightMillionTonnes: 251.3,
      hsCodes: [{ code: '۱۷۰۱۱۴', name: 'شکر خام نیشکر' }],
    },
    {
      id: 'palm-rbd',
      label: 'روغن خام پالم و RBD',
      share: 13.1,
      count: 14219,
      color: COMMODITY_COLOR_MAP.palmOil,
      valueMillionUsd: 9.64,
      weightMillionTonnes: 312.8,
      hsCodes: [{ code: '۱۵۱۱۱۰', name: 'روغن پالم خام' }],
    },
    {
      id: 'soy-oil',
      label: 'روغن سویا خام',
      share: 7.2,
      count: 7815,
      color: COMMODITY_COLOR_MAP.soybeanOil,
      valueMillionUsd: 5.9,
      weightMillionTonnes: 198.2,
      hsCodes: [{ code: '۱۵۰۲۳', name: 'روغن سویا خام' }],
    },
    {
      id: 'veal',
      label: 'گوشت گوساله',
      share: 10.3,
      count: 11180,
      color: COMMODITY_COLOR_MAP.veal,
      valueMillionUsd: 7.24,
      weightMillionTonnes: 174.5,
      hsCodes: [{ code: '۰۲۰۱۱۵', name: 'گوشت گوساله' }],
    },
    {
      id: 'beef',
      label: 'گوشت گاو',
      share: 8.3,
      count: 9009,
      color: COMMODITY_COLOR_MAP.beef,
      valueMillionUsd: 5.82,
      weightMillionTonnes: 152.1,
      hsCodes: [{ code: '۰۲۰۲۳۰', name: 'گوشت گاو منجمد' }],
    },
    {
      id: 'chicken-frozen',
      label: 'گوشت مرغ منجمد',
      share: 7.5,
      count: 8141,
      color: COMMODITY_COLOR_MAP.poultryFrozen,
      valueMillionUsd: 4.91,
      weightMillionTonnes: 168.4,
      hsCodes: [{ code: '۰۲۰۷۱۲', name: 'مرغ منجمد' }],
    },
    {
      id: 'rice-semi',
      label: 'برنج نیمه‌سفید',
      share: 6.9,
      count: 7489,
      color: COMMODITY_COLOR_MAP.rice,
      valueMillionUsd: 5.18,
      weightMillionTonnes: 215.9,
      hsCodes: [{ code: '۱۰۰۶۳۰', name: 'برنج نیمه‌سفید' }],
    },
    {
      id: 'rice-white',
      label: 'برنج کاملاً سفیدشده',
      share: 6.7,
      count: 7272,
      color: COMMODITY_COLOR_MAP.riceLight,
      valueMillionUsd: 4.89,
      weightMillionTonnes: 207.6,
      hsCodes: [{ code: '۱۰۰۶۳۰', name: 'برنج سفیدشده' }],
    },
    {
      id: 'other-oils',
      label: 'سایر روغن‌های خوراکی خام',
      share: 4.8,
      count: 5210,
      color: COMMODITY_COLOR_MAP.otherOils,
      valueMillionUsd: 3.64,
      weightMillionTonnes: 118.4,
      hsCodes: [{ code: '۱۵۱۵۹۰', name: 'سایر روغن‌های خام' }],
    },
    {
      id: 'other-groups',
      label: 'سایر گروه‌های کالایی',
      share: 25.4,
      count: 27568,
      color: COMMODITY_COLOR_MAP.otherGroups,
      valueMillionUsd: 16.9,
      weightMillionTonnes: 582.1,
      hsCodes: [{ code: '۱۰۰۱–۲۳۰۴', name: 'سایر گروه‌های کالایی' }],
    },
  ],
}

export interface ChokepointStatRow {
  id: string
  name: string
  tradesCount: number
  valueBillionUsd: number
  weightMillionTonnes: number
}

export const CHOKEPOINT_STATS_SUMMARY = {
  eligibleCount: 165536,
  eligiblePct: 58.8,
  calculatedCount: 105327,
  calculatedPct: 37.4,
  totalTradesBase: 281701,
}

export const CHOKEPOINT_STATS: ChokepointStatRow[] = [
  { id: 'gibraltar', name: 'تنگه جبل‌الطارق', tradesCount: 57817, valueBillionUsd: 254.74, weightMillionTonnes: 564.63 },
  { id: 'suez', name: 'کانال سوئز', tradesCount: 27090, valueBillionUsd: 143.2, weightMillionTonnes: 365.25 },
  { id: 'bab-el-mandeb', name: 'باب‌المندب', tradesCount: 24334, valueBillionUsd: 102.15, weightMillionTonnes: 258.2 },
  { id: 'bosporus', name: 'بسفر', tradesCount: 21131, valueBillionUsd: 89.39, weightMillionTonnes: 276.37 },
  { id: 'dardanelles', name: 'داردانل', tradesCount: 21131, valueBillionUsd: 89.39, weightMillionTonnes: 276.37 },
  { id: 'panama', name: 'کانال پاناما', tradesCount: 20525, valueBillionUsd: 378.42, weightMillionTonnes: 848.16 },
  { id: 'malacca', name: 'تنگه مالاکا', tradesCount: 15340, valueBillionUsd: 213.22, weightMillionTonnes: 496.0 },
  { id: 'hormuz', name: 'تنگه هرمز', tradesCount: 7785, valueBillionUsd: 262.27, weightMillionTonnes: 532.5 },
  { id: 'cape', name: 'مسیر دماغه امید نیک', tradesCount: 5117, valueBillionUsd: 154.28, weightMillionTonnes: 634.37 },
  { id: 'sunda', name: 'تنگه سوندا', tradesCount: 4198, valueBillionUsd: 150.69, weightMillionTonnes: 738.98 },
  { id: 'magellan', name: 'تنگه ماژلان / گذرگاه جنوب شیلی', tradesCount: 1770, valueBillionUsd: 34.02, weightMillionTonnes: 111.05 },
]

export const ALTERNATIVE_SCENARIOS = {
  totalScenarios: 221578,
  uniqueModes: 1,
  maxPerTrade: 2,
  slices: [
    { id: 'shortest', label: 'کوتاه‌ترین مسیر شبکه', share: 75.6, count: 167513, color: '#2563eb' },
    { id: 'no-panama', label: 'جایگزین بدون کانال پاناما', share: 7.6, count: 16840, color: '#ea580c' },
    { id: 'no-suez', label: 'جایگزین بدون کانال سوئز', share: 7.3, count: 16175, color: '#0d9488' },
    { id: 'no-malacca', label: 'جایگزین بدون تنگه مالاکا', share: 5.8, count: 12852, color: '#65a30d' },
    { id: 'no-south-africa', label: 'جایگزین بدون مسیر آفریقای جنوبی', share: 2.5, count: 5539, color: '#7c3aed' },
    { id: 'no-chile', label: 'جایگزین بدون گذرگاه شیلی', share: 0.9, count: 1994, color: '#d97706' },
  ],
}

export const PORT_TYPES_SUMMARY = {
  totalPorts: 17506,
  portsWithTraffic: 54,
  portsWithTrafficPctLabel: '۰٫۳٪',
  distinctCountries: 231,
  distinctZones: 21,
  maritimePct: 96.0,
  maritimeCount: 16813,
  otherPct: 3.95,
  otherBreakdown: [
    {
      id: 'inland',
      label: 'آبراه داخلی',
      count: 478,
      pctLabel: '۲٫۷۳٪',
      color: '#c7ccf9',
      badgeBg: '#d6dafb',
      badgeText: '#6f79d6',
    },
    {
      id: 'energy',
      label: 'پایانه انرژی',
      count: 141,
      pctLabel: '۰٫۸۱٪',
      color: '#7d8de8',
      badgeBg: '#7d8de8',
      badgeText: '#ffffff',
    },
    {
      id: 'container',
      label: 'بندر کانتینری',
      count: 51,
      pctLabel: '۰٫۲۹٪',
      color: '#4f65e3',
      badgeBg: '#4f65e3',
      badgeText: '#ffffff',
    },
    {
      id: 'transshipment',
      label: 'بندر ترانشیپمنت',
      count: 16,
      pctLabel: '۰٫۰۹٪',
      color: '#2546e0',
      badgeBg: '#2546e0',
      badgeText: '#ffffff',
    },
    {
      id: 'bulk',
      label: 'بندر بار فله',
      count: 5,
      pctLabel: '۰٫۰۳٪',
      color: '#1a286b',
      badgeBg: '#1a286b',
      badgeText: '#ffffff',
    },
    {
      id: 'lng',
      label: 'پایانه گاز طبیعی مایع شده',
      count: 1,
      pctLabel: '۰٫۰۱٪',
      color: '#0b112c',
      badgeBg: '#0b112c',
      badgeText: '#ffffff',
    },
  ],
}

export interface ProductionHistorySeries {
  productId: string
  productName: string
  metricId: 'production' | 'area' | 'yield'
  metricLabel: string
  unit: string
  years: number[]
  values: number[]
  countryCounts: number[]
}

const PROD_YEARS_64 = Array.from({ length: 64 }, (_, i) => 1961 + i)
function buildProdCurve(base: number, end: number, amp: number, seed: number): number[] {
  return PROD_YEARS_64.map((_, i) => {
    const t = i / 63
    const trend = base + (end - base) * Math.pow(t, 1.08)
    const wave = Math.sin(i * 0.42 + seed) * amp + Math.cos(i * 0.19 + seed) * (amp * 0.45)
    return Math.round(Math.max(base * 0.85, trend + wave) * 10) / 10
  })
}
function buildCountryCounts(start: number, end: number): number[] {
  return PROD_YEARS_64.map((_, i) => Math.round(start + ((end - start) * i) / 63))
}

export const PRODUCTION_HISTORY_SERIES: ProductionHistorySeries[] = [
  {
    productId: 'wheat',
    productName: 'گندم',
    metricId: 'production',
    metricLabel: 'میزان تولید',
    unit: 'میلیون تن',
    years: PROD_YEARS_64,
    values: buildProdCurve(220, 795, 16, 1),
    countryCounts: buildCountryCounts(102, 134),
  },
  {
    productId: 'rice',
    productName: 'برنج',
    metricId: 'production',
    metricLabel: 'میزان تولید',
    unit: 'میلیون تن',
    years: PROD_YEARS_64,
    values: buildProdCurve(215, 785, 11, 2.2),
    countryCounts: buildCountryCounts(96, 122),
  },
  {
    productId: 'corn',
    productName: 'ذرت',
    metricId: 'production',
    metricLabel: 'میزان تولید',
    unit: 'میلیون تن',
    years: PROD_YEARS_64,
    values: buildProdCurve(205, 1230, 24, 3.1),
    countryCounts: buildCountryCounts(128, 165),
  },
  {
    productId: 'soy',
    productName: 'سویا',
    metricId: 'production',
    metricLabel: 'میزان تولید',
    unit: 'میلیون تن',
    years: PROD_YEARS_64,
    values: buildProdCurve(27, 385, 9, 4.4),
    countryCounts: buildCountryCounts(52, 98),
  },
  {
    productId: 'wheat',
    productName: 'گندم',
    metricId: 'area',
    metricLabel: 'سطح برداشت‌شده',
    unit: 'میلیون هکتار',
    years: PROD_YEARS_64,
    values: buildProdCurve(204, 222, 5.5, 1.5),
    countryCounts: buildCountryCounts(102, 134),
  },
  {
    productId: 'rice',
    productName: 'برنج',
    metricId: 'area',
    metricLabel: 'سطح برداشت‌شده',
    unit: 'میلیون هکتار',
    years: PROD_YEARS_64,
    values: buildProdCurve(115, 166, 3.2, 2.7),
    countryCounts: buildCountryCounts(96, 122),
  },
  {
    productId: 'corn',
    productName: 'ذرت',
    metricId: 'area',
    metricLabel: 'سطح برداشت‌شده',
    unit: 'میلیون هکتار',
    years: PROD_YEARS_64,
    values: buildProdCurve(106, 206, 4.8, 3.4),
    countryCounts: buildCountryCounts(128, 165),
  },
  {
    productId: 'wheat',
    productName: 'گندم',
    metricId: 'yield',
    metricLabel: 'عملکرد در واحد سطح',
    unit: 'کیلوگرم در هکتار',
    years: PROD_YEARS_64,
    values: buildProdCurve(1080, 3580, 75, 1.9),
    countryCounts: buildCountryCounts(102, 134),
  },
  {
    productId: 'corn',
    productName: 'ذرت',
    metricId: 'yield',
    metricLabel: 'عملکرد در واحد سطح',
    unit: 'کیلوگرم در هکتار',
    years: PROD_YEARS_64,
    values: buildProdCurve(1930, 5970, 120, 3.9),
    countryCounts: buildCountryCounts(128, 165),
  },
]

// ── Knowledge Graph Schema: 12 Nodes & 25 Directed Edges ───────────────────

export const KNOWLEDGE_GRAPH_NODES: GraphNodeDef[] = [
  {
    id: 'Country',
    labelFa: 'کشور',
    labelEn: 'Country',
    category: 'place',
    zone: 'base',
    color: '#6d56c1',
    description: 'مبدأ، مقصد یا مالک بندر در مبادلات تجاری (۲۳۱ کشور واردکننده و ۲۳۰ صادرکننده متمایز).',
    recordsHint: '۲۳۱ کشور و قلمرو',
  },
  {
    id: 'Commodity',
    labelFa: 'کالا',
    labelEn: 'Commodity',
    category: 'commodity',
    zone: 'base',
    color: '#6d56c1',
    description: '۱۴ کالای اساسی پایه با کد تعرفه HS4 و پیوند سلسله‌مراتبی به زیرکالاها و گروه‌ها.',
    recordsHint: '۱۴ کالای اساسی',
  },
  {
    id: 'CommodityGroup',
    labelFa: 'گروه کالا',
    labelEn: 'CommodityGroup',
    category: 'commodity',
    zone: 'base',
    color: '#6d56c1',
    description: '۱۸ گروه کالایی شش‌رقمی (HS6) شامل ۳۸ کالا برای پایش سری زمانی ۶ ساله.',
    recordsHint: '۱۸ گروه کالایی',
  },
  {
    id: 'TradeFlow',
    labelFa: 'جریان تجارت',
    labelEn: 'TradeFlow',
    category: 'flow',
    zone: 'analytics',
    color: '#2563eb',
    description: 'تراکنش‌های ماهانه صادرات و واردات در بازه مه ۲۰۲۵ تا آوریل ۲۰۲۶ همراه با ارزش و وزن.',
    recordsHint: '۲۸۱٬۷۰۱ رکورد',
  },
  {
    id: 'TradeRoute',
    labelFa: 'نگاشت مسیر تجارت',
    labelEn: 'TradeRoute',
    category: 'network',
    zone: 'analytics',
    color: '#2563eb',
    description: 'گره رابط میان جریان تجارت، مسیر منتخب، سناریو و گلوگاه‌های عبوری.',
    recordsHint: '۱۶۵٬۵۳۶ نگاشت مسیر',
  },
  {
    id: 'GlobalTradeFlow',
    labelFa: 'جریان تجارت جهانی',
    labelEn: 'GlobalTradeFlow',
    category: 'flow',
    zone: 'analytics',
    color: '#2563eb',
    description: 'سری زمانی سالانه تجارت جهانی از ۲۰۱۹ تا ۲۰۲۴ به تفکیک کشور و گروه کالا.',
    recordsHint: '۷۹۰٬۷۷۹ رکورد',
  },
  {
    id: 'RouteScenario',
    labelFa: 'سناریوی مسیر',
    labelEn: 'RouteScenario',
    category: 'network',
    zone: 'analytics',
    color: '#2563eb',
    description: 'کوتاه‌ترین مسیر شبکه و ۵ سناریوی مسیر جایگزین بدون پاناما، سوئز، مالاکا، آفریقا و شیلی.',
    recordsHint: '۲۲۱٬۵۷۸ سناریو',
  },
  {
    id: 'Port',
    labelFa: 'بندر',
    labelEn: 'Port',
    category: 'place',
    zone: 'transport',
    color: '#0d9488',
    description: 'بنادر دریایی، آبراه داخلی، پایانه‌های انرژی و کانتینری با کشور و ناحیه مسیر.',
    recordsHint: '۱۷٬۵۰۶ بندر',
  },
  {
    id: 'Route',
    labelFa: 'مسیر',
    labelEn: 'Route',
    category: 'network',
    zone: 'transport',
    color: '#0d9488',
    description: 'مسیرهای دریایی محاسبه‌شده بین بنادر بارگیری و تخلیه در شبکه جهانی.',
    recordsHint: '۳٬۸۲۷ مسیر اصلی',
  },
  {
    id: 'Chokepoint',
    labelFa: 'گلوگاه',
    labelEn: 'Chokepoint',
    category: 'network',
    zone: 'transport',
    color: '#0d9488',
    description: '۱۱ گلوگاه راهبردی دریایی (جبل‌الطارق، سوئز، پاناما، هرمز، مالاکا و...) و پیوندهای میان‌گذرگاهی.',
    recordsHint: '۱۱ گلوگاه حیاتی',
  },
  {
    id: 'RouteZone',
    labelFa: 'ناحیه مسیر',
    labelEn: 'RouteZone',
    category: 'place',
    zone: 'transport',
    color: '#0d9488',
    description: '۲۱ ناحیه جغرافیایی دریانوردی که بنادر و بخش‌های مسیر در آن دسته‌بندی شده‌اند.',
    recordsHint: '۲۱ ناحیه متمایز',
  },
  {
    id: 'TransportMode',
    labelFa: 'روش حمل‌ونقل',
    labelEn: 'TransportMode',
    category: 'flow',
    zone: 'transport',
    color: '#0d9488',
    description: 'حالت حمل‌ونقل برآوردی و رده شناور پیش‌بینی‌شده (فله‌بر، نفتکش، کانتینری، ترکیبی).',
    recordsHint: '۴ دسته حمل‌ونقل',
  },
]

export const KNOWLEDGE_GRAPH_EDGES: GraphEdgeDef[] = [
  { id: 'e1', from: 'TradeFlow', to: 'Country', label: 'EXPORTED_FROM', labelFa: 'کشور صادرکننده', curveOffset: -20 },
  { id: 'e2', from: 'TradeFlow', to: 'Country', label: 'IMPORTED_TO', labelFa: 'کشور واردکننده', curveOffset: 16 },
  { id: 'e3', from: 'TradeFlow', to: 'Commodity', label: 'CARRIES_COMMODITY', labelFa: 'کالای معامله‌شده', curveOffset: -14 },
  { id: 'e4', from: 'TradeFlow', to: 'TransportMode', label: 'USES_MODE', labelFa: 'روش حمل‌ونقل', curveOffset: -28 },
  { id: 'e5', from: 'TradeFlow', to: 'Port', label: 'LOADS_AT', labelFa: 'بندر بارگیری', curveOffset: -18 },
  { id: 'e6', from: 'TradeFlow', to: 'Port', label: 'DISCHARGES_AT', labelFa: 'بندر تخلیه', curveOffset: 18 },
  { id: 'e7', from: 'TradeFlow', to: 'TradeRoute', label: 'MAPPED_TO_ROUTE', labelFa: 'نگاشت به مسیر', curveOffset: 24 },
  { id: 'e8', from: 'TradeRoute', to: 'Route', label: 'FOLLOWS_ROUTE', labelFa: 'مسیر انتخابی', curveOffset: -18 },
  { id: 'e9', from: 'TradeRoute', to: 'RouteScenario', label: 'UNDER_SCENARIO', labelFa: 'تحت سناریو', curveOffset: 14 },
  { id: 'e10', from: 'TradeRoute', to: 'Chokepoint', label: 'PASSES_CHOKEPOINT', labelFa: 'عبور از گلوگاه', curveOffset: -12 },
  { id: 'e11', from: 'TradeRoute', to: 'Port', label: 'ORIGIN_PORT', labelFa: 'بندر مبدأ مسیر', curveOffset: -20 },
  { id: 'e12', from: 'TradeRoute', to: 'Port', label: 'DEST_PORT', labelFa: 'بندر مقصد مسیر', curveOffset: 20 },
  { id: 'e13', from: 'Route', to: 'Port', label: 'CONNECTS_PORT', labelFa: 'اتصال بنادر', curveOffset: -16 },
  { id: 'e14', from: 'Route', to: 'Chokepoint', label: 'CROSSES_CHOKEPOINT', labelFa: 'تقاطع با گلوگاه', curveOffset: 14 },
  { id: 'e15', from: 'Route', to: 'RouteZone', label: 'TRAVERSES_ZONE', labelFa: 'عبور از ناحیه', curveOffset: 16 },
  { id: 'e16', from: 'Port', to: 'Country', label: 'LOCATED_IN', labelFa: 'استقرار در کشور', curveOffset: -36 },
  { id: 'e17', from: 'Port', to: 'RouteZone', label: 'IN_ROUTE_ZONE', labelFa: 'ناحیه دریایی بندر', curveOffset: 26 },
  { id: 'e18', from: 'Chokepoint', to: 'Country', label: 'BORDERS_COUNTRY', labelFa: 'هم‌مرز با کشور', curveOffset: 44 },
  { id: 'e19', from: 'Chokepoint', to: 'RouteZone', label: 'IN_ZONE', labelFa: 'ناحیه گلوگاه', curveOffset: 14 },
  { id: 'e20', from: 'Chokepoint', to: 'Chokepoint', label: 'ADJACENT_TO', labelFa: 'پیوند میان گلوگاه‌ها' },
  { id: 'e21', from: 'Commodity', to: 'Commodity', label: 'RELATED_COMMODITY', labelFa: 'هم‌بستگی کالایی' },
  { id: 'e22', from: 'Commodity', to: 'CommodityGroup', label: 'BELONGS_TO_GROUP', labelFa: 'عضو گروه کالا', curveOffset: -10 },
  { id: 'e23', from: 'GlobalTradeFlow', to: 'CommodityGroup', label: 'TRACKS_GROUP', labelFa: 'پایش گروه کالا', curveOffset: 12 },
  { id: 'e24', from: 'GlobalTradeFlow', to: 'Country', label: 'EXPORTER_IN_TS', labelFa: 'صادرکننده سری زمانی', curveOffset: -16 },
  { id: 'e25', from: 'GlobalTradeFlow', to: 'Country', label: 'IMPORTER_IN_TS', labelFa: 'واردکننده سری زمانی', curveOffset: 16 },
]
