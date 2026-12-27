import type { ReactNode } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudOff,
  Download,
  Inbox,
  Info,
  Lock,
  RefreshCcw,
  RefreshCw,
  SearchX,
  ShieldAlert,
  XCircle,
} from './icons'
import type { AppIcon } from './icons'
import './StateViews.css'

export type UIStateId =
  | 'default'
  | 'loading'
  | 'loaded'
  | 'empty'
  | 'no-results'
  | 'partial-data'
  | 'error'
  | 'disabled'
  | 'selected'
  | 'updating'
  | 'outdated'
  | 'no-access'
  | 'offline'
  | 'exporting'
  | 'export-failed'

export type UIStateGroup = 'data' | 'empty-error' | 'interaction' | 'export'

export interface UIStateSpec {
  id: UIStateId
  nameEn: string
  labelFa: string
  definition: string
  behavior: string
  group: UIStateGroup
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger'
}

export const UI_STATE_GROUPS: { id: 'all' | UIStateGroup; label: string }[] = [
  { id: 'all', label: 'همه وضعیت‌ها (۱۵)' },
  { id: 'data', label: 'دریافت و نمایش داده' },
  { id: 'empty-error', label: 'خالی، ناقص و خطا' },
  { id: 'interaction', label: 'تعامل، تازگی و دسترسی' },
  { id: 'export', label: 'خروجی و دریافت فایل' },
]

export const UI_STATE_SPECS: UIStateSpec[] = [
  {
    id: 'default',
    nameEn: 'Default',
    labelFa: 'حالت اولیه',
    definition: 'وضعیت اولیه',
    behavior: 'نمایش داده پیش‌فرض',
    group: 'data',
    tone: 'neutral',
  },
  {
    id: 'loading',
    nameEn: 'Loading',
    labelFa: 'در حال دریافت',
    definition: 'دریافت اطلاعات',
    behavior: 'نمایش Skeleton',
    group: 'data',
    tone: 'info',
  },
  {
    id: 'loaded',
    nameEn: 'Loaded',
    labelFa: 'دریافت موفق',
    definition: 'دریافت موفق',
    behavior: 'نمایش اطلاعات',
    group: 'data',
    tone: 'info',
  },
  {
    id: 'empty',
    nameEn: 'Empty',
    labelFa: 'بدون داده',
    definition: 'نبود داده',
    behavior: 'توضیح وضعیت',
    group: 'empty-error',
    tone: 'neutral',
  },
  {
    id: 'no-results',
    nameEn: 'No Results',
    labelFa: 'بدون نتیجه فیلتر',
    definition: 'نبود نتیجه فیلتر',
    behavior: 'پیشنهاد اصلاح فیلتر',
    group: 'empty-error',
    tone: 'info',
  },
  {
    id: 'partial-data',
    nameEn: 'Partial Data',
    labelFa: 'اطلاعات ناقص',
    definition: 'اطلاعات ناقص',
    behavior: 'مشخص کردن بخش ناقص',
    group: 'empty-error',
    tone: 'neutral',
  },
  {
    id: 'error',
    nameEn: 'Error',
    labelFa: 'خطای دریافت',
    definition: 'خطای دریافت',
    behavior: 'پیام و تلاش مجدد',
    group: 'empty-error',
    tone: 'neutral',
  },
  {
    id: 'disabled',
    nameEn: 'Disabled',
    labelFa: 'غیرفعال',
    definition: 'قابلیت غیرفعال',
    behavior: 'مشخص کردن علت در صورت نیاز',
    group: 'interaction',
    tone: 'neutral',
  },
  {
    id: 'selected',
    nameEn: 'Selected',
    labelFa: 'انتخاب فعال',
    definition: 'انتخاب فعال',
    behavior: 'نمایش واضح انتخاب',
    group: 'interaction',
    tone: 'info',
  },
  {
    id: 'updating',
    nameEn: 'Updating',
    labelFa: 'در حال به‌روزرسانی',
    definition: 'به‌روزرسانی اطلاعات',
    behavior: 'حفظ زمینه و اعلام وضعیت',
    group: 'data',
    tone: 'info',
  },
  {
    id: 'outdated',
    nameEn: 'Outdated',
    labelFa: 'اطلاعات قدیمی',
    definition: 'اطلاعات قدیمی',
    behavior: 'نمایش آخرین زمان دریافت',
    group: 'interaction',
    tone: 'neutral',
  },
  {
    id: 'no-access',
    nameEn: 'No Access',
    labelFa: 'محدودیت دسترسی',
    definition: 'محدودیت دسترسی',
    behavior: 'توضیح محدودیت',
    group: 'interaction',
    tone: 'neutral',
  },
  {
    id: 'offline',
    nameEn: 'Offline',
    labelFa: 'قطع ارتباط',
    definition: 'قطع ارتباط',
    behavior: 'امکان تلاش مجدد',
    group: 'empty-error',
    tone: 'neutral',
  },
  {
    id: 'exporting',
    nameEn: 'Exporting',
    labelFa: 'در حال آماده‌سازی خروجی',
    definition: 'آماده‌سازی خروجی',
    behavior: 'نمایش وضعیت دریافت فایل',
    group: 'export',
    tone: 'info',
  },
  {
    id: 'export-failed',
    nameEn: 'Export Failed',
    labelFa: 'خطای دریافت فایل',
    definition: 'خطای دریافت فایل',
    behavior: 'امکان دریافت مجدد',
    group: 'export',
    tone: 'neutral',
  },
]

