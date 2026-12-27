import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Search, SlidersHorizontal, X } from '../../components/ui/icons'
import { Panel } from '../../components/overview/Panel'
import type { CoverageModel } from '../../lib/industry/coverage'
import { buildCoverageReportsModel } from '../../lib/industry/coverageReports'
import type { InternalCheckRow } from '../../lib/industry/coverageReports'
import { fa, signed } from '../../lib/industry/format'
import { AXIS, AXIS_END, AXIS_START, MONTH_NAMES, faDigits, monthName, yearOf } from '../../lib/industry/months'
import { Num, TablePager } from './TablePager'
import type { PageSize } from './TablePager'

type VersionSortKey = 'shortName' | 'month' | 'version' | 'statusLabel'
type CheckSortKey = 'shortName' | 'tableLabel' | 'control' | 'diff' | 'statusLabel'
type ContSortKey = 'shortName' | 'tableLabel' | 'diff'
type Sort<K extends string> = { key: K; dir: 'asc' | 'desc' } | null

interface MonthRange {
  from: string
  to: string
}

const RANGE_YEARS = [yearOf(AXIS_START), yearOf(AXIS_END)]

const CONTROL_TITLES: Record<string, string> = {
  adjustment: 'تطبیق اصلاحیه',
  rollforward: 'تداوم مانده و گردش تجمعی',
  first_month_opening: 'مانده ابتدای سال مالی',
  fx_rate_missing: 'نبود نرخ یا معادل ارزی',
  title_in_items: 'عنوان در ستون اقلام',
  consistency: 'کنترل سازگاری داخلی جدول',
}

const normSearch = (s: string) =>
  s
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .toLowerCase()

interface FilterOption {
  value: string
  label: string
  count: number
  mono?: boolean
}

function buildOptions<T>(
  rows: T[],
  getKey: (r: T) => string | null | undefined,
  getLabel: (r: T) => string | null | undefined = getKey,
  mono = false,
  sortDesc = false,
): FilterOption[] {
  const map = new Map<string, { label: string; count: number }>()
  for (const r of rows) {
    const k = getKey(r)
    const lbl = getLabel(r)
    if (k == null || k === '' || lbl == null || lbl === '') continue
    const cur = map.get(k)
    if (cur) cur.count += 1
    else map.set(k, { label: lbl, count: 1 })
  }
  return Array.from(map.entries())
    .map(([value, info]) => ({ value, label: info.label, count: info.count, mono }))
    .sort((a, b) =>
      sortDesc
        ? b.value.localeCompare(a.value)
        : (a.label ?? '').localeCompare(b.label ?? '', 'fa'),
    )
}

