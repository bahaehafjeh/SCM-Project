import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Filter, Search, X } from 'lucide-react'
import { GOODS, MONTHS } from '../../data/routes'
import type { CountrySummary } from '../../data/tradeFlows'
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
  const id = useId()
  const active = value.length > 0
  const first = goodsOpts.find((o) => o.value === value[0])?.label
  const text = !active ? 'همه' : value.length === 1 ? first : `${first} +${fa(value.length - 1)}`

  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const shown = goodsOpts.filter((o) => norm(o.label).includes(norm(q.trim())))
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])

  return (
    <div className={`rfield ${active ? 'is-active' : ''}`} ref={root}>
      <button type="button" className="rfield__btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="rfield__label">انتخاب کالا</span>
        <span className="rfield__value">{text}</span>
      </button>
      {active ? (
        <button type="button" className="rfield__clear" aria-label="برداشتن فیلتر انتخاب کالا" onClick={() => onChange([])}>
          <X size={14} aria-hidden="true" />
        </button>
      ) : (
        <ChevronDown size={14} className="rfield__chev" aria-hidden="true" />
      )}
      {open && (
        <div className="rfield__pop" id={id}>
          <label className="rfield__search">
            <Search size={14} aria-hidden="true" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجوی کالا…" aria-label="جستجوی کالا" />
          </label>
          <ul role="listbox" aria-multiselectable aria-label="انتخاب کالا">
            {shown.map((o) => (
              <li key={o.value} role="option" aria-selected={value.includes(o.value)}>
                <button type="button" onClick={() => toggle(o.value)}>
                  <span className="rfield__box" aria-hidden="true">
                    {value.includes(o.value) && <Check size={12} />}
                  </span>
                  {o.label}
                </button>
              </li>
            ))}
            {!shown.length && <li className="rfield__none">موردی نیست</li>}
          </ul>
        </div>
      )}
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
  const id = useId()
  const current = countries.find((c) => c.iso3 === value) ?? countries[0]

  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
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
    <div className="rfield is-active" ref={root}>
      <button type="button" className="rfield__btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="rfield__label">کشور</span>
        <span className="rfield__value">{current?.nameFa ?? '—'}</span>
      </button>
      <ChevronDown size={14} className="rfield__chev" aria-hidden="true" />
      {open && (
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
                    <span className="rfield__box" aria-hidden="true">
                      {selected && <Check size={12} />}
                    </span>
                    {c.nameFa}
                  </button>
                </li>
              )
            })}
            {!shown.length && <li className="rfield__none">موردی نیست</li>}
          </ul>
        </div>
      )}
    </div>
  )
}

const ALL_MONTHS = MONTHS.map((_, i) => i)
const LAST_6_MONTHS = MONTHS.map((_, i) => i).slice(-6)
const LAST_3_MONTHS = MONTHS.map((_, i) => i).slice(-3)

function sameIndices(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, idx) => v === b[idx])
}

function isContiguous(arr: number[]): boolean {
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] !== arr[i - 1] + 1) return false
  }
  return true
}

function periodSummary(months: number[]): string {
  if (months.length === MONTHS.length || months.length === 0) return 'همه ماه‌ها'
  if (sameIndices(months, LAST_6_MONTHS)) return '۶ ماه اخیر'
  if (sameIndices(months, LAST_3_MONTHS)) return '۳ ماه اخیر'
  if (months.length === 1) return fullMonthFa(MONTHS[months[0]])
  if (isContiguous(months)) {
    return `${numericMonthFa(MONTHS[months[0]])} تا ${numericMonthFa(MONTHS[months[months.length - 1]])}`
  }
  return `${fa(months.length)} ماه`
}