export type StateTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

type ActionVariant = 'primary' | 'default' | 'danger' | 'danger-outline' | 'ghost'

function buttonClassName(variant: ActionVariant = 'default', small = false) {
  const variantClass =
    variant === 'primary'
      ? 'abtn--primary'
      : variant === 'danger'
        ? 'abtn--danger'
        : variant === 'danger-outline'
          ? 'abtn--danger-outline'
          : variant === 'ghost'
            ? 'abtn--ghost'
            : 'abtn--secondary'
  return `abtn ${small ? 'abtn--sm' : ''} ${variantClass} stview-abtn`
}

/** Skeleton loader for card, KPI, and table regions (Loading state) */
export function DataStateSkeleton({
  rows = 4,
  showKpis = true,
  label = 'در حال دریافت اطلاعات…',
}: {
  rows?: number
  showKpis?: boolean
  label?: string
}) {
  return (
    <div className="stview-skel-wrap" role="status" aria-live="polite" aria-label={label}>
      {showKpis && (
        <div className="stview-skel-kpis" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="stview-skel-kpi">
              <span className="stview-skel stview-skel--short" />
              <span className="stview-skel stview-skel--num" />
            </div>
          ))}
        </div>
      )}
      <div className="stview-skel-rows" aria-hidden="true">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="stview-skel-row">
            <span className="stview-skel" style={{ width: `${72 - (i % 3) * 12}%` }} />
            <span className="stview-skel stview-skel--short" />
            <span className="stview-skel" style={{ width: '64%' }} />
            <span className="stview-skel stview-skel--pill" />
          </div>
        ))}
      </div>
      <span className="visually-hidden">{label}</span>
    </div>
  )
}

