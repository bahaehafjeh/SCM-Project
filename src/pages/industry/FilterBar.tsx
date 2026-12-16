import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react'
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Funnel, Info, Search, X } from 'lucide-react'
import { AnchoredPopoverPortal } from '../../components/ui/FloatingPortal'
import { DEFAULT_RANGE, PRESETS, UNIT_LABEL, presetOf } from '../../lib/industry/derive'
import type { Dataset, Range, Unit } from '../../lib/industry/derive'
import { AXIS, AXIS_END, AXIS_START, DATA_START, FISCAL_YEAR_END, MONTH_NAMES, faDigits, monthName, yearOf } from '../../lib/industry/months'
import { Seg } from './parts'

import { DATA_SYMBOL, SYMBOLS } from '../../lib/industry/symbols'
import type { Symbol } from '../../lib/industry/symbols'

export { DATA_SYMBOL, SYMBOLS }
export type { Symbol }
/** Codal has no stable link per report in the data; the link opens Codal itself */
export const CODAL_URL = 'https://www.codal.ir/'

/** Closes on Escape and on a click outside `root` and `pop`; focus goes back to `back` */
function useDismiss(open: boolean, close: () => void, root: RefObject<HTMLElement | null>, back: RefObject<HTMLElement | null>, pop?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      close()
      back.current?.focus()
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!root.current?.contains(t) && !pop?.current?.contains(t)) close()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => (document.removeEventListener('keydown', onKey), document.removeEventListener('pointerdown', onDown))
  }, [open, close, root, back, pop])
}

/** «غبشهر — صنعتی بهشهر» shown as «غبشهر | صنعتی بهشهر» (a grey vertical rule) */
export function withSep(text: string) {
  const [a, b] = text.split(' — ')
  return b == null ? (
    text
  ) : (
    <>
      {a}
      <span className="ind-sep" aria-hidden="true" />
      {b}
    </>
  )
}

const norm = (s: string) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase()