function PeriodField({ value, onChange }: { value: number[]; onChange: (months: number[]) => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  const normalized = value.length ? [...value].sort((a, b) => a - b) : ALL_MONTHS
  const active = normalized.length < MONTHS.length
  const text = periodSummary(normalized)

  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const toggleMonth = (idx: number) => {
    if (normalized.includes(idx)) {
      if (normalized.length <= 1) return
      onChange(normalized.filter((m) => m !== idx))
    } else {
      onChange([...normalized, idx].sort((a, b) => a - b))
    }
  }

  return (
    <div className={`rfield ${active ? 'is-active' : ''}`} ref={root}>
      <button type="button" className="rfield__btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="rfield__label">دوره</span>
        <span className="rfield__value">{text}</span>
      </button>
      {active ? (
        <button type="button" className="rfield__clear" aria-label="انتخاب همه ماه‌ها" onClick={() => onChange(ALL_MONTHS)}>
          <X size={14} aria-hidden="true" />
        </button>
      ) : (
        <ChevronDown size={14} className="rfield__chev" aria-hidden="true" />
      )}
      {open && (
        <div className="rfield__pop trends-period-pop" id={id}>
          <div className="trends-period-presets" role="group" aria-label="بازه سریع">
            <button
              type="button"
              className={`trends-period-preset ${sameIndices(normalized, ALL_MONTHS) ? 'is-on' : ''}`}
              onClick={() => onChange(ALL_MONTHS)}
            >
              ۱۲ ماه
            </button>
            <button
              type="button"
              className={`trends-period-preset ${sameIndices(normalized, LAST_6_MONTHS) ? 'is-on' : ''}`}
              onClick={() => onChange(LAST_6_MONTHS)}
            >
              ۶ ماه اخیر
            </button>
            <button
              type="button"
              className={`trends-period-preset ${sameIndices(normalized, LAST_3_MONTHS) ? 'is-on' : ''}`}
              onClick={() => onChange(LAST_3_MONTHS)}
            >
              ۳ ماه اخیر
            </button>
          </div>
          <ul role="listbox" aria-multiselectable aria-label="انتخاب ماه‌ها">
            {MONTHS.map((m, idx) => {
              const checked = normalized.includes(idx)
              return (
                <li key={m} role="option" aria-selected={checked}>
                  <button type="button" onClick={() => toggleMonth(idx)}>
                    <span className="rfield__box" aria-hidden="true">
                      {checked && <Check size={12} />}
                    </span>
                    <span className="trends-period-opt">
                      <span>{fullMonthFa(m)}</span>
                      <span className="trends-period-opt__num">{numericMonthFa(m)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

function SwitchField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="trends-filter-switch">
      <span className="trends-filter-switch__label">{label}</span>
      <div className="seg seg--compact trends-filter-seg" role="group" aria-label={label}>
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

const BASIS_OPTIONS: { value: CalcBasis; label: string }[] = [
  { value: 'value', label: 'ارزش' },
  { value: 'weight', label: 'وزن' },
]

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

  const fields = (
    <div className="rfilters__row rfilters__row--3">
      <div className="trends-filter-good">
        <CommodityField value={goods} onChange={onGoods} />
      </div>
      <div className="trends-filter-segs">
        <SwitchField label="جریان تجارت" value={flow} options={FLOW_OPTIONS} onChange={onFlow} />
        <SwitchField label="مبنای محاسبه" value={basis} options={BASIS_OPTIONS} onChange={onBasis} />
      </div>
    </div>
  )

  const head = (
    <div className="rfilters__head">
      <h2>
        <Filter size={15} aria-hidden="true" />
        فیلترها
      </h2>
      <button type="button" className={`rfilters__clear ${anyActive ? 'is-on' : ''}`} disabled={!anyActive} onClick={onReset}>
        پاک کردن فیلترها
      </button>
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
    <section className="rfilters" aria-label="فیلترها">
      {head}
      {fields}
    </section>
  )
}

export function PerformanceFilterCard({
  countries,
  countryIso,
  goods,
  months,
  flow,
  showAllPartners,
  onCountry,
  onGoods,
  onMonths,
  onFlow,
  onShowAllPartners,
  onReset,
  compact,
}: {
  countries: CountrySummary[]
  countryIso: string
  goods: string[]
  months: number[]
  flow: TradeFlow
  showAllPartners: boolean
  onCountry: (iso3: string) => void
  onGoods: (goods: string[]) => void
  onMonths: (months: number[]) => void
  onFlow: (flow: TradeFlow) => void
  onShowAllPartners: (next: boolean) => void
  onReset: () => void
  compact: boolean
}) {
  const [sheet, setSheet] = useState(false)
  const isCustomMonths = months.length > 0 && months.length < MONTHS.length
  const defaultIso = countries[0]?.iso3 ?? ''
  const activeCount =
    goods.length +
    (isCustomMonths ? 1 : 0) +
    (flow !== 'import' ? 1 : 0) +
    (showAllPartners ? 1 : 0) +
    (countryIso !== defaultIso ? 1 : 0)
  const anyActive = activeCount > 0

  const fields = (
    <div className="rfilters__row rfilters__row--3 trends-perf-filters">
      <div className="trends-perf-field trends-perf-field--country">
        <CountryField countries={countries} value={countryIso} onChange={onCountry} />
      </div>
      <div className="trends-perf-field trends-perf-field--good">
        <CommodityField value={goods} onChange={onGoods} />
      </div>
      <div className="trends-perf-field trends-perf-field--period">
        <PeriodField value={months} onChange={onMonths} />
      </div>
      <div className="trends-filter-segs">
        <SwitchField label="جریان تجارت" value={flow} options={FLOW_OPTIONS} onChange={onFlow} />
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
    </div>
  )

  const head = (
    <div className="rfilters__head">
      <h2>
        <Filter size={15} aria-hidden="true" />
        فیلترها
      </h2>
      <button type="button" className={`rfilters__clear ${anyActive ? 'is-on' : ''}`} disabled={!anyActive} onClick={onReset}>
        پاک کردن فیلترها
      </button>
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
    <section className="rfilters" aria-label="فیلترهای عملکرد تجارت">
      {head}
      {fields}
    </section>
  )
}