/** Centered feedback view for Empty, No Results, Error, No Access, Offline, Export Failed */
export function DataStateFeedback({
  icon: Icon,
  tone = 'neutral',
  title,
  description,
  hint,
  primaryAction,
  secondaryAction,
  compact = false,
}: {
  icon: AppIcon
  tone?: StateTone
  title: string
  description: string
  hint?: string
  primaryAction?: { label: string; onClick: () => void; icon?: AppIcon; variant?: ActionVariant }
  secondaryAction?: { label: string; onClick: () => void; icon?: AppIcon }
  compact?: boolean
}) {
  const PrimaryIcon = primaryAction?.icon
  const SecondaryIcon = secondaryAction?.icon
  return (
    <div
      className={`stview-feedback stview-feedback--${tone} ${compact ? 'stview-feedback--compact' : ''}`}
      role={tone === 'danger' ? 'alert' : 'status'}
      aria-live={tone === 'danger' ? 'assertive' : 'polite'}
    >
      <div className="stview-feedback__icon" aria-hidden="true">
        <Icon size={compact ? 20 : 24} variant="Linear" />
      </div>
      <div className="stview-feedback__body">
        <h3 className="stview-feedback__title">{title}</h3>
        <p className="stview-feedback__desc">{description}</p>
        {hint && <span className="stview-feedback__hint">{hint}</span>}
      </div>
      {(primaryAction || secondaryAction) && (
        <div className="stview-feedback__actions">
          {primaryAction && (
            <button
              type="button"
              className={buttonClassName(primaryAction.variant ?? 'default', compact)}
              onClick={primaryAction.onClick}
            >
              {PrimaryIcon && <PrimaryIcon size={16} variant="Linear" aria-hidden="true" />}
              <span>{primaryAction.label}</span>
            </button>
          )}
          {secondaryAction && (
            <button
              type="button"
              className={buttonClassName('ghost', compact)}
              onClick={secondaryAction.onClick}
            >
              {SecondaryIcon && <SecondaryIcon size={16} variant="Linear" aria-hidden="true" />}
              <span>{secondaryAction.label}</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** Inline contextual banner for Partial Data, Updating, Outdated, Loaded, Exporting, Export Failed */
export function DataStateBanner({
  icon: Icon,
  tone = 'info',
  title,
  description,
  meta,
  spin = false,
  progress,
  action,
}: {
  icon: AppIcon
  tone?: StateTone
  title: string
  description?: string
  meta?: string
  spin?: boolean
  /** 0..100 or 'indeterminate' for Exporting progress bar */
  progress?: number | 'indeterminate'
  action?: { label: string; onClick: () => void; icon?: AppIcon; variant?: ActionVariant }
}) {
  const ActionIcon = action?.icon
  return (
    <div
      className={`stview-banner stview-banner--${tone}`}
      role={tone === 'danger' ? 'alert' : 'status'}
      aria-live={tone === 'danger' ? 'assertive' : 'polite'}
    >
      <div className="stview-banner__main">
        <span className="stview-banner__icon" aria-hidden="true">
          <Icon size={18} variant="Linear" className={spin ? 'stview-spin' : undefined} />
        </span>
        <div className="stview-banner__copy">
          <strong className="stview-banner__title">{title}</strong>
          {description && <span className="stview-banner__desc">{description}</span>}
          {meta && <span className="stview-banner__meta">{meta}</span>}
        </div>
      </div>
      {action && (
        <div className="stview-banner__actions">
          <button
            type="button"
            className={buttonClassName(action.variant ?? 'default', true)}
            onClick={action.onClick}
          >
            {ActionIcon && <ActionIcon size={15} variant="Linear" aria-hidden="true" />}
            <span>{action.label}</span>
          </button>
        </div>
      )}
      {progress !== undefined && (
        <div
          className="stview-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress === 'indeterminate' ? undefined : progress}
        >
          <div
            className={`stview-progress__bar ${progress === 'indeterminate' ? 'is-indeterminate' : ''}`}
            style={
              progress === 'indeterminate'
                ? undefined
                : { width: `${Math.max(4, Math.min(100, progress))}%` }
            }
          />
        </div>
      )}
    </div>
  )
}

/** High-level wrapper allowing any product panel to render all 15 standardized UI states */
export function DataStatePanel({
  state,
  children,
  compact = false,
  lastUpdated = '۱۴۰۴/۱۲/۰۳ · ساعت ۰۹:۴۰',
  missingFieldsNote = 'بخش «وزن محموله» و «تاریخ تخلیه» برای ۲ ردیف ثبت نشده است.',
  disabledReason = 'برای استفاده از این قابلیت ابتدا باید حداقل یک گزارش ماهانه تأیید شود.',
  noAccessReason = 'نقش فعلی شما (مشاهده‌گر) اجازه مشاهده داده‌های مالی و دریافت خروجی را ندارد.',
  errorMessage = 'ارتباط با سرویس داده برقرار نشد. لطفاً چند لحظه دیگر دوباره تلاش کنید.',
  exportProgress = 64,
  onRetry,
  onResetFilters,
  onRefresh,
  onExportRetry,
  onRequestAccess,
}: {
  state: UIStateId
  children: ReactNode
  compact?: boolean
  lastUpdated?: string
  missingFieldsNote?: string
  disabledReason?: string
  noAccessReason?: string
  errorMessage?: string
  exportProgress?: number | 'indeterminate'
  onRetry?: () => void
  onResetFilters?: () => void
  onRefresh?: () => void
  onExportRetry?: () => void
  onRequestAccess?: () => void
}) {
  if (state === 'loading') {
    return (
      <div className="stview-panel">
        <DataStateSkeleton rows={compact ? 3 : 4} showKpis={!compact} />
      </div>
    )
  }

  if (state === 'empty') {
    return (
      <div className="stview-panel">
        <DataStateFeedback
          icon={Inbox}
          tone="neutral"
          compact={compact}
          title="هنوز داده‌ای ثبت نشده است"
          description="در حال حاضر هیچ رکوردی در این بخش وجود ندارد. پس از بارگذاری نخستین گزارش، اطلاعات اینجا نمایش داده می‌شود."
          primaryAction={
            onRefresh ? { label: 'بررسی دوباره', onClick: onRefresh, icon: RefreshCw } : undefined
          }
        />
      </div>
    )
  }

  if (state === 'no-results') {
    return (
      <div className="stview-panel">
        <DataStateFeedback
          icon={SearchX}
          tone="info"
          compact={compact}
          title="نتیجه‌ای با فیلترهای فعلی پیدا نشد"
          description="پیشنهاد می‌کنیم عبارت جستجو را کوتاه‌تر کنید یا بازه زمانی و فیلتر کالاها را تغییر دهید."
          primaryAction={
            onResetFilters
              ? {
                  label: 'پاک کردن فیلترها',
                  onClick: onResetFilters,
                  icon: RefreshCw,
                  variant: 'primary',
                }
              : undefined
          }
        />
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div className="stview-panel">
        <DataStateFeedback
          icon={XCircle}
          tone="neutral"
          compact={compact}
          title="خطا در دریافت اطلاعات"
          description={errorMessage}
          hint="کد خطا: FETCH_TIMEOUT"
          primaryAction={
            onRetry
              ? { label: 'تلاش مجدد', onClick: onRetry, icon: RefreshCw, variant: 'primary' }
              : undefined
          }
        />
      </div>
    )
  }

  if (state === 'no-access') {
    return (
      <div className="stview-panel">
        <DataStateFeedback
          icon={Lock}
          tone="neutral"
          compact={compact}
          title="دسترسی به این بخش محدود شده است"
          description={noAccessReason}
          hint="سطح دسترسی موردنیاز: تحلیل‌گر ارشد یا مدیر سامانه"
          primaryAction={
            onRequestAccess
              ? { label: 'درخواست دسترسی', onClick: onRequestAccess, icon: ShieldAlert }
              : undefined
          }
        />
      </div>
    )
  }

  if (state === 'offline') {
    return (
      <div className="stview-panel">
        <DataStateFeedback
          icon={CloudOff}
          tone="neutral"
          compact={compact}
          title="ارتباط با شبکه قطع شده است"
          description="اتصال اینترنت یا دسترسی به سرور سامانه در دسترس نیست. پس از برقراری ارتباط می‌توانید دوباره تلاش کنید."
          primaryAction={
            onRetry
              ? { label: 'تلاش مجدد', onClick: onRetry, icon: RefreshCw, variant: 'primary' }
              : undefined
          }
        />
      </div>
    )
  }

  return (
    <div
      className={`stview-panel ${state === 'selected' ? 'is-selected' : ''} ${
        state === 'disabled' ? 'is-disabled' : ''
      } ${state === 'updating' ? 'is-updating' : ''}`}
    >
      {state === 'loaded' && (
        <DataStateBanner
          icon={CheckCircle2}
          tone="info"
          title="اطلاعات با موفقیت دریافت شد"
          meta={`آخرین به‌روزرسانی: ${lastUpdated}`}
        />
      )}
      {state === 'partial-data' && (
        <DataStateBanner
          icon={AlertTriangle}
          tone="neutral"
          title="اطلاعات این بخش ناقص است"
          description={missingFieldsNote}
        />
      )}
      {state === 'updating' && (
        <DataStateBanner
          icon={RefreshCcw}
          tone="info"
          spin
          title="در حال به‌روزرسانی اطلاعات…"
          description="داده‌های قبلی تا پایان دریافت اطلاعات جدید نمایش داده می‌شوند."
        />
      )}
      {state === 'outdated' && (
        <DataStateBanner
          icon={Clock}
          tone="neutral"
          title="اطلاعات نمایش‌داده‌شده قدیمی است"
          description={`آخرین زمان دریافت موفق: ${lastUpdated}`}
          action={
            onRefresh
              ? { label: 'به‌روزرسانی اکنون', onClick: onRefresh, icon: RefreshCw }
              : undefined
          }
        />
      )}
      {state === 'selected' && (
        <DataStateBanner
          icon={Info}
          tone="info"
          title="انتخاب فعال روی ردیف‌ها اعمال شده است"
          description="می‌توانید برای ردیف‌های انتخاب‌شده عملیات مقایسه یا خروجی را اجرا کنید."
        />
      )}
      {state === 'disabled' && (
        <div className="stview-disabled-note" role="note">
          <Lock size={16} variant="Linear" aria-hidden="true" />
          <span>{disabledReason}</span>
        </div>
      )}
      {state === 'exporting' && (
        <DataStateBanner
          icon={Download}
          tone="info"
          title="در حال آماده‌سازی فایل خروجی…"
          description={
            exportProgress === 'indeterminate'
              ? 'فایل CSV در حال ایجاد است؛ لطفاً صفحه را نبندید.'
              : `پیشرفت آماده‌سازی فایل: ${exportProgress.toLocaleString('fa-IR')}٪`
          }
          progress={exportProgress}
        />
      )}
      {state === 'export-failed' && (
        <DataStateBanner
          icon={XCircle}
          tone="neutral"
          title="دریافت فایل خروجی ناموفق بود"
          description="در فرآیند ایجاد فایل خطایی رخ داد. می‌توانید دوباره برای دریافت فایل تلاش کنید."
          action={
            onExportRetry
              ? {
                  label: 'دریافت مجدد فایل',
                  onClick: onExportRetry,
                  icon: Download,
                  variant: 'primary',
                }
              : undefined
          }
        />
      )}
      <div className="stview-content">{children}</div>
    </div>
  )
}
