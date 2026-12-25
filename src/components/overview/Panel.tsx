import type { CSSProperties, ReactNode } from 'react'
import { useId } from 'react'
import { CircleAlert, RotateCw } from 'lucide-react'
import { InfoGuideTip } from '../ui/InfoGuideTip'

export type PanelState = 'ready' | 'loading' | 'empty' | 'error'
export type EmptyVariant = 'default' | 'range' | 'symbol'

/** Calm, minimal analytical mark used across empty panels instead of generic inbox icons. */
function EmptyMark({ variant = 'default' }: { variant?: EmptyVariant }) {
  return (
    <svg className="ov-state__mark" width="84" height="58" viewBox="0 0 84 58" fill="none" aria-hidden="true">
      {/* Soft floating card canvas */}
      <rect
        x="10"
        y="9"
        width="64"
        height="40"
        rx="10"
        fill="var(--color-unofficial-accent-0, var(--color-muted))"
        stroke="var(--color-unofficial-border-1, var(--color-border))"
        strokeWidth="1"
      />
      {/* Whisper-quiet chart gridlines */}
      <line x1="19" y1="20" x2="65" y2="20" stroke="var(--color-unofficial-border-1, var(--color-border))" strokeWidth="1" strokeDasharray="2 3" />
      <line x1="19" y1="30" x2="65" y2="30" stroke="var(--color-unofficial-border-1, var(--color-border))" strokeWidth="1" strokeDasharray="2 3" />
      {/* Base horizon */}
      <line x1="19" y1="40" x2="65" y2="40" stroke="var(--color-border)" strokeWidth="1.2" strokeLinecap="round" />

      {variant === 'symbol' && (
        <>
          {/* Empty ledger silhouette waiting for the first report */}
          <rect x="27" y="16" width="30" height="24" rx="4" fill="var(--color-card)" stroke="var(--color-border)" strokeWidth="1" />
          <line x1="33" y1="23" x2="51" y2="23" stroke="var(--color-unofficial-border-1, var(--color-border))" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="33" y1="28.5" x2="46" y2="28.5" stroke="var(--color-unofficial-border-1, var(--color-border))" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="33" y1="34" x2="41" y2="34" stroke="var(--brand-shades-200, var(--color-border))" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="57" cy="17" r="5" fill="var(--color-card)" stroke="var(--brand-shades-300, var(--color-primary))" strokeWidth="1.5" />
          <circle cx="57" cy="17" r="1.6" fill="var(--brand-shades-400, var(--color-primary))" />
        </>
      )}

      {variant === 'range' && (
        <>
          {/* Quiet time-window brackets framing an empty interval */}
          <path d="M24 19v21M24 19h4M24 40h4" stroke="var(--brand-shades-300, var(--color-primary))" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M60 19v21M60 19h-4M60 40h-4" stroke="var(--brand-shades-300, var(--color-primary))" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="31" y1="30" x2="53" y2="30" stroke="var(--color-muted-foreground)" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="3 4" />
          <circle cx="31" cy="30" r="2.2" fill="var(--color-card)" stroke="var(--brand-shades-400, var(--color-primary))" strokeWidth="1.4" />
          <circle cx="53" cy="30" r="2.2" fill="var(--color-card)" stroke="var(--brand-shades-400, var(--color-primary))" strokeWidth="1.4" />
        </>
      )}

      {variant === 'default' && (
        <>
          {/* Minimal resting bars & open brand-tinted node */}
          <rect x="24" y="34" width="6" height="6" rx="2" fill="var(--color-border)" fillOpacity="0.65" />
          <rect x="34" y="29" width="6" height="11" rx="2" fill="var(--color-border)" fillOpacity="0.55" />
          <rect x="44" y="32" width="6" height="8" rx="2" fill="var(--color-border)" fillOpacity="0.65" />
          <rect x="54" y="26" width="6" height="14" rx="2" fill="var(--brand-shades-100, var(--color-muted))" stroke="var(--brand-shades-300, var(--color-primary))" strokeWidth="1" strokeDasharray="2 2" />
          <circle cx="57" cy="18.5" r="2.6" fill="var(--color-card)" stroke="var(--brand-shades-400, var(--color-primary))" strokeWidth="1.5" />
        </>
      )}
    </svg>
  )
}

// Design review aid: ?state=loading|empty|error shows that state on every panel.
const previewState = (() => {
  const s = new URLSearchParams(window.location.search).get('state')
  return s === 'loading' || s === 'empty' || s === 'error' ? s : null
})()

/**
 * Overview panel: one surface, title block, optional actions. `guide` is the panel's reading note,
 * shown from an info icon beside the title on hover or focus (replaces the old footnotes).
 * `sample` marks a panel whose data is a design sample (class only; the owner removed the visible badge).
 * `state` swaps the body for a loading skeleton, an empty message or an error with retry.
 */
export function Panel({
  title,
  subtitle,
  actions,
  guide,
  sample = false,
  state = 'ready',
  emptyText = 'داده‌ای برای نمایش وجود ندارد',
  emptyHint = 'با ثبت اطلاعات جدید یا تغییر فیلترها، این بخش به‌روز می‌شود.',
  emptyVariant = 'default',
  emptyAction,
  onRetry,
  className = '',
  index = 0,
  titleAdornment,
  children,
}: {
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
  guide?: ReactNode
  sample?: boolean
  state?: PanelState
  emptyText?: string
  emptyHint?: string
  emptyVariant?: EmptyVariant
  /** A way out of the empty state (e.g. «تغییر بازه») */
  emptyAction?: ReactNode
  onRetry?: () => void
  className?: string
  /** Position in the reveal sequence */
  index?: number
  titleAdornment?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  const shown = previewState ?? state
  return (
    <section className={`ov-panel ${sample ? 'ov-panel--sample' : ''} ${className}`} aria-labelledby={id} aria-busy={shown === 'loading' || undefined} style={{ '--i': index } as CSSProperties}>
      <header className="ov-panel__head">
        <div className="ov-panel__titles">
          <h2 id={id} className="ov-panel__title">
            {titleAdornment}
            {title}
            {guide && <InfoGuideTip text={guide} iconSize={16} />}
          </h2>
          {subtitle && <p className="ov-panel__subtitle">{subtitle}</p>}
        </div>
        {actions && shown === 'ready' && <div className="ov-panel__actions">{actions}</div>}
      </header>
      <div className="ov-panel__body">
        {shown === 'ready' && children}
        {shown === 'loading' && (
          <div className="ov-state ov-state--loading" aria-label="در حال بارگیری">
            <span className="ov-skel ov-skel--lg" />
            <span className="ov-skel" />
            <span className="ov-skel ov-skel--sm" />
          </div>
        )}
        {shown === 'empty' && (
          <div className="ov-state ov-state--empty">
            <EmptyMark variant={emptyVariant} />
            <div className="ov-state__copy">
              <p className="ov-state__title">{emptyText}</p>
              {emptyHint && <p className="ov-state__hint">{emptyHint}</p>}
            </div>
            {emptyAction && <div className="ov-state__action">{emptyAction}</div>}
          </div>
        )}
        {shown === 'error' && (
          <div className="ov-state ov-state--error" role="alert">
            <CircleAlert size={22} aria-hidden="true" />
            <p>داده‌های فعلی و قبلی در دسترس نیستند. دوباره تلاش کنید.</p>
            <button type="button" className="ov-btn" onClick={onRetry ?? (() => window.location.reload())}>
              <RotateCw size={14} aria-hidden="true" />
              تلاش دوباره
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
