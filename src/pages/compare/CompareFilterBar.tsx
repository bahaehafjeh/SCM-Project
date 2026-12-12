import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Filter, Search, X } from 'lucide-react'
import { AnchoredPopoverPortal } from '../../components/ui/FloatingPortal'
import {
  COMPARE_COUNTRIES,
  COMPARE_METRICS,
  TIME_RANGE_PRESETS,
} from '../../data/productionCompare'
import type {
  ProductionMetricId,
  TimeRangePresetId,
} from '../../data/productionCompare'

type Opt = { value: string; label: string }

const norm = (s: string) =>
  s
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .toLowerCase()

/**
 * Exact Field pattern from src/pages/routes/FilterCard.tsx (.rfield + .rfield__pop).
 */
function RouteStyleField({
  label,
  opts,
  value,
  defaultValue,
  onChange,
  search = false,
  clearable = false,
  popClassName,
}: {
  label: string
  opts: Opt[]
  value: string
  defaultValue: string
  onChange: (next: string) => void
  search?: boolean
  clearable?: boolean
  popClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const active = value !== defaultValue
  const currentLabel = opts.find((o) => o.value === value)?.label ?? '—'

  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => {
      const target = e.target as Node
      if (!root.current?.contains(target) && !popRef.current?.contains(target)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const shown = search ? opts.filter((o) => norm(o.label).includes(norm(q.trim()))) : opts

  const selectOpt = (v: string) => {
    onChange(v)
    setOpen(false)
    setQ('')
  }

  return (
    <div className={`rfield ${active ? 'is-active' : ''}`} ref={root}>
      <button
        type="button"
        className="rfield__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="rfield__label">{label}</span>
        <span className="rfield__value">{currentLabel}</span>
      </button>

      {active && clearable ? (
        <button
          type="button"
          className="rfield__clear"
          aria-label={`بازنشانی فیلتر ${label}`}
          onClick={() => onChange(defaultValue)}
        >
          <X size={14} aria-hidden="true" />
        </button>
      ) : (
        <ChevronDown size={14} className="rfield__chev" aria-hidden="true" />
      )}

      <AnchoredPopoverPortal
        anchorEl={root.current}
        open={open}
        prefer="bottom"
        align="start"
        offset={4}
        matchMinWidth
        minWidth={240}
        popRef={popRef}
        className="routes-page routes-page--glass"
        interactive
      >
        <div className={`rfield__pop ${popClassName ?? ''}`} id={id}>
          {search && (
            <label className="rfield__search">
              <Search size={14} aria-hidden="true" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={`جستجوی ${label}…`}
                aria-label={`جستجوی ${label}`}
              />
            </label>
          )}
          <ul role="listbox" aria-label={label}>
            {shown.map((o) => {
              const selected = o.value === value
              return (
                <li key={o.value} role="option" aria-selected={selected}>
                  <button type="button" onClick={() => selectOpt(o.value)}>
                    <span className="rfield__opt-label">{o.label}</span>
                    {selected && <Check size={14} className="rfield__opt-check" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
            {!shown.length && <li className="rfield__none">موردی نیست</li>}
          </ul>
        </div>
      </AnchoredPopoverPortal>
    </div>
  )
}

const COUNTRY_OPTS: Opt[] = COMPARE_COUNTRIES.map((c) => ({
  value: c.iso3,
  label: c.nameFa,
}))

const METRIC_OPTS: Opt[] = COMPARE_METRICS.map((m) => ({
  value: m.id,
  label: m.label,
}))

const RANGE_OPTS: Opt[] = TIME_RANGE_PRESETS.map((r) => ({
  value: r.id,
  label: r.label,
}))

export function CompareFilterBar({
  countryIso,
  metric,
  rangeId,
  onCountry,
  onMetric,
  onRange,
  onReset,
  isDirty,
  compact,
}: {
  countryIso: string
  metric: ProductionMetricId
  rangeId: TimeRangePresetId
  onCountry: (iso3: string) => void
  onMetric: (metric: ProductionMetricId) => void
  onRange: (rangeId: TimeRangePresetId) => void
  onReset: () => void
  isDirty: boolean
  compact: boolean
}) {
  const [sheetOpen, setSheetOpen] = useState(false)

  const clearBtn = (
    <button
      type="button"
      className={`rfilters__clear ${isDirty ? 'is-on' : ''}`}
      disabled={!isDirty}
      onClick={onReset}
    >
      پاک کردن فیلترها
    </button>
  )

  const primaryFields = (
    <>
      <RouteStyleField
        label="انتخاب کشور"
        opts={COUNTRY_OPTS}
        value={countryIso}
        defaultValue="IRN"
        onChange={onCountry}
        search
        clearable
      />
      <RouteStyleField
        label="شاخص"
        opts={METRIC_OPTS}
        value={metric}
        defaultValue="production"
        onChange={(v) => onMetric(v as ProductionMetricId)}
        popClassName="cmp-rfield-pop--wide"
      />
      <RouteStyleField
        label="بازه"
        opts={RANGE_OPTS}
        value={rangeId}
        defaultValue="20y"
        onChange={(v) => onRange(v as TimeRangePresetId)}
      />
    </>
  )

  const head = (
    <div className="rfilters__head">
      <h2>
        <Filter size={15} aria-hidden="true" />
        فیلترها
      </h2>
      {clearBtn}
    </div>
  )

  if (compact) {
    return (
      <div className="routes-page routes-page--glass">
        <button type="button" className="rfilters__open" onClick={() => setSheetOpen(true)}>
          <Filter size={15} aria-hidden="true" />
          فیلترها
        </button>

        {sheetOpen && (
          <div className="rsheet" role="dialog" aria-modal="true" aria-label="فیلترهای مقایسه تولید محصولات">
            <div className="rsheet__scrim" onClick={() => setSheetOpen(false)} aria-hidden="true" />
            <div className="rsheet__body">
              {head}
              <div className="rfilters__row cmp-rfilters__row--3">{primaryFields}</div>
              <div className="rmore__foot">
                <button type="button" className="ind-btn ind-btn--primary ind-btn--sm" onClick={() => setSheetOpen(false)}>
                  تأیید
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="routes-page routes-page--glass">
      <section className="rfilters rfilters--inline" aria-label="فیلترها">
        <div className="rfilters__inline-row">
          <h2 className="rfilters__inline-title">
            <Filter size={15} aria-hidden="true" />
            فیلترها
          </h2>
          <div className="rfilters__inline-fields cmp-rfilters__inline-fields">{primaryFields}</div>
          <div className="rfilters__inline-clear">{clearBtn}</div>
        </div>
      </section>
    </div>
  )
}
