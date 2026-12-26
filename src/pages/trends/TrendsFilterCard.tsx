import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Filter, Search } from '../../components/ui/icons'
import { AnchoredPopoverPortal } from '../../components/ui/FloatingPortal'
import { GOODS, MONTHS } from '../../data/routes'
import { RECENT_YEARS } from '../../data/tradeFlows'
import type { CountrySummary, TradeTimeHorizon } from '../../data/tradeFlows'
import { GOOD_SLUG } from '../../lib/routes/url'
import { fa } from '../routes/format'
import { fullMonthFa, numericMonthFa } from './trendsFormat'

export type TradeFlow = 'import' | 'export'
export type CalcBasis = 'value' | 'weight'

type Opt = { value: string; label: string }
const norm = (s: string) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase()

const goodsOpts: Opt[] = GOODS.map((g) => ({ value: GOOD_SLUG[g], label: g }))

function CommodityField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const selectedSlug = value[0] ?? null
  const active = selectedSlug !== null
  const currentLabel = active ? goodsOpts.find((o) => o.value === selectedSlug)?.label : null
  const text = currentLabel ?? 'همه'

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

  const trimmed = norm(q.trim())
  const showAllOpt = !trimmed || norm('همه').includes(trimmed)
  const shown = goodsOpts.filter((o) => norm(o.label).includes(trimmed))
  const selectOne = (v: string | null) => {
    onChange(v === null || selectedSlug === v ? [] : [v])
    setOpen(false)
    setQ('')
  }

  return (
    <div className={`rfield ${active ? 'is-active' : ''} ${open ? 'is-open' : ''}`} ref={root}>
      <button type="button" className="rfield__btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="rfield__label">انتخاب کالا</span>
        <span className="rfield__value">{text}</span>
        <ChevronDown size={14} className="rfield__chev" aria-hidden="true" />
      </button>
      <AnchoredPopoverPortal
        anchorEl={root.current}
        open={open}
        prefer="bottom"
        align="start"
        offset={4}
        matchWidth
        popRef={popRef}
        className="trends-page routes-page routes-page--glass"
        interactive
      >
        <div className="rfield__pop" id={id}>
          <label className="rfield__search">
            <Search size={14} aria-hidden="true" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجوی کالا…" aria-label="جستجوی کالا" />
          </label>
          <ul role="listbox" aria-label="انتخاب کالا">
            {showAllOpt && (
              <li role="option" aria-selected={!active}>
                <button type="button" onClick={() => selectOne(null)}>
                  <span className="rfield__opt-label">همه</span>
                  {!active && <Check size={14} className="rfield__opt-check" aria-hidden="true" />}
                </button>
              </li>
            )}
            {shown.map((o) => {
              const selected = selectedSlug === o.value
              return (
                <li key={o.value} role="option" aria-selected={selected}>
                  <button type="button" onClick={() => selectOne(o.value)}>
                    <span className="rfield__opt-label">{o.label}</span>
                    {selected && <Check size={14} className="rfield__opt-check" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
            {!showAllOpt && !shown.length && <li className="rfield__none">موردی نیست</li>}
          </ul>
        </div>
      </AnchoredPopoverPortal>
    </div>
  )
}

function CountryField({
  countries,
  value,
  onChange,
}: {
  countries: CountrySummary[]
  value: string
  onChange: (iso3: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const current = countries.find((c) => c.iso3 === value) ?? countries[0]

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

  const shown = countries.filter((c) => norm(c.nameFa).includes(norm(q.trim())))

  return (
    <div className={`rfield is-active ${open ? 'is-open' : ''}`} ref={root}>
      <button type="button" className="rfield__btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="rfield__label">کشور</span>
        <span className="rfield__value">{current?.nameFa ?? '—'}</span>
        <ChevronDown size={14} className="rfield__chev" aria-hidden="true" />
      </button>
      <AnchoredPopoverPortal
        anchorEl={root.current}
        open={open}
        prefer="bottom"
        align="start"
        offset={4}
        matchWidth
        popRef={popRef}
        className="trends-page routes-page routes-page--glass"
        interactive
      >
        <div className="rfield__pop" id={id}>
          <label className="rfield__search">
            <Search size={14} aria-hidden="true" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجوی کشور…" aria-label="جستجوی کشور" />
          </label>
          <ul role="listbox" aria-label="انتخاب کشور">
            {shown.map((c) => {
              const selected = c.iso3 === current?.iso3
              return (
                <li key={c.iso3} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(c.iso3)
                      setOpen(false)
                      setQ('')
                    }}
                  >
                    <span className="rfield__opt-label">{c.nameFa}</span>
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

function PeriodField({
  items,
  allLabel,
  ariaListLabel,
  value,
  onChange,
}: {
  items: readonly string[]
  allLabel: string
  ariaListLabel: string
  value: number[]
  onChange: (indices: number[]) => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const allIndices = items.map((_, i) => i)
  const selectedIdx = value.length === 1 && value[0] >= 0 && value[0] < items.length ? value[0] : null
  const active = selectedIdx !== null
  const text = active ? fullMonthFa(items[selectedIdx]) : allLabel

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

  const pickItem = (idx: number | null) => {
    onChange(idx === null || selectedIdx === idx ? allIndices : [idx])
    setOpen(false)
  }

  return (
    <div className={`rfield ${active ? 'is-active' : ''} ${open ? 'is-open' : ''}`} ref={root}>
      <button type="button" className="rfield__btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="rfield__label">دوره</span>
        <span className="rfield__value">{text}</span>
        <ChevronDown size={14} className="rfield__chev" aria-hidden="true" />
      </button>
      <AnchoredPopoverPortal
        anchorEl={root.current}
        open={open}
        prefer="bottom"
        align="start"
        offset={4}
        matchWidth
        popRef={popRef}
        className="trends-page routes-page routes-page--glass"
        interactive
      >
        <div className="rfield__pop trends-period-pop" id={id}>
          <ul role="listbox" aria-label={ariaListLabel}>
            <li role="option" aria-selected={!active}>
              <button type="button" onClick={() => pickItem(null)}>
                <span className="rfield__opt-label">{allLabel}</span>
                {!active && <Check size={14} className="rfield__opt-check" aria-hidden="true" />}
              </button>
            </li>
            {items.map((m, idx) => {
              const selected = selectedIdx === idx
              const full = fullMonthFa(m)
              const short = numericMonthFa(m)
              return (
                <li key={m} role="option" aria-selected={selected}>
                  <button type="button" onClick={() => pickItem(idx)}>
                    <span className="trends-period-opt">
                      <span>{full}</span>
                      {short !== full && m.includes('-') && <span className="trends-period-opt__num">{short}</span>}
                    </span>
                    {selected && <Check size={14} className="rfield__opt-check" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </AnchoredPopoverPortal>
    </div>
  )
}

function SwitchField<T extends string>({
  label,
  ariaLabel,
  value,
  options,
  onChange,
}: {
  label?: string
  ariaLabel?: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="trends-filter-switch">
      {label && <span className="trends-filter-switch__label">{label}</span>}
      <div className="seg seg--compact trends-filter-seg" role="group" aria-label={ariaLabel ?? label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

const FLOW_OPTIONS: { value: TradeFlow; label: string }[] = [
  { value: 'import', label: 'واردات' },
  { value: 'export', label: 'صادرات' },
]

const HORIZON_OPTIONS: { value: TradeTimeHorizon; label: string }[] = [
  { value: '12m', label: '۱۲ ماه میلادی' },
  { value: '7y', label: '۷ سال اخیر میلادی' },
]

export function HorizonSwitchBar({
  value,
  onChange,
}: {
  value: TradeTimeHorizon
  onChange: (horizon: TradeTimeHorizon) => void
}) {
  return (
    <div className="seg seg--compact trends-filter-seg trends-horizon-seg" role="group" aria-label="بازه زمانی داده‌ها">
      {HORIZON_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function TrendsFilterCard({
  goods,
  flow,
  basis,
  onGoods,
  onFlow,
  onBasis,
  onReset,
  compact,
}: {
  goods: string[]
  flow: TradeFlow
  basis: CalcBasis
  onGoods: (goods: string[]) => void
  onFlow: (flow: TradeFlow) => void
  onBasis: (basis: CalcBasis) => void
  onReset: () => void
  compact: boolean
}) {
  const [sheet, setSheet] = useState(false)
  const activeCount = goods.length + (flow !== 'import' ? 1 : 0) + (basis !== 'value' ? 1 : 0)
  const anyActive = activeCount > 0

  const clearBtn = (
    <button type="button" className={`rfilters__clear ${anyActive ? 'is-on' : ''}`} disabled={!anyActive} onClick={onReset}>
      پاک کردن فیلترها
    </button>
  )

  const fields = (
    <div className="trends-filter-inline-row">
      {!compact && (
        <h2 className="trends-filter-inline-title">
          <Filter size={15} aria-hidden="true" />
          فیلترها
        </h2>
      )}
      <div className="trends-filter-good">
        <CommodityField value={goods} onChange={onGoods} />
      </div>
      <div className="trends-filter-segs">
        <SwitchField ariaLabel="جریان تجارت" value={flow} options={FLOW_OPTIONS} onChange={onFlow} />
        <SwitchField
          ariaLabel="مبنای نمایش"
          value={basis}
          options={[
            { value: 'value', label: 'بر اساس ارزش' },
            { value: 'weight', label: 'بر اساس وزن' },
          ]}
          onChange={onBasis}
        />
      </div>
      {!compact && <div className="trends-filter-inline-clear">{clearBtn}</div>}
    </div>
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

  if (compact)
    return (
      <>
        <button type="button" className="rfilters__open" onClick={() => setSheet(true)}>
          <Filter size={15} aria-hidden="true" />
          فیلترها{anyActive ? ` (${fa(activeCount)})` : ''}
        </button>
        {sheet && (
          <div className="rsheet" role="dialog" aria-modal="true" aria-label="فیلترها">
            <div className="rsheet__scrim" onClick={() => setSheet(false)} aria-hidden="true" />
            <div className="rsheet__body">
              {head}
              {fields}
              <div className="rmore__foot">
                <button type="button" className="abtn abtn--primary abtn--sm" onClick={() => setSheet(false)}>
                  تأیید
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    )

  return (
    <section className="rfilters trends-filters--inline" aria-label="فیلترها">
      {fields}
    </section>
  )
}

export function PerformanceFilterCard({
  countries,
  countryIso,
  goods,
  months,
  years,
  flow,
  horizon,
  showAllPartners,
  onCountry,
  onGoods,
  onMonths,
  onYears,
  onFlow,
  onShowAllPartners,
  onReset,
  compact,
}: {
  countries: CountrySummary[]
  countryIso: string
  goods: string[]
  months: number[]
  years: number[]
  flow: TradeFlow
  horizon: TradeTimeHorizon
  showAllPartners: boolean
  onCountry: (iso3: string) => void
  onGoods: (goods: string[]) => void
  onMonths: (months: number[]) => void
  onYears: (years: number[]) => void
  onFlow: (flow: TradeFlow) => void
  onShowAllPartners: (next: boolean) => void
  onReset: () => void
  compact: boolean
}) {
  const [sheet, setSheet] = useState(false)
  const isCustomPeriod =
    horizon === '7y'
      ? years.length > 0 && years.length < RECENT_YEARS.length
      : months.length > 0 && months.length < MONTHS.length
  const defaultIso = countries[0]?.iso3 ?? ''
  const activeCount =
    goods.length +
    (isCustomPeriod ? 1 : 0) +
    (flow !== 'import' ? 1 : 0) +
    (showAllPartners ? 1 : 0) +
    (countryIso !== defaultIso ? 1 : 0)
  const anyActive = activeCount > 0

  const clearBtn = (
    <button type="button" className={`rfilters__clear ${anyActive ? 'is-on' : ''}`} disabled={!anyActive} onClick={onReset}>
      پاک کردن فیلترها
    </button>
  )

  const fields = (
    <div className="trends-filter-inline-row trends-filter-inline-row--perf">
      {!compact && (
        <h2 className="trends-filter-inline-title">
          <Filter size={15} aria-hidden="true" />
          فیلترها
        </h2>
      )}
      <div className="trends-perf-field trends-perf-field--country">
        <CountryField countries={countries} value={countryIso} onChange={onCountry} />
      </div>
      <div className="trends-perf-field trends-perf-field--good">
        <CommodityField value={goods} onChange={onGoods} />
      </div>
      <div className="trends-perf-field trends-perf-field--period">
        {horizon === '7y' ? (
          <PeriodField items={RECENT_YEARS} allLabel="همه سال‌ها" ariaListLabel="انتخاب سال" value={years} onChange={onYears} />
        ) : (
          <PeriodField items={MONTHS} allLabel="همه ماه‌ها" ariaListLabel="انتخاب ماه" value={months} onChange={onMonths} />
        )}
      </div>
      <div className="trends-filter-segs">
        <SwitchField ariaLabel="جریان تجارت" value={flow} options={FLOW_OPTIONS} onChange={onFlow} />
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={showAllPartners}
        className={`trends-toggle-pill ${showAllPartners ? 'is-on' : ''}`}
        onClick={() => onShowAllPartners(!showAllPartners)}
      >
        <span className="trends-toggle-pill__label">نمایش همه شرکا روی نقشه</span>
        <span className="trends-toggle-pill__track" aria-hidden="true">
          <span className="trends-toggle-pill__thumb" />
        </span>
      </button>
      {!compact && <div className="trends-filter-inline-clear">{clearBtn}</div>}
    </div>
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

  if (compact)
    return (
      <>
        <button type="button" className="rfilters__open" onClick={() => setSheet(true)}>
          <Filter size={15} aria-hidden="true" />
          فیلترها{anyActive ? ` (${fa(activeCount)})` : ''}
        </button>
        {sheet && (
          <div className="rsheet" role="dialog" aria-modal="true" aria-label="فیلترهای عملکرد تجارت">
            <div className="rsheet__scrim" onClick={() => setSheet(false)} aria-hidden="true" />
            <div className="rsheet__body">
              {head}
              {fields}
              <div className="rmore__foot">
                <button type="button" className="abtn abtn--primary abtn--sm" onClick={() => setSheet(false)}>
                  تأیید
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    )

  return (
    <section className="rfilters trends-filters--inline" aria-label="فیلترهای عملکرد تجارت">
      {fields}
    </section>
  )
}