function TableSearchInput({
  value,
  onChange,
  placeholder,
  disabled = false,
}: {
  value: string
  onChange: (next: string) => void
  placeholder: string
  disabled?: boolean
}) {
  return (
    <div className="ind-cov-tsearch">
      <Search size={15} className="ind-cov-tsearch__icon" aria-hidden="true" />
      <input
        type="text"
        className="ind-cov-tsearch__input"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') e.currentTarget.blur()
        }}
        autoComplete="off"
      />
      {value && !disabled && (
        <button
          type="button"
          className="ind-cov-tsearch__clear"
          aria-label="پاک کردن جست‌وجو"
          onClick={() => onChange('')}
        >
          <X size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

interface FilterChip {
  key: string
  label: string
  value: string
  mono?: boolean
  onRemove: () => void
}

function ReportFilterBar({
  ariaLabel,
  searchValue,
  searchPlaceholder,
  onSearchChange,
  activeFilterCount,
  chips,
  onClearAll,
  toolbarEnd,
  disabled = false,
  children,
}: {
  ariaLabel: string
  searchValue: string
  searchPlaceholder: string
  onSearchChange: (next: string) => void
  activeFilterCount: number
  chips: FilterChip[]
  onClearAll: () => void
  toolbarEnd?: ReactNode
  disabled?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const popTitleId = useId()
  const filterAnchorRef = useRef<HTMLDivElement>(null)
  const filterBtnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  const closePopover = (restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) queueMicrotask(() => filterBtnRef.current?.focus())
  }

  useEffect(() => {
    if (!open || disabled) return
    const onPointerDown = (e: PointerEvent) => {
      if (!filterAnchorRef.current?.contains(e.target as Node)) {
        closePopover(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (e.defaultPrevented || popRef.current?.querySelector('.ind-cov-fcombo.is-open')) return
      closePopover(true)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, disabled])

  const hasSearch = searchValue.trim().length > 0
  const allChips: FilterChip[] = hasSearch
    ? [
        {
          key: '__search',
          label: 'جست‌وجو',
          value: searchValue.trim(),
          onRemove: () => onSearchChange(''),
        },
        ...chips,
      ]
    : chips

  return (
    <div className="ind-cov-tfilters" role="region" aria-label={ariaLabel}>
      <div className="ind-cov-tbar">
        <TableSearchInput
          value={searchValue}
          placeholder={searchPlaceholder}
          disabled={disabled}
          onChange={onSearchChange}
        />
        <div ref={filterAnchorRef} className="ind-cov-fanchor">
          <button
            ref={filterBtnRef}
            type="button"
            className={`ind-cov-fbtn ${open ? 'is-open' : ''} ${activeFilterCount > 0 ? 'has-active' : ''}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            disabled={disabled}
            onClick={() => setOpen((v) => !v)}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>فیلترها</span>
            {activeFilterCount > 0 && <span className="ind-cov-fbtn__count">{fa(activeFilterCount)}</span>}
          </button>

          {open && !disabled && (
            <div
              ref={popRef}
              className="ind-cov-fpop"
              role="dialog"
              aria-labelledby={popTitleId}
              tabIndex={-1}
            >
              <header className="ind-cov-fpop__headwrap">
                <strong id={popTitleId} className="ind-cov-fpop__title">
                  فیلتر
                </strong>
                <button
                  type="button"
                  className="ind-cov-fpop__close"
                  aria-label="بستن فیلترها"
                  onClick={() => closePopover(true)}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </header>

              <div className="ind-cov-fpop__grid">{children}</div>

              <footer className="ind-cov-fpop__foot">
                {activeFilterCount > 0 && (
                  <button type="button" className="ind-cov-fclear" onClick={onClearAll}>
                    <X size={13} aria-hidden="true" />
                    پاک کردن همه
                  </button>
                )}
                <div className="ind-cov-fpop__actions">
                  <button type="button" className="ind-btn ind-btn--primary" onClick={() => closePopover(true)}>
                    اعمال
                  </button>
                </div>
              </footer>
            </div>
          )}
        </div>
        {toolbarEnd && <div className="ind-cov-tbar__end">{toolbarEnd}</div>}
      </div>

      {allChips.length > 0 && (
        <div className="ind-cov-chipsbar" aria-label="فیلترهای فعال">
          <div className="ind-cov-chipsbar__list">
            {allChips.map((chip) => (
              <span key={chip.key} className="ind-cov-fchip">
                <span className="ind-cov-fchip__lbl">{chip.label}:</span>
                <span className={`ind-cov-fchip__val ${chip.mono ? 'ind-cov-fchip__val--mono' : ''}`} dir={chip.mono ? 'ltr' : undefined}>
                  {chip.value}
                </span>
                <button
                  type="button"
                  className="ind-cov-fchip__del"
                  aria-label={`حذف فیلتر ${chip.label} ${chip.value}`}
                  onClick={chip.onRemove}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
          <div className="ind-cov-chipsbar__end">
            <button type="button" className="ind-cov-fclear" onClick={onClearAll}>
              <X size={13} aria-hidden="true" />
              پاک کردن همه
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function MultiFilterDropdown({
  label,
  options,
  selected,
  onChange,
  searchable = false,
  disabled = false,
}: {
  label: string
  options: FilterOption[]
  selected: string[]
  onChange: (next: string[]) => void
  searchable?: boolean
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    if (searchable || options.length >= 6) {
      searchRef.current?.focus()
    }
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, searchable, options.length])

  const showSearch = searchable || options.length >= 6
  const visible = useMemo(() => {
    const q = normSearch(query.trim())
    if (!q) return options
    return options.filter((o) => normSearch(o.label).includes(q) || normSearch(o.value).includes(q))
  }, [options, query])

  const toggleVal = (val: string) => {
    onChange(selected.includes(val) ? selected.filter((x) => x !== val) : [...selected, val])
  }

  const summaryText =
    selected.length === 0
      ? 'همه'
      : selected.length === 1
        ? options.find((o) => o.value === selected[0])?.label ?? selected[0]
        : `${fa(selected.length)} مورد`

  return (
    <div ref={rootRef} className={`ind-cov-symcombo ind-cov-fcombo ${open ? 'is-open' : ''}`}>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        className={`ds-select__trigger ind-cov-symtrigger ${open ? 'is-open' : ''} ${selected.length > 0 ? 'is-active' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="ind-cov-symtrigger__text">
          <span className="ind-cov-fbtn__lbl">{label}:</span>{' '}
          <span className={selected.length > 0 ? 'ind-cov-fbtn__active' : undefined}>{summaryText}</span>
        </span>
        <ChevronDown size={16} className="ds-select__chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="ds-select__pop ind-cov-sympop" role="dialog" aria-label={`فیلتر ${label}`}>
          {showSearch && (
            <div className="ind-cov-symsearch-wrap">
              <Search size={14} className="ind-cov-symsearch__icon" aria-hidden="true" />
              <input
                ref={searchRef}
                type="text"
                className="ds-select__search ind-cov-symsearch"
                placeholder={`جست‌وجو در ${label}…`}
                aria-label={`جست‌وجو در ${label}`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && query) {
                    e.stopPropagation()
                    setQuery('')
                  }
                }}
                autoComplete="off"
              />
              {query && (
                <button
                  type="button"
                  className="ind-cov-symsearch__clear"
                  aria-label="پاک کردن جست‌وجو"
                  onClick={() => {
                    setQuery('')
                    searchRef.current?.focus()
                  }}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {selected.length > 0 && (
            <div className="ind-cov-fpop__head">
              <span>
                <b className="n">{fa(selected.length)}</b> انتخاب‌شده
              </span>
              <button type="button" className="ind-cov-fpop__clear" onClick={() => onChange([])}>
                پاک کردن
              </button>
            </div>
          )}

          <ul className="ds-select__list ind-cov-symmenu" role="listbox" aria-multiselectable="true" aria-label={label}>
            {(!query.trim() || 'همه'.includes(normSearch(query.trim()))) && (
              <li role="option" aria-selected={selected.length === 0}>
                <button
                  type="button"
                  className={`ds-select__option ind-cov-symmenu__opt ${selected.length === 0 ? 'is-on' : ''}`}
                  onClick={() => onChange([])}
                >
                  <span className="ind-cov-symmenu__label">
                    <span>همه</span>
                    <span className="ind-cov-symmenu__name n">({fa(options.length)})</span>
                  </span>
                  {selected.length === 0 && <Check size={14} aria-hidden="true" />}
                </button>
              </li>
            )}
            {visible.length > 0 ? (
              visible.map((o) => {
                const isOn = selected.includes(o.value)
                return (
                  <li key={o.value} role="option" aria-selected={isOn}>
                    <button
                      type="button"
                      className={`ds-select__option ind-cov-symmenu__opt ${isOn ? 'is-on' : ''}`}
                      onClick={() => toggleVal(o.value)}
                    >
                      <span className="ind-cov-symmenu__label">
                        <span className={o.mono ? 'ind-cov-code' : undefined} dir={o.mono ? 'ltr' : undefined}>
                          {o.label}
                        </span>
                        <span className="ind-cov-symmenu__name n">({fa(o.count)})</span>
                      </span>
                      {isOn && <Check size={14} aria-hidden="true" />}
                    </button>
                  </li>
                )
              })
            ) : (
              <li className="ds-select__empty">موردی یافت نشد</li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

function RangeMonthGrid({
  title,
  side,
  value,
  availableMonths,
  onPick,
}: {
  title: string
  side: 'from' | 'to'
  value: MonthRange | null
  availableMonths: Set<string>
  onPick: (code: string) => void
}) {
  const selected = value ? (side === 'from' ? value.from : value.to) : null
  const defaultYear = side === 'from' ? Math.max(RANGE_YEARS[0], RANGE_YEARS[1] - 1) : RANGE_YEARS[1]
  const [year, setYear] = useState(selected ? yearOf(selected) : defaultYear)

  return (
    <div className="ind-grid" role="group" aria-label={title}>
      <div className="ind-year">
        <button type="button" aria-label="سال قبل" disabled={year <= RANGE_YEARS[0]} onClick={() => setYear((y) => y - 1)}>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        <span className="n">{faDigits(String(year))}</span>
        <button type="button" aria-label="سال بعد" disabled={year >= RANGE_YEARS[1]} onClick={() => setYear((y) => y + 1)}>
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="ind-months">
        {MONTH_NAMES.map((name, k) => {
          const code = `${year}/${String(k + 1).padStart(2, '0')}`
          const inAxis = AXIS.includes(code)
          const disabled =
            !inAxis ||
            (side === 'from' && value ? code > value.to : false) ||
            (side === 'to' && value ? code < value.from : false)
          const on = selected === code
          const between = Boolean(value && code > value.from && code < value.to)
          return (
            <button
              key={code}
              type="button"
              className={`ind-month ${on ? 'is-on' : ''} ${between ? 'is-between' : ''}`}
              disabled={disabled}
              aria-pressed={on}
              aria-label={`${monthName(code)}${availableMonths.has(code) ? '، دارای گزارش' : ''}`}
              onClick={() => onPick(code)}
            >
              {availableMonths.has(code) && <span className="ind-dot" aria-hidden="true" />}
              {name}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function MonthRangeFilter({
  label,
  value,
  availableMonths,
  onChange,
}: {
  label: string
  value: MonthRange | null
  availableMonths: Set<string>
  onChange: (next: MonthRange | null) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    popRef.current?.focus()
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const onPopKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      btnRef.current?.focus()
    }
  }

  return (
    <div ref={rootRef} className={`ind-cov-symcombo ind-cov-fcombo ind-cov-fcombo--range ${open ? 'is-open' : ''}`}>
      <button
        ref={btnRef}
        type="button"
        title={value ? `از ${monthName(value.from)} تا ${monthName(value.to)}` : `${label}: همه`}
        className={`ds-select__trigger ind-cov-symtrigger ${open ? 'is-open' : ''} ${value ? 'is-active' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="ind-cov-symtrigger__text ind-cov-range__text">
          <Calendar size={14} className="ind-cov-range__icon" aria-hidden="true" />
          {value ? (
            <>
              <span className="ind-cov-fbtn__lbl">بازه زمانی:</span>{' '}
              <span className="ind-cov-fbtn__active">
                از <span className="n">{faDigits(value.from)}</span> تا <span className="n">{faDigits(value.to)}</span>
              </span>
            </>
          ) : (
            <>
              <span className="ind-cov-fbtn__lbl">{label}:</span> <span>همه</span>
            </>
          )}
        </span>
        <ChevronDown size={16} className="ds-select__chevron" aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={popRef}
          tabIndex={-1}
          className="ind-picker ind-cov-rpicker"
          role="dialog"
          aria-label={`انتخاب بازه ${label}`}
          onKeyDown={onPopKey}
        >
          <div className="ind-picker__head ind-cov-rpicker__head">
            <strong className="ind-cov-rpicker__title">انتخاب بازه زمانی</strong>
            <div className={`ind-cov-rpicker__pill ${value ? 'is-set' : ''}`} aria-live="polite">
              {value ? (
                <>
                  <span className="ind-cov-rpicker__edge">
                    <span className="ind-cov-rpicker__lbl">از</span>
                    <b>{monthName(value.from)}</b>
                  </span>
                  <ArrowLeft size={12} className="ind-cov-rpicker__arrow" aria-hidden="true" />
                  <span className="ind-cov-rpicker__edge">
                    <span className="ind-cov-rpicker__lbl">تا</span>
                    <b>{monthName(value.to)}</b>
                  </span>
                </>
              ) : (
                <span className="ind-cov-rpicker__empty">همه ماه‌ها</span>
              )}
            </div>
          </div>
          <div className="ind-picker__cols">
            <RangeMonthGrid
              title="از ماه"
              side="from"
              value={value}
              availableMonths={availableMonths}
              onPick={(code) => {
                const nextTo = value?.to && value.to >= code ? value.to : AXIS_END
                onChange({ from: code, to: nextTo })
              }}
            />
            <RangeMonthGrid
              title="تا ماه"
              side="to"
              value={value}
              availableMonths={availableMonths}
              onPick={(code) => {
                const nextFrom = value?.from && value.from <= code ? value.from : AXIS_START
                onChange({ from: nextFrom, to: code })
              }}
            />
          </div>
          <div className="ind-picker__foot">
            <span className="ind-picker__key">
              <span className="ind-dot" aria-hidden="true" />
              ماه دارای گزارش
            </span>
            <div className="ind-cov-rpicker__actions">
              {value && (
                <button
                  type="button"
                  className="ind-btn ind-btn--sm"
                  onClick={() => onChange(null)}
                >
                  پاک کردن
                </button>
              )}
              <button
                type="button"
                className="ind-btn ind-btn--primary ind-btn--sm"
                onClick={() => {
                  setOpen(false)
                  btnRef.current?.focus()
                }}
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function downloadCsv(filename: string, headers: string[], rows: (string | number | null)[][]) {
  const esc = (v: string | number | null) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))]
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function SortIcon({ dir }: { dir: 'asc' | 'desc' | null }) {
  if (dir === 'asc') return <ArrowUp size={13} aria-hidden="true" />
  if (dir === 'desc') return <ArrowDown size={13} aria-hidden="true" />
  return <ArrowUpDown size={13} className="ind-sort__idle" aria-hidden="true" />
}

function nextSort<K extends string>(cur: Sort<K>, key: K, defaultDir: 'asc' | 'desc' = 'asc'): Sort<K> {
  if (cur?.key !== key) return { key, dir: defaultDir }
  if (cur.dir === defaultDir) return { key, dir: defaultDir === 'asc' ? 'desc' : 'asc' }
  return null
}

function EmptyRevisionIllustration() {
  return (
    <svg
      className="ind-cov-empty__art"
      width="72"
      height="58"
      viewBox="0 0 72 58"
      fill="none"
      aria-hidden="true"
    >
      <rect x="10" y="10" width="38" height="42" rx="6" fill="var(--raw-slate-100)" stroke="var(--raw-slate-200)" strokeWidth="1.5" />
      <rect x="20" y="6" width="38" height="42" rx="6" fill="var(--color-card)" stroke="var(--raw-slate-300)" strokeWidth="1.5" />
      <line x1="27" y1="16" x2="49" y2="16" stroke="var(--raw-slate-300)" strokeWidth="2" strokeLinecap="round" />
      <line x1="27" y1="23" x2="45" y2="23" stroke="var(--raw-slate-200)" strokeWidth="2" strokeLinecap="round" />
      <line x1="27" y1="30" x2="41" y2="30" stroke="var(--raw-slate-200)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="54" cy="40" r="11" fill="var(--raw-emerald-50)" stroke="var(--raw-emerald-500)" strokeWidth="1.5" />
      <path d="M49.5 40.2L52.6 43.2L58.5 37" stroke="var(--raw-emerald-600)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}


/**
 * «گزارش‌ها» tab inside Data Coverage:
 * 1) نسخه‌های گزارش (search + نماد + بازه ماه از-تا)
 * 2) کنترل‌های داخل هر گزارش (search + نماد + جدول + کنترل + بازه تاریخ از-تا)
 * 3) پیوستگی میان گزارش‌ها (search + نماد + جدول + قلم)
 * 4) اصلاحیه‌های اعلام‌نشده (search + نماد + وضعیت)
 */
export function CoverageReportsTab({ model }: { model: CoverageModel }) {
  const reports = useMemo(() => buildCoverageReportsModel(model), [model])

  /* ── 1) نسخه‌های گزارش ── */
  const [verMultiOnly, setVerMultiOnly] = useState(true)
  const [verQuery, setVerQuery] = useState('')
  const [verSyms, setVerSyms] = useState<string[]>([])
  const [verRange, setVerRange] = useState<MonthRange | null>(null)
  const [verSort, setVerSort] = useState<Sort<VersionSortKey>>(null)
  const [verPage, setVerPage] = useState(1)
  const [verSize, setVerSize] = useState<PageSize>(10)

  const verBase = useMemo(
    () => (verMultiOnly ? reports.versions.filter((r) => r.isMultiVersion) : reports.versions),
    [reports.versions, verMultiOnly],
  )
  const verSymOpts = useMemo(() => buildOptions(verBase, (r) => r.shortName), [verBase])
  const verAvailableMonths = useMemo(() => new Set(verBase.map((r) => r.month)), [verBase])

  const verRows = useMemo(() => {
    const q = normSearch(verQuery.trim())
    const filtered = verBase.filter((r) => {
      if (verSyms.length && !verSyms.includes(r.shortName)) return false
      if (verRange && (r.month < verRange.from || r.month > verRange.to)) return false
      if (q) {
        const hay = normSearch(`${r.shortName} ${r.month} ${faDigits(r.month)} ${r.version} ${r.title} ${r.trackingNo} ${faDigits(r.trackingNo)}`)
        if (!hay.includes(q)) return false
      }
      return true
    })
    if (!verSort) return filtered
    const k = verSort.dir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => a[verSort.key].localeCompare(b[verSort.key], 'fa') * k)
  }, [verBase, verQuery, verSyms, verRange, verSort])

  const verPages = Math.max(1, Math.ceil(verRows.length / verSize))
  const verCurPage = Math.min(verPage, verPages)
  const verShown = verRows.slice((verCurPage - 1) * verSize, verCurPage * verSize)

  /* ── 2) کنترل‌های داخل هر گزارش ── */
  const [chkQuery, setChkQuery] = useState('')
  const [chkSyms, setChkSyms] = useState<string[]>([])
  const [chkTables, setChkTables] = useState<string[]>([])
  const [chkControls, setChkControls] = useState<string[]>([])
  const [chkRange, setChkRange] = useState<MonthRange | null>(null)
  const [chkSort, setChkSort] = useState<Sort<CheckSortKey>>(null)
  const [chkPage, setChkPage] = useState(1)
  const [chkSize, setChkSize] = useState<PageSize>(10)
  const [activeCheckRow, setActiveCheckRow] = useState<InternalCheckRow | null>(null)
  const [copiedTracking, setCopiedTracking] = useState(false)
  const chkModalTriggerRef = useRef<HTMLButtonElement | null>(null)

  const closeCheckModal = () => {
    setActiveCheckRow(null)
    setCopiedTracking(false)
    queueMicrotask(() => chkModalTriggerRef.current?.focus())
  }

  const copyTrackingNo = (trackingNo: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(trackingNo).catch(() => {})
    }
    setCopiedTracking(true)
    window.setTimeout(() => setCopiedTracking(false), 1600)
  }

  useEffect(() => {
    if (!activeCheckRow) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCheckModal()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeCheckRow])

  const chkSymOpts = useMemo(() => buildOptions(reports.checks, (r) => r.shortName), [reports.checks])
  const chkTableOpts = useMemo(() => buildOptions(reports.checks, (r) => r.tableLabel), [reports.checks])
  const chkCtrlOpts = useMemo(() => buildOptions(reports.checks, (r) => r.control, (r) => r.control, true), [reports.checks])
  const chkAvailableMonths = useMemo(() => new Set(reports.checks.map((r) => r.month)), [reports.checks])

  const chkRows = useMemo(() => {
    const q = normSearch(chkQuery.trim())
    const filtered = reports.checks.filter((r) => {
      if (chkSyms.length && !chkSyms.includes(r.shortName)) return false
      if (chkTables.length && !chkTables.includes(r.tableLabel)) return false
      if (chkControls.length && !chkControls.includes(r.control)) return false
      if (chkRange && (r.month < chkRange.from || r.month > chkRange.to)) return false
      if (q) {
        const hay = normSearch(`${r.shortName} ${r.tableLabel} ${r.month} ${faDigits(r.month)} ${r.control} ${r.item} ${r.column} ${r.detail} ${r.trackingNo}`)
        if (!hay.includes(q)) return false
      }
      return true
    })
    if (!chkSort) return filtered
    const k = chkSort.dir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      if (chkSort.key === 'diff') return ((a.diff ?? -Infinity) - (b.diff ?? -Infinity)) * k
      return a[chkSort.key].localeCompare(b[chkSort.key], 'fa') * k
    })
  }, [reports.checks, chkQuery, chkSyms, chkTables, chkControls, chkRange, chkSort])

  const chkPages = Math.max(1, Math.ceil(chkRows.length / chkSize))
  const chkCurPage = Math.min(chkPage, chkPages)
  const chkShown = chkRows.slice((chkCurPage - 1) * chkSize, chkCurPage * chkSize)

  /* ── 3) پیوستگی میان گزارش‌ها ── */
  const [contQuery, setContQuery] = useState('')
  const [contSyms, setContSyms] = useState<string[]>([])
  const [contTables, setContTables] = useState<string[]>([])
  const [contItems, setContItems] = useState<string[]>([])
  const [contMetrics, setContMetrics] = useState<string[]>([])
  const [contSort, setContSort] = useState<Sort<ContSortKey>>(null)
  const [contPage, setContPage] = useState(1)
  const [contSize, setContSize] = useState<PageSize>(10)
  const [skipReasonOpen, setSkipReasonOpen] = useState(false)

  const contSymOpts = useMemo(() => buildOptions(reports.continuity, (r) => r.shortName), [reports.continuity])
  const contTableOpts = useMemo(() => buildOptions(reports.continuity, (r) => r.tableLabel), [reports.continuity])
  const contItemOpts = useMemo(
    () => buildOptions(reports.continuity.filter((r) => r.item !== '—'), (r) => r.item),
    [reports.continuity],
  )
  const contMetricOpts = useMemo(
    () => buildOptions(reports.continuity.filter((r) => r.metric !== '—'), (r) => r.metric),
    [reports.continuity],
  )

  const contRows = useMemo(() => {
    const q = normSearch(contQuery.trim())
    const filtered = reports.continuity.filter((r) => {
      if (contSyms.length && !contSyms.includes(r.shortName)) return false
      if (contTables.length && !contTables.includes(r.tableLabel)) return false
      if (contItems.length && !contItems.includes(r.item)) return false
      if (contMetrics.length && !contMetrics.includes(r.metric)) return false
      if (q) {
        const hay = normSearch(`${r.shortName} ${r.tableLabel} ${r.month} ${faDigits(r.month)} ${r.item} ${r.section} ${r.metric} ${r.trackingNo}`)
        if (!hay.includes(q)) return false
      }
      return true
    })
    if (!contSort) return filtered
    const k = contSort.dir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      if (contSort.key === 'diff') return (Math.abs(a.diff) - Math.abs(b.diff)) * k
      return a[contSort.key].localeCompare(b[contSort.key], 'fa') * k
    })
  }, [reports.continuity, contQuery, contSyms, contTables, contItems, contMetrics, contSort])

  const contPages = Math.max(1, Math.ceil(contRows.length / contSize))
  const contCurPage = Math.min(contPage, contPages)
  const contShown = contRows.slice((contCurPage - 1) * contSize, contCurPage * contSize)

  /* ── 4) اصلاحیه‌های اعلام‌نشده ── */
  const [undecQuery, setUndecQuery] = useState('')
  const [undecSyms, setUndecSyms] = useState<string[]>([])
  const [undecStatuses, setUndecStatuses] = useState<string[]>([])
  const undecSymOpts = useMemo(() => buildOptions(reports.undeclared, (r) => r.shortName), [reports.undeclared])
  const undecStatusOpts = useMemo(() => buildOptions(reports.undeclared, (r) => r.statusLabel), [reports.undeclared])

  return (
    <div className="ind-body ind-cov-reports">
      {/* 1) نسخه‌های گزارش */}
      <Panel
        className="ind-card"
        title="نسخه‌های گزارش"
        subtitle="سامانه نسخه جاری را مشخص می‌کند."
        guide="نسخه اصلی و اصلاحیه‌های گزارش ماهانه کدال با وضعیت جاری یا قبلی"
        actions={
          <div className="ind-tactions">
            <button
              type="button"
              className="ind-btn ind-btn--sm ind-btn--soft"
              disabled={!verRows.length}
              onClick={() =>
                downloadCsv(
                  'codal-report-versions.csv',
                  ['نماد', 'ماه', 'نسخه', 'وضعیت', 'تاریخ انتشار', 'عنوان', 'شماره پیگیری', 'لینک کدال'],
                  verRows.map((r) => [r.shortName, r.month, r.version, r.statusLabel, r.publishedAt, r.title, r.trackingNo, r.codalUrl]),
                )
              }
            >
              <Download size={14} aria-hidden="true" />
              دریافت CSV
            </button>
          </div>
        }
      >
        <ReportFilterBar
          ariaLabel="فیلترهای نسخه‌های گزارش"
          searchValue={verQuery}
          searchPlaceholder="نماد، عنوان گزارش یا شماره پیگیری"
          onSearchChange={(q) => {
            setVerQuery(q)
            setVerPage(1)
          }}
          toolbarEnd={
            <label className="ind-cov-chk">
              <input
                type="checkbox"
                className="ind-cov-chk__input"
                checked={verMultiOnly}
                onChange={(e) => {
                  setVerMultiOnly(e.target.checked)
                  setVerPage(1)
                }}
              />
              <span className="ind-cov-chk__box" aria-hidden="true">
                {verMultiOnly && <Check size={12} strokeWidth={2.5} />}
              </span>
              <span className="ind-cov-chk__lbl">ماه‌های چندنسخه‌ای</span>
            </label>
          }
          activeFilterCount={verSyms.length + (verRange ? 1 : 0)}
          chips={[
            ...verSyms.map((sym) => ({
              key: `sym:${sym}`,
              label: 'نماد',
              value: sym,
              onRemove: () => {
                setVerSyms((prev) => prev.filter((x) => x !== sym))
                setVerPage(1)
              },
            })),
            ...(verRange
              ? [
                  {
                    key: 'range',
                    label: 'بازه ماه',
                    value: `از ${faDigits(verRange.from)} تا ${faDigits(verRange.to)}`,
                    onRemove: () => {
                      setVerRange(null)
                      setVerPage(1)
                    },
                  },
                ]
              : []),
          ]}
          onClearAll={() => {
            setVerQuery('')
            setVerSyms([])
            setVerRange(null)
            setVerPage(1)
          }}
        >
          <MultiFilterDropdown
            label="نماد"
            options={verSymOpts}
            selected={verSyms}
            searchable
            onChange={(next) => {
              setVerSyms(next)
              setVerPage(1)
            }}
          />
          <MonthRangeFilter
            label="بازه ماه"
            value={verRange}
            availableMonths={verAvailableMonths}
            onChange={(next) => {
              setVerRange(next)
              setVerPage(1)
            }}
          />
        </ReportFilterBar>

        <div className="ind-table ind-cov-rpttable">
          <table>
            <thead>
              <tr>
                <th scope="col" style={{ width: '11%' }} aria-sort={verSort?.key === 'shortName' ? (verSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setVerSort((s) => nextSort(s, 'shortName')); setVerPage(1) }}>
                    نماد
                    <SortIcon dir={verSort?.key === 'shortName' ? verSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '11%' }} aria-sort={verSort?.key === 'month' ? (verSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setVerSort((s) => nextSort(s, 'month', 'desc')); setVerPage(1) }}>
                    ماه
                    <SortIcon dir={verSort?.key === 'month' ? verSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '14%' }} aria-sort={verSort?.key === 'version' ? (verSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setVerSort((s) => nextSort(s, 'version')); setVerPage(1) }}>
                    نسخه
                    <SortIcon dir={verSort?.key === 'version' ? verSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '14%' }} aria-sort={verSort?.key === 'statusLabel' ? (verSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setVerSort((s) => nextSort(s, 'statusLabel')); setVerPage(1) }}>
                    وضعیت
                    <SortIcon dir={verSort?.key === 'statusLabel' ? verSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '26%' }}>عنوان · تاریخ انتشار</th>
                <th scope="col" style={{ width: '13%' }} className="ind-num">شماره پیگیری</th>
                <th scope="col" style={{ width: '11%' }}>منبع</th>
              </tr>
            </thead>
            <tbody>
              {verShown.map((r) => (
                <tr key={r.id}>
                  <td className="ind-strong">{r.shortName}</td>
                  <td>
                    <span className="n">{faDigits(r.month)}</span>
                  </td>
                  <td>{r.version}</td>
                  <td>
                    <span className={`ind-src ${r.isCurrent ? 'is-source' : 'is-service'}`}>{r.statusLabel}</span>
                  </td>
                  <td>
                    <div className="ind-item">
                      <p className="ind-item__name ind-cov-item__name">{r.title}</p>
                      <p className="ind-item__meta">تاریخ انتشار: {r.publishedAt}</p>
                    </div>
                  </td>
                  <td className="ind-num">
                    <span className="n">{faDigits(r.trackingNo)}</span>
                  </td>
                  <td>
                    <a className="ind-link ind-cov-codal" href={r.codalUrl} target="_blank" rel="noreferrer">
                      کدال
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {verShown.length === 0 && (
          <div className="ind-empty ind-cov-empty ind-cov-empty--sm">
            <p className="ind-cov-empty__sub">گزارشی با فیلترهای انتخاب‌شده یافت نشد.</p>
            <button
              type="button"
              className="ind-btn ind-btn--sm"
              onClick={() => {
                setVerQuery('')
                setVerSyms([])
                setVerRange(null)
                setVerPage(1)
              }}
            >
              پاک کردن فیلترها
            </button>
          </div>
        )}

        <TablePager
          page={verCurPage}
          pages={verPages}
          size={verSize}
          disabled={!verRows.length}
          onPage={setVerPage}
          onSize={(s) => {
            setVerSize(s)
            setVerPage(1)
          }}
        />
        <p className="ind-tfoot">
          <span className="n">{fa(verRows.length)}</span> ردیف
        </p>
      </Panel>

      {/* 2) کنترل‌های داخل هر گزارش */}
      <Panel
        className="ind-card"
        title="کنترل‌های هر گزارش"
        subtitle="کنترل‌های بارگذاری نسخه‌های قبلی و جاری"
        guide="کنترل خودکار ساختار و تراز فایل کدال، مانده اول دوره، تعدیلات و نرخ"
        actions={
          <div className="ind-tactions ind-cov-statactions">
            <div className="ind-cov-statline">
              <span>
                اسکن‌شده: <b className="n">{fa(reports.stats.scannedChecks)}</b>
              </span>
              <span className="ind-cov-statline__sep" aria-hidden="true" />
              <span>
                موفق: <b className="n is-up">{fa(reports.stats.passedChecks)}</b>
              </span>
              <span className="ind-cov-statline__sep" aria-hidden="true" />
              <span>
                ناموفق: <b className="n is-down">{fa(reports.stats.failedChecks)}</b>
              </span>
            </div>
            <button
              type="button"
              className="ind-btn ind-btn--sm ind-btn--soft"
              disabled={!chkRows.length}
              onClick={() =>
                downloadCsv(
                  'codal-internal-checks.csv',
                  ['نماد', 'جدول', 'ماه', 'کنترل', 'ردیف', 'قلم', 'ستون', 'گزارش‌شده', 'مورد انتظار', 'اختلاف', 'توضیح', 'نسخه', 'وضعیت', 'شماره پیگیری', 'لینک کدال'],
                  chkRows.map((r) => [
                    r.shortName,
                    r.tableLabel,
                    r.month,
                    r.control,
                    r.rowNum,
                    r.item,
                    r.column,
                    r.reported,
                    r.expected,
                    r.diff,
                    r.detail,
                    r.version,
                    r.statusLabel,
                    r.trackingNo,
                    r.codalUrl,
                  ]),
                )
              }
            >
              <Download size={14} aria-hidden="true" />
              دریافت CSV
            </button>
          </div>
        }
      >

        <ReportFilterBar
          ariaLabel="فیلترهای کنترل‌های داخل گزارش"
          searchValue={chkQuery}
          searchPlaceholder="نام کنترل، قلم یا توضیح"
          onSearchChange={(q) => {
            setChkQuery(q)
            setChkPage(1)
          }}
          activeFilterCount={chkSyms.length + chkTables.length + chkControls.length + (chkRange ? 1 : 0)}
          chips={[
            ...chkSyms.map((sym) => ({
              key: `sym:${sym}`,
              label: 'نماد',
              value: sym,
              onRemove: () => {
                setChkSyms((prev) => prev.filter((x) => x !== sym))
                setChkPage(1)
              },
            })),
            ...chkTables.map((tbl) => ({
              key: `tbl:${tbl}`,
              label: 'جدول',
              value: tbl,
              onRemove: () => {
                setChkTables((prev) => prev.filter((x) => x !== tbl))
                setChkPage(1)
              },
            })),
            ...chkControls.map((ctrl) => ({
              key: `ctrl:${ctrl}`,
              label: 'کنترل',
              value: ctrl,
              mono: true,
              onRemove: () => {
                setChkControls((prev) => prev.filter((x) => x !== ctrl))
                setChkPage(1)
              },
            })),
            ...(chkRange
              ? [
                  {
                    key: 'range',
                    label: 'بازه تاریخ',
                    value: `از ${faDigits(chkRange.from)} تا ${faDigits(chkRange.to)}`,
                    onRemove: () => {
                      setChkRange(null)
                      setChkPage(1)
                    },
                  },
                ]
              : []),
          ]}
          onClearAll={() => {
            setChkQuery('')
            setChkSyms([])
            setChkTables([])
            setChkControls([])
            setChkRange(null)
            setChkPage(1)
          }}
        >
          <MultiFilterDropdown
            label="نماد"
            options={chkSymOpts}
            selected={chkSyms}
            searchable
            onChange={(next) => {
              setChkSyms(next)
              setChkPage(1)
            }}
          />
          <MultiFilterDropdown
            label="جدول"
            options={chkTableOpts}
            selected={chkTables}
            onChange={(next) => {
              setChkTables(next)
              setChkPage(1)
            }}
          />
          <MultiFilterDropdown
            label="کنترل"
            options={chkCtrlOpts}
            selected={chkControls}
            onChange={(next) => {
              setChkControls(next)
              setChkPage(1)
            }}
          />
          <MonthRangeFilter
            label="بازه تاریخ"
            value={chkRange}
            availableMonths={chkAvailableMonths}
            onChange={(next) => {
              setChkRange(next)
              setChkPage(1)
            }}
          />
        </ReportFilterBar>

        <div className="ind-table ind-cov-rpttable ind-cov-rpttable--wide">
          <table>
            <thead>
              <tr>
                <th scope="col" style={{ width: '10%' }} aria-sort={chkSort?.key === 'shortName' ? (chkSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setChkSort((s) => nextSort(s, 'shortName')); setChkPage(1) }}>
                    نماد · ماه
                    <SortIcon dir={chkSort?.key === 'shortName' ? chkSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '13.5%' }}>
                  جدول
                </th>
                <th scope="col" style={{ width: '12.5%' }} aria-sort={chkSort?.key === 'control' ? (chkSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setChkSort((s) => nextSort(s, 'control')); setChkPage(1) }}>
                    کنترل
                    <SortIcon dir={chkSort?.key === 'control' ? chkSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '16%' }}>قلم</th>
                <th scope="col" style={{ width: '13%' }} className="ind-num">مقدار گزارش‌شده / مورد انتظار</th>
                <th scope="col" style={{ width: '9.5%' }} className="ind-num" aria-sort={chkSort?.key === 'diff' ? (chkSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setChkSort((s) => nextSort(s, 'diff')); setChkPage(1) }}>
                    اختلاف
                    <SortIcon dir={chkSort?.key === 'diff' ? chkSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '9%' }} aria-sort={chkSort?.key === 'statusLabel' ? (chkSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setChkSort((s) => nextSort(s, 'statusLabel')); setChkPage(1) }}>
                    وضعیت
                    <SortIcon dir={chkSort?.key === 'statusLabel' ? chkSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '6%' }}>منبع</th>
                <th scope="col" style={{ width: '10.5%' }} aria-label="جزئیات" />
              </tr>
            </thead>
            <tbody>
              {chkShown.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="ind-item">
                      <p className="ind-item__name ind-cov-item__name">
                        <span className="ind-strong">{r.shortName}</span>
                      </p>
                      <p className="ind-item__meta">
                        <span className="n">{faDigits(r.month)}</span>
                      </p>
                    </div>
                  </td>
                  <td>
                    <span className="ind-cov-chktbl">{r.tableLabel}</span>
                  </td>
                  <td>
                    <span className="ind-cov-code" dir="ltr">{r.control}</span>
                  </td>
                  <td>
                    <div className="ind-item">
                      <p className="ind-item__name ind-cov-item__name">
                        {r.item === '—' ? <span className="ind-muted">—</span> : r.item}
                      </p>
                    </div>
                  </td>
                  <td className="ind-num">
                    <div className="ind-item">
                      <p className="ind-item__name ind-cov-item__name">
                        <Num v={r.reported} />
                      </p>
                      <p className="ind-item__meta">
                        مقدار مورد انتظار <Num v={r.expected} />
                      </p>
                    </div>
                  </td>
                  <td className="ind-num">
                    {r.diff == null ? (
                      <span className="ind-muted">—</span>
                    ) : (
                      <span className={`n ind-strong ${r.diff < 0 ? 'is-down' : 'is-up'}`}>{signed(r.diff)}</span>
                    )}
                  </td>
                  <td>
                    <span className={`ind-src ${r.statusLabel === 'نسخه جاری' ? 'is-source' : 'is-service'}`}>
                      {r.statusLabel}
                    </span>
                  </td>
                  <td>
                    <a className="ind-link ind-cov-codal" href={r.codalUrl} target="_blank" rel="noreferrer">
                      کدال
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </td>
                  <td className="ind-cov-morecell">
                    <button
                      type="button"
                      className="ind-cov-morebtn"
                      aria-label="جزئیات"
                      title="جزئیات"
                      onClick={(e) => {
                        chkModalTriggerRef.current = e.currentTarget
                        setActiveCheckRow(r)
                      }}
                    >
                      <span>جزئیات</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {chkShown.length === 0 && (
          <div className="ind-empty ind-cov-empty ind-cov-empty--sm">
            <p className="ind-cov-empty__sub">کنترلی با فیلترهای انتخاب‌شده یافت نشد.</p>
            <button
              type="button"
              className="ind-btn ind-btn--sm"
              onClick={() => {
                setChkQuery('')
                setChkSyms([])
                setChkTables([])
                setChkControls([])
                setChkRange(null)
                setChkPage(1)
              }}
            >
              پاک کردن فیلترها
            </button>
          </div>
        )}

        <TablePager
          page={chkCurPage}
          pages={chkPages}
          size={chkSize}
          disabled={!chkRows.length}
          onPage={setChkPage}
          onSize={(s) => {
            setChkSize(s)
            setChkPage(1)
          }}
        />
        <p className="ind-tfoot">
          <span className="n">{fa(chkRows.length)}</span> ردیف
        </p>
      </Panel>

      {/* 3) پیوستگی میان گزارش‌ها */}
      <Panel
        className="ind-card"
        title="پیوستگی میان گزارش‌ها"
        subtitle="مانده اول دوره در مقایسه با رقم تجمعی ماه قبل در همین سال مالی"
        guide="برای تشخیص تعدیل یا مغایرت، مانده اول دوره با جمع پایان ماه قبل در همان سال مالی مقایسه می‌شود."
        actions={
          <div className="ind-tactions ind-cov-statactions">
            <div className="ind-cov-statline">
              <span>
                مقایسه‌شده: <b className="n">{fa(reports.stats.comparedContinuity)}</b>
              </span>
              <span className="ind-cov-statline__sep" aria-hidden="true" />
              <span>
                مطابق: <b className="n is-up">{fa(reports.stats.matchedContinuity)}</b>
              </span>
              <span className="ind-cov-statline__sep" aria-hidden="true" />
              <span>
                اختلاف: <b className="n is-down">{fa(reports.stats.diffContinuity)}</b>
              </span>
              <span className="ind-cov-statline__sep" aria-hidden="true" />
              <span>
                ردشده با معافیت: <b className="n">{fa(reports.stats.waivedContinuity)}</b>
              </span>
            </div>
            <button
              type="button"
              className="ind-btn ind-btn--sm ind-btn--soft"
              disabled={!contRows.length}
              onClick={() =>
                downloadCsv(
                  'codal-continuity-checks.csv',
                  ['نماد', 'جدول', 'ماه', 'بخش', 'قلم', 'شاخص', 'تجمعی ماه قبل', 'ابتدای دوره جاری', 'اختلاف', 'شماره پیگیری', 'گزارش جاری', 'گزارش ماه قبل'],
                  contRows.map((r) => [
                    r.shortName,
                    r.tableLabel,
                    r.month,
                    r.section,
                    r.item,
                    r.metric,
                    r.prevCum,
                    r.curOpening,
                    r.diff,
                    r.trackingNo,
                    r.curCodalUrl,
                    r.prevCodalUrl,
                  ]),
                )
              }
            >
              <Download size={14} aria-hidden="true" />
              دریافت CSV
            </button>
          </div>
        }
      >

        <ReportFilterBar
          ariaLabel="فیلترهای پیوستگی میان گزارش‌ها"
          searchValue={contQuery}
          searchPlaceholder="نام قلم، بخش یا شاخص"
          onSearchChange={(q) => {
            setContQuery(q)
            setContPage(1)
          }}
          activeFilterCount={contSyms.length + contTables.length + contItems.length + contMetrics.length}
          chips={[
            ...contSyms.map((sym) => ({
              key: `sym:${sym}`,
              label: 'نماد',
              value: sym,
              onRemove: () => {
                setContSyms((prev) => prev.filter((x) => x !== sym))
                setContPage(1)
              },
            })),
            ...contTables.map((tbl) => ({
              key: `tbl:${tbl}`,
              label: 'جدول',
              value: tbl,
              onRemove: () => {
                setContTables((prev) => prev.filter((x) => x !== tbl))
                setContPage(1)
              },
            })),
            ...contItems.map((item) => ({
              key: `item:${item}`,
              label: 'قلم',
              value: item,
              onRemove: () => {
                setContItems((prev) => prev.filter((x) => x !== item))
                setContPage(1)
              },
            })),
            ...contMetrics.map((metric) => ({
              key: `metric:${metric}`,
              label: 'شاخص',
              value: metric,
              onRemove: () => {
                setContMetrics((prev) => prev.filter((x) => x !== metric))
                setContPage(1)
              },
            })),
          ]}
          onClearAll={() => {
            setContQuery('')
            setContSyms([])
            setContTables([])
            setContItems([])
            setContMetrics([])
            setContPage(1)
          }}
        >
          <MultiFilterDropdown
            label="نماد"
            options={contSymOpts}
            selected={contSyms}
            searchable
            onChange={(next) => {
              setContSyms(next)
              setContPage(1)
            }}
          />
          <MultiFilterDropdown
            label="جدول"
            options={contTableOpts}
            selected={contTables}
            onChange={(next) => {
              setContTables(next)
              setContPage(1)
            }}
          />
          <MultiFilterDropdown
            label="قلم"
            options={contItemOpts}
            selected={contItems}
            searchable
            onChange={(next) => {
              setContItems(next)
              setContPage(1)
            }}
          />
          <MultiFilterDropdown
            label="شاخص"
            options={contMetricOpts}
            selected={contMetrics}
            onChange={(next) => {
              setContMetrics(next)
              setContPage(1)
            }}
          />
        </ReportFilterBar>

        <div className="ind-table ind-cov-rpttable ind-cov-rpttable--cont">
          <table>
            <thead>
              <tr>
                <th scope="col" style={{ width: '10%' }} aria-sort={contSort?.key === 'shortName' ? (contSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setContSort((s) => nextSort(s, 'shortName')); setContPage(1) }}>
                    نماد · ماه
                    <SortIcon dir={contSort?.key === 'shortName' ? contSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '14%' }}>
                  جدول
                </th>
                <th scope="col" style={{ width: '18%' }}>قلم · بخش</th>
                <th scope="col" style={{ width: '12%' }}>شاخص</th>
                <th scope="col" style={{ width: '11.5%' }} className="ind-num">تجمعی ماه قبل</th>
                <th scope="col" style={{ width: '11.5%' }} className="ind-num">ابتدای دوره جاری</th>
                <th scope="col" style={{ width: '9.5%' }} className="ind-num" aria-sort={contSort?.key === 'diff' ? (contSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" className="ind-sort" onClick={() => { setContSort((s) => nextSort(s, 'diff', 'desc')); setContPage(1) }}>
                    اختلاف
                    <SortIcon dir={contSort?.key === 'diff' ? contSort.dir : null} />
                  </button>
                </th>
                <th scope="col" style={{ width: '13.5%' }}>گزارش‌ها و پیگیری</th>
              </tr>
            </thead>
            <tbody>
              {contShown.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="ind-item">
                      <p className="ind-item__name ind-cov-item__name">
                        <span className="ind-strong">{r.shortName}</span>
                      </p>
                      <p className="ind-item__meta">
                        <span className="n">{faDigits(r.month)}</span>
                      </p>
                    </div>
                  </td>
                  <td>
                    <span className="ind-cov-chktbl">{r.tableLabel}</span>
                  </td>
                  <td>
                    <div className="ind-item">
                      <p className="ind-item__name ind-cov-item__name">{r.item}</p>
                      <p className="ind-item__meta">{r.section}</p>
                    </div>
                  </td>
                  <td>
                    <span className="ind-cov-metric">{r.metric}</span>
                  </td>
                  <td className="ind-num">
                    <Num v={r.prevCum} />
                  </td>
                  <td className="ind-num">
                    <Num v={r.curOpening} />
                  </td>
                  <td className="ind-num">
                    <span className={`n ind-strong ${r.diff < 0 ? 'is-down' : 'is-up'}`}>{signed(r.diff)}</span>
                  </td>
                  <td>
                    <div className="ind-item">
                      <p className="ind-item__name ind-cov-item__name">
                        <a className="ind-link ind-cov-codal" href={r.curCodalUrl} target="_blank" rel="noreferrer">
                          جاری
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                        <span className="ind-muted" aria-hidden="true">·</span>
                        <a className="ind-link ind-cov-codal" href={r.prevCodalUrl} target="_blank" rel="noreferrer">
                          ماه قبل
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      </p>
                      <p className="ind-item__meta">
                        شماره پیگیری <span className="n">{faDigits(r.trackingNo)}</span>
                      </p>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {contShown.length === 0 && (
          <div className="ind-empty ind-cov-empty ind-cov-empty--sm">
            <p className="ind-cov-empty__sub">موردی با فیلترهای انتخاب‌شده یافت نشد.</p>
            <button
              type="button"
              className="ind-btn ind-btn--sm"
              onClick={() => {
                setContQuery('')
                setContSyms([])
                setContTables([])
                setContItems([])
                setContMetrics([])
                setContPage(1)
              }}
            >
              پاک کردن فیلترها
            </button>
          </div>
        )}

        <TablePager
          page={contCurPage}
          pages={contPages}
          size={contSize}
          disabled={!contRows.length}
          onPage={setContPage}
          onSize={(s) => {
            setContSize(s)
            setContPage(1)
          }}
        />
        <div className="ind-cov-contfoot">
          <p className="ind-tfoot">
            <span className="n">{fa(contRows.length)}</span> ردیف · اختلاف ممکن است ناشی از تجدید ارائه باشد و به بررسی کارشناس نیاز دارد. با تغییر سال مالی، نبود ماه قبل، عدم تطابق قلم یا خالی بودن مقدار، سامانه صفر جایگزین نمی‌کند.
          </p>

          <div className="ind-cov-nonext">
            <button
              type="button"
              className="ind-cov-nonext__btn"
              aria-expanded={skipReasonOpen}
              onClick={() => setSkipReasonOpen((v) => !v)}
            >
              <span>
                چرا مقایسه انجام نشد؟ (<span className="n">{fa(reports.stats.waivedContinuity)}</span> مورد)
              </span>
              <ChevronDown size={14} className={skipReasonOpen ? 'is-open' : undefined} aria-hidden="true" />
            </button>

            {skipReasonOpen && (
              <ul className="ind-cov-reasons">
                <li>
                  <span>اولین ماه سال مالی است و مانده تجمعی ماه قبل ندارد.</span>
                  <span className="ind-cov-reasons__count">
                    (<b className="n">{fa(2140)}</b> مورد)
                  </span>
                </li>
                <li>
                  <span>گزارش ماه قبل موجود نیست یا عنوان قلم در اکسل کدال تغییر کرده است.</span>
                  <span className="ind-cov-reasons__count">
                    (<b className="n">{fa(1482)}</b> مورد)
                  </span>
                </li>
                <li>
                  <span>اقلام تعدیلی و ردیف‌های خالی بدون رقم تجمعی</span>
                  <span className="ind-cov-reasons__count">
                    (<b className="n">{fa(986)}</b> مورد)
                  </span>
                </li>
              </ul>
            )}
          </div>
        </div>
      </Panel>

      {/* 4) اصلاحیه‌های اعلام‌نشده */}
      <Panel
        className="ind-card"
        title="اصلاحیه‌های بارگذاری‌نشده"
        subtitle="نسخه جدیدتری برای این نماد و ماه اعلام شده اما بارگذاری نشده است."
        guide="ارجاع به اصلاحیه‌های جدید کدال که هنوز بارگذاری نشده‌اند"
        actions={
          <div className="ind-tactions">
            <button type="button" className="ind-btn ind-btn--sm ind-btn--soft" disabled>
              <Download size={14} aria-hidden="true" />
              دریافت CSV
            </button>
          </div>
        }
      >
        <ReportFilterBar
          ariaLabel="فیلتر اصلاحیه‌های بارگذاری‌نشده"
          searchValue={undecQuery}
          searchPlaceholder="نماد یا شماره پیگیری"
          disabled={!reports.undeclared.length}
          onSearchChange={setUndecQuery}
          activeFilterCount={undecSyms.length + undecStatuses.length}
          chips={[
            ...undecSyms.map((sym) => ({
              key: `sym:${sym}`,
              label: 'نماد',
              value: sym,
              onRemove: () => setUndecSyms((prev) => prev.filter((x) => x !== sym)),
            })),
            ...undecStatuses.map((st) => ({
              key: `st:${st}`,
              label: 'وضعیت',
              value: st,
              onRemove: () => setUndecStatuses((prev) => prev.filter((x) => x !== st)),
            })),
          ]}
          onClearAll={() => {
            setUndecQuery('')
            setUndecSyms([])
            setUndecStatuses([])
          }}
        >
          <MultiFilterDropdown
            label="نماد"
            options={undecSymOpts}
            selected={undecSyms}
            searchable
            disabled={!reports.undeclared.length}
            onChange={setUndecSyms}
          />
          <MultiFilterDropdown
            label="وضعیت"
            options={undecStatusOpts}
            selected={undecStatuses}
            disabled={!reports.undeclared.length}
            onChange={setUndecStatuses}
          />
        </ReportFilterBar>

        <div className="ind-table ind-cov-rpttable">
          <table>
            <thead>
              <tr>
                <th scope="col" style={{ width: '12%' }}>نماد</th>
                <th scope="col" style={{ width: '12%' }}>ماه</th>
                <th scope="col" style={{ width: '16%' }}>نسخه اعلام‌شده</th>
                <th scope="col" style={{ width: '14%' }}>وضعیت</th>
                <th scope="col" style={{ width: '17%' }} className="ind-num">پیگیری گزارش</th>
                <th scope="col" style={{ width: '18%' }} className="ind-num">پیگیری نسخه جدیدتر</th>
                <th scope="col" style={{ width: '11%' }}>منبع</th>
              </tr>
            </thead>
            <tbody />
          </table>
        </div>
        <div className="ind-empty ind-cov-empty">
          <EmptyRevisionIllustration />
          <p className="ind-cov-empty__title">در ارجاع‌ها نسخه جدیدتری برای بارگذاری پیدا نشد.</p>
          <p className="ind-cov-empty__sub">همه اصلاحیه‌های اعلام‌شده در گزارش‌های موجود ثبت شده‌اند.</p>
        </div>
        <p className="ind-tfoot">
          فقط ارجاع‌های گزارش‌های بارگذاری‌شده بررسی شده‌اند. کدال جداگانه جست‌وجو نشده است.
        </p>
      </Panel>

      {activeCheckRow &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="ind-cov-ymodal-layer" dir="rtl">
            <div className="ind-cov-ymodal-scrim" aria-hidden="true" onClick={closeCheckModal} />
            <div
              className="ind-cov-ymodal ind-cov-chkmodal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ind-cov-chkmodal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <header className="ind-cov-inspector__head">
                <div>
                  <h2 id="ind-cov-chkmodal-title" className="ind-cov-inspector__title">
                    جزئیات کنترل گزارش
                  </h2>
                  <p className="ind-cov-inspector__kicker">
                    <span>{activeCheckRow.shortName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeCheckRow.tableLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="n">{faDigits(activeCheckRow.month)}</span>
                  </p>
                </div>
                <button
                  type="button"
                  className="ind-dq-close"
                  aria-label="بستن جزئیات کنترل"
                  onClick={closeCheckModal}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </header>

              <div className="ind-cov-chkmodal__subject">
                <h3 className="ind-cov-chkmodal__ctrltitle">
                  {CONTROL_TITLES[activeCheckRow.control] ?? activeCheckRow.control}
                </h3>
                <p className="ind-cov-chkmodal__item">
                  قلم مورد بررسی: {activeCheckRow.item === '—' ? 'کل جدول' : activeCheckRow.item}
                </p>
              </div>

              <div className="ind-cov-chkmodal__summary">
                <div className="ind-cov-chkmodal__metrics">
                  <div className="ind-cov-chkmodal__metric">
                    <span className="ind-cov-chkmodal__lbl">گزارش‌شده</span>
                    <strong className="ind-cov-chkmodal__mval n">
                      {activeCheckRow.reported == null ? '—' : fa(activeCheckRow.reported)}
                    </strong>
                  </div>
                  <div className="ind-cov-chkmodal__metric">
                    <span className="ind-cov-chkmodal__lbl">مورد انتظار</span>
                    <strong className="ind-cov-chkmodal__mval n">
                      {activeCheckRow.expected == null ? '—' : fa(activeCheckRow.expected)}
                    </strong>
                  </div>
                  <div className="ind-cov-chkmodal__metric">
                    <span className="ind-cov-chkmodal__lbl">اختلاف</span>
                    <strong
                      className={`ind-cov-chkmodal__mval n ${
                        activeCheckRow.diff == null
                          ? ''
                          : activeCheckRow.diff < 0
                            ? 'is-warn'
                            : 'is-ok'
                      }`}
                    >
                      {activeCheckRow.diff == null ? '—' : signed(activeCheckRow.diff)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="ind-cov-chkmodal__cols">
                <section className="ind-cov-chkmodal__section" aria-label="اطلاعات گزارش">
                  <h4 className="ind-cov-chkmodal__sectitle">اطلاعات گزارش</h4>
                  <dl className="ind-cov-chkmodal__list">
                    <div className="ind-cov-chkmodal__row">
                      <dt>وضعیت نسخه</dt>
                      <dd className={activeCheckRow.statusLabel === 'نسخه جاری' ? 'is-current' : 'is-prev'}>
                        {activeCheckRow.statusLabel}
                      </dd>
                    </div>
                    <div className="ind-cov-chkmodal__row">
                      <dt>نوع نسخه</dt>
                      <dd>{activeCheckRow.version}</dd>
                    </div>
                    <div className="ind-cov-chkmodal__row">
                      <dt>شماره پیگیری</dt>
                      <dd className="ind-cov-chkmodal__track">
                        <span className="n">{faDigits(activeCheckRow.trackingNo)}</span>
                        <button
                          type="button"
                          className="ind-cov-chkmodal__copy"
                          aria-label={copiedTracking ? 'شماره پیگیری کپی شد' : 'کپی شماره پیگیری'}
                          title={copiedTracking ? 'کپی شد' : 'کپی شماره پیگیری'}
                          onClick={() => copyTrackingNo(activeCheckRow.trackingNo)}
                        >
                          {copiedTracking ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                        </button>
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="ind-cov-chkmodal__section" aria-label="مشخصات فنی کنترل">
                  <h4 className="ind-cov-chkmodal__sectitle">مشخصات فنی کنترل</h4>
                  <dl className="ind-cov-chkmodal__list">
                    <div className="ind-cov-chkmodal__row">
                      <dt>شماره ردیف</dt>
                      <dd className="n">{activeCheckRow.rowNum == null ? '—' : fa(activeCheckRow.rowNum)}</dd>
                    </div>
                    <div className="ind-cov-chkmodal__row">
                      <dt>نام ستون</dt>
                      <dd className="ind-cov-chkmodal__mono" dir="ltr">
                        {activeCheckRow.column}
                      </dd>
                    </div>
                    <div className="ind-cov-chkmodal__row">
                      <dt>کد کنترل</dt>
                      <dd className="ind-cov-chkmodal__mono" dir="ltr">
                        {activeCheckRow.control}
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>

              <footer className="ind-cov-chkmodal__foot">
                <a
                  className="ind-btn ind-btn--sm ind-btn--soft ind-cov-chkmodal__codal"
                  href={activeCheckRow.codalUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  مشاهده گزارش در کدال
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              </footer>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