/** A field that opens a list (نماد, بازه زمانی) */
function MenuField<T extends string>({
  label,
  value,
  options,
  onPick,
  extra,
  searchable = false,
  searchPlaceholder,
}: {
  label: string
  value: string
  options: { id: T; label: string; meta?: string; on: boolean }[]
  onPick: (id: T) => void
  extra?: { label: string; on: boolean; onPick: () => void }
  searchable?: boolean
  searchPlaceholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const close = () => {
    setOpen(false)
    setQ('')
  }
  useDismiss(open, close, root, btn, pop)
  const pick = (f: () => void) => () => {
    f()
    close()
    btn.current?.focus()
  }
  const allItems = [
    ...options.map((o) => ({ key: o.id as string, label: o.label, meta: o.meta, on: o.on, onPick: () => onPick(o.id) })),
    ...(extra ? [{ key: '__extra', label: extra.label, meta: undefined, on: extra.on, onPick: extra.onPick }] : []),
  ]
  const trimmed = norm(q.trim())
  const shown = searchable && trimmed
    ? allItems.filter((o) => norm(o.label).includes(trimmed) || (o.meta ? norm(o.meta).includes(trimmed) : false))
    : allItems

  return (
    <div ref={root} className="ind-pos">
      <button
        ref={btn}
        type="button"
        title={`${label}: ${value}`}
        className={`ind-field ${open ? 'is-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span className="ind-field__label">{label}</span>
        <span className="ind-field__value">{withSep(value)}</span>
        <ChevronDown size={16} className="ind-field__icon" aria-hidden="true" />
      </button>
      <AnchoredPopoverPortal
        anchorEl={btn.current}
        open={open}
        align="start"
        prefer="bottom"
        offset={6}
        matchWidth={searchable}
        matchMinWidth={!searchable}
        popRef={pop}
        className="ind-page"
      >
        {searchable ? (
          <div className="ind-menu ind-menu--searchable">
            <div className="ind-cov-symdrop__search">
              <Search size={14} className="ind-cov-symdrop__sicon" aria-hidden="true" />
              <input
                autoFocus
                type="text"
                className="ind-cov-symdrop__sinput"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={searchPlaceholder ?? `جستجوی ${label}…`}
                aria-label={searchPlaceholder ?? `جستجوی ${label}`}
              />
              {q && (
                <button
                  type="button"
                  className="ind-cov-symdrop__sclear"
                  aria-label="پاک کردن جستجو"
                  onClick={() => setQ('')}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
            <ul className="ind-cov-symdrop__list" role="listbox" aria-label={label}>
              {shown.map((o) => (
                <li key={o.key} role="option" aria-selected={o.on}>
                  <button type="button" className={o.on ? 'is-on' : ''} onClick={pick(o.onPick)}>
                    <span className="ind-menu__name">{withSep(o.label)}</span>
                    {o.meta && <span className="ind-menu__meta n">{o.meta}</span>}
                  </button>
                </li>
              ))}
              {!shown.length && <li className="ind-cov-symdrop__empty">موردی یافت نشد</li>}
            </ul>
          </div>
        ) : (
          <ul className="ind-menu" role="listbox" aria-label={label}>
            {shown.map((o) => (
              <li key={o.key} role="option" aria-selected={o.on}>
                <button type="button" className={o.on ? 'is-on' : ''} onClick={pick(o.onPick)}>
                  <span className="ind-menu__name">{withSep(o.label)}</span>
                  {o.meta && <span className="ind-menu__meta n">{o.meta}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </AnchoredPopoverPortal>
    </div>
  )
}

/**
 * The page filter (page-prompt §7) in the system's filter card: symbol, period preset, month range,
 * amount unit and reset.
 */
export function FilterBar({
  ds,
  symbol,
  onSymbol,
  range,
  onRange,
  unit,
  onUnit,
  onReset,
  pickerOpen,
  onPicker,
}: {
  ds: Dataset | null
  symbol: Symbol
  onSymbol: (s: Symbol) => void
  range: Range
  onRange: (r: Range) => void
  unit: Unit
  onUnit: (u: Unit) => void
  onReset: () => void
  pickerOpen: boolean
  onPicker: (open: boolean) => void
}) {
  const preset = presetOf(range)
  // «از ماه تا ماه» appears only once «دلخواه» is chosen (or the range matches no preset)
  const [custom, setCustom] = useState(false)
  const showRange = custom || !preset
  const dirty = custom || symbol !== DATA_SYMBOL || unit !== 'usd' || range.from !== DEFAULT_RANGE.from || range.to !== DEFAULT_RANGE.to
  const rngRef = useRef<HTMLDivElement>(null)
  const rngBtn = useRef<HTMLButtonElement>(null)
  const rngPop = useRef<HTMLDivElement>(null)
  useDismiss(pickerOpen, () => onPicker(false), rngRef, rngBtn, rngPop)

  return (
    <section className="ind-filter ind-filter--inline" aria-labelledby="ind-filter-title">
      <div className="ind-filter__row ind-filter__row--inline">
        <h2 id="ind-filter-title" className="ind-filter__title">
          <Funnel size={15} aria-hidden="true" />
          فیلترها
        </h2>

        <div className="ind-field--sym">
          <MenuField
            label="نماد"
            value={symbol}
            options={SYMBOLS.map((s) => ({ id: s, label: s, on: s === symbol }))}
            onPick={onSymbol}
            searchable
            searchPlaceholder="جستجوی نماد یا شرکت..."
          />
        </div>

        <div className="ind-field-wrap--pre">
          <MenuField
            label="بازه زمانی"
            value={showRange ? 'دلخواه' : preset!.label}
            options={PRESETS.map((p) => ({ id: p.id, label: p.label, meta: `${AXIS[p.from]} – ${AXIS[p.to]}`, on: preset?.id === p.id }))}
            onPick={(id) => {
              const p = PRESETS.find((x) => x.id === id)!
              setCustom(false)
              onPicker(false)
              onRange({ from: p.from, to: p.to })
            }}
            // «دلخواه»: brings in «از ماه تا ماه» and opens its picker
            extra={{
              label: 'دلخواه',
              on: showRange,
              onPick: () => {
                setCustom(true)
                onPicker(true)
              },
            }}
          />
        </div>

        {showRange && (
          <div ref={rngRef} className="ind-pos ind-field-wrap--rng">
            <button ref={rngBtn} type="button" title={`از ${monthName(AXIS[range.from])} تا ${monthName(AXIS[range.to])}`} className={`ind-field ${pickerOpen ? 'is-open' : ''}`} aria-haspopup="dialog" aria-expanded={pickerOpen} onClick={() => onPicker(!pickerOpen)}>
              <Calendar size={16} className="ind-field__icon" aria-hidden="true" />
              <span className="ind-field__label">از ماه تا ماه</span>
              <span className="ind-field__value">
                {monthName(AXIS[range.from])} تا {monthName(AXIS[range.to])}
              </span>
            </button>
            <AnchoredPopoverPortal anchorEl={rngBtn.current} open={pickerOpen} align="start" prefer="bottom" offset={6} popRef={rngPop} className="ind-page">
              <RangePicker
                ds={ds}
                range={range}
                onRange={onRange}
                onClose={() => {
                  onPicker(false)
                  rngBtn.current?.focus()
                }}
              />
            </AnchoredPopoverPortal>
          </div>
        )}

        <Seg label="واحد مبلغ" value={unit} onChange={onUnit} options={(['usd', 'mr'] as const).map((u) => ({ value: u, label: UNIT_LABEL[u] }))} />

        <button
          type="button"
          className={`ind-filter__clear ${dirty ? 'is-on' : ''}`}
          disabled={!dirty}
          onClick={() => {
            setCustom(false)
            onReset()
          }}
        >
          پاک کردن فیلترها
        </button>
      </div>
    </section>
  )
}

/** The symbol's report line, on the page under the filter card */
export function SymbolInfo({
  symbol,
  hasData,
  end,
  version,
  to,
}: {
  symbol: Symbol
  hasData: boolean
  end: string | null
  version: string | null
  to: string
}) {
  const [factsOpen, setFactsOpen] = useState(false)
  const factsPopId = useId()
  const factsRootRef = useRef<HTMLDivElement>(null)
  const factsBtnRef = useRef<HTMLButtonElement>(null)
  const factsPopRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<number | null>(null)
  useDismiss(factsOpen, () => setFactsOpen(false), factsRootRef, factsBtnRef, factsPopRef)

  const showFacts = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    setFactsOpen(true)
  }
  const hideFactsLater = () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = window.setTimeout(() => setFactsOpen(false), 80)
  }

  return (
    <div className="ind-symbol">
      <div className="ind-symbol__main">
        <p className="ind-symbol__name">
          <span>{withSep(symbol)}</span>
          {!hasData && <span className="ind-symbol__note">(داده‌ای برای این نماد ثبت نشده است)</span>}
        </p>
        {hasData && (
          <div
            ref={factsRootRef}
            className={`ind-symfacts ${factsOpen ? 'is-open' : ''}`}
            onMouseEnter={showFacts}
            onMouseLeave={hideFactsLater}
          >
            <button
              ref={factsBtnRef}
              type="button"
              className="ind-symfacts__trigger"
              aria-expanded={factsOpen}
              aria-describedby={factsPopId}
              onClick={() => setFactsOpen((v) => !v)}
              onFocus={showFacts}
              onBlur={hideFactsLater}
            >
              <Info size={14} aria-hidden="true" />
              <span>اطلاعات گزارش</span>
            </button>
            <AnchoredPopoverPortal
              anchorEl={factsBtnRef.current}
              open={factsOpen}
              align="start"
              prefer="bottom"
              offset={8}
              popRef={factsPopRef}
              className="ind-page"
              onMouseEnter={showFacts}
              onMouseLeave={hideFactsLater}
            >
              <div id={factsPopId} role="group" aria-label="اطلاعات گزارش نماد" className="ind-symfacts__pop">
                <strong className="ind-symfacts__title">اطلاعات گزارش</strong>
                <dl className="ind-symfacts__list">
                  <div>
                    <dt>شروع داده‌ها</dt>
                    <dd className="n">{DATA_START}</dd>
                  </div>
                  <div>
                    <dt>آخرین گزارش{version ? ` (${version})` : ''}</dt>
                    <dd className="n">{end ?? to}</dd>
                  </div>
                  <div>
                    <dt>پایان سال مالی</dt>
                    <dd className="n">{FISCAL_YEAR_END}</dd>
                  </div>
                </dl>
              </div>
            </AnchoredPopoverPortal>
          </div>
        )}
      </div>
      <a className="ind-link" href={CODAL_URL} target="_blank" rel="noreferrer">
        گزارش کدال
        <ExternalLink size={13} aria-hidden="true" />
      </a>
    </div>
  )
}

const YEARS = [yearOf(AXIS_START), yearOf(AXIS_END)]

/** Two month grids, «از ماه» and «تا ماه»; picks apply at once, «تأیید» closes (§7 RangePicker) */
function RangePicker({ ds, range, onRange, onClose }: { ds: Dataset | null; range: Range; onRange: (r: Range) => void; onClose: () => void }) {
  // The ready-made periods live in «بازه زمانی»; the picker is only for any two months. Focus goes to the dialog on open
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => box.current?.focus(), [])
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
    }
  }
  return (
    <div ref={box} tabIndex={-1} className="ind-picker" role="dialog" aria-label="انتخاب بازه‌ی زمانی" onKeyDown={onKey}>
      <div className="ind-picker__head">
        <strong>انتخاب بازه‌ی زمانی</strong>
      </div>
      <div className="ind-picker__cols">
        <MonthGrid title="از ماه" side="from" ds={ds} range={range} onPick={(i) => onRange({ from: i, to: Math.max(i, range.to) })} />
        <MonthGrid title="تا ماه" side="to" ds={ds} range={range} onPick={(i) => onRange({ from: Math.min(i, range.from), to: i })} />
      </div>
      <div className="ind-picker__foot">
        <span className="ind-picker__key">
          <span className="ind-dot" aria-hidden="true" />
          ماه دارای داده
          <span aria-hidden="true">·</span>
          بازه:{' '}
          <span className="n">
            {AXIS[range.from]} تا {AXIS[range.to]}
          </span>
        </span>
        <button type="button" className="ind-btn ind-btn--primary ind-btn--sm" onClick={onClose}>
          اعمال
        </button>
      </div>
    </div>
  )
}

function MonthGrid({ title, side, ds, range, onPick }: { title: string; side: 'from' | 'to'; ds: Dataset | null; range: Range; onPick: (i: number) => void }) {
  const selected = AXIS[side === 'from' ? range.from : range.to]
  const [year, setYear] = useState(yearOf(selected))
  const has = new Set(ds?.months ?? [])
  return (
    <div className="ind-grid">
      <p className="ind-grid__head">
        {title}: <b>{monthName(selected)}</b>
      </p>
      <div className="ind-year">
        {/* RTL: the earlier year on the right, the later on the left */}
        <button type="button" aria-label="سال قبل" disabled={year <= YEARS[0]} onClick={() => setYear(year - 1)}>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        <span className="n">{faDigits(String(year))}</span>
        <button type="button" aria-label="سال بعد" disabled={year >= YEARS[1]} onClick={() => setYear(year + 1)}>
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="ind-months">
        {MONTH_NAMES.map((name, k) => {
          const code = `${year}/${String(k + 1).padStart(2, '0')}`
          const i = AXIS.indexOf(code)
          const disabled = i < 0 || (side === 'from' ? i > range.to : i < range.from)
          const on = code === selected
          const between = i > range.from && i < range.to
          return (
            <button key={code} type="button" className={`ind-month ${on ? 'is-on' : ''} ${between ? 'is-between' : ''}`} disabled={disabled} aria-pressed={on} aria-label={`${monthName(code)}${has.has(code) ? '، دارای داده' : ''}`} onClick={() => onPick(i)}>
              {has.has(code) && <span className="ind-dot" aria-hidden="true" />}
              {name}
            </button>
          )
        })}
      </div>
    </div>
  )
}
