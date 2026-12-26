import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Filter, Search, SlidersHorizontal } from '../../components/ui/icons'
import { AnchoredPopoverPortal } from '../../components/ui/FloatingPortal'
import { CHOKEPOINTS, COUNTRY_FA, GOODS, MODE_LABEL, MONTHS, ROUTES } from '../../data/routes'
import type { Mode, Port } from '../../data/routes'
import { LAST_COMPLETE } from '../../lib/routes/metrics'
import { GOOD_SLUG } from '../../lib/routes/url'
import type { RoutesState } from '../../lib/routes/url'
import { fa, persianMonth } from './format'

type Opt = { value: string; label: string }
const norm = (s: string) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase()

/** One filter field: label, value and a chevron (matching Industry dashboard MenuField) */
function Field({
  label,
  opts,
  value,
  onChange,
  search = false,
  placeholder = 'همه',
  clearable = true,
}: {
  label: string
  opts: Opt[]
  value: string[]
  onChange: (v: string[]) => void
  search?: boolean
  placeholder?: string
  clearable?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const active = value.length > 0 && (clearable || value[0] !== 'all')
  const first = opts.find((o) => o.value === value[0])?.label
  const text = !value.length ? placeholder : first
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
  const showAllOpt = clearable && (!trimmed || norm(placeholder).includes(trimmed))
  const shown = opts.filter((o) => norm(o.label).includes(trimmed))
  const selectOpt = (v: string | null) => {
    if (v === null) {
      onChange([])
    } else {
      onChange(clearable && value[0] === v ? [] : [v])
    }
    setOpen(false)
    setQ('')
  }
  return (
    <div className={`rfield ${active ? 'is-active' : ''} ${open ? 'is-open' : ''}`} ref={root}>
      <button type="button" className="rfield__btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="rfield__label">{label}</span>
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
        className="routes-page routes-page--glass"
        interactive
      >
        <div className="rfield__pop" id={id}>
          {search && (
            <label className="rfield__search">
              <Search size={14} aria-hidden="true" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`جستجوی ${label}…`} aria-label={`جستجوی ${label}`} />
            </label>
          )}
          <ul role="listbox" aria-label={label}>
            {showAllOpt && (
              <li role="option" aria-selected={value.length === 0}>
                <button type="button" onClick={() => selectOpt(null)}>
                  <span className="rfield__opt-label">{placeholder}</span>
                  {value.length === 0 && <Check size={14} className="rfield__opt-check" aria-hidden="true" />}
                </button>
              </li>
            )}
            {shown.map((o) => {
              const selected = value.includes(o.value)
              return (
                <li key={o.value} role="option" aria-selected={selected}>
                  <button type="button" onClick={() => selectOpt(o.value)}>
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

const cpOpts: Opt[] = CHOKEPOINTS.map((c) => ({ value: c.id, label: c.name }))
const modeOpts: Opt[] = (Object.keys(MODE_LABEL) as Mode[]).map((m) => ({ value: m, label: MODE_LABEL[m] }))
const goodsOpts: Opt[] = GOODS.map((g) => ({ value: GOOD_SLUG[g], label: g }))
const countries = (pick: (r: (typeof ROUTES)[number]) => string): Opt[] =>
  [...new Set(ROUTES.map(pick))].map((c) => ({ value: c, label: COUNTRY_FA[c] ?? c })).sort((a, b) => a.label.localeCompare(b.label, 'fa'))
const ports = (pick: (r: (typeof ROUTES)[number]) => Port): Opt[] =>
  [...new Map(ROUTES.map((r) => [pick(r).id, pick(r)])).values()]
    .map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fa'))
const quartileOpts: Opt[] = [
  { value: '4', label: 'چارک ۴ (۲۵٪ بزرگ‌ترین)' },
  { value: '3', label: 'چارک ۳ (۲۵ تا ۵۰٪)' },
  { value: '2', label: 'چارک ۲ (۵۰ تا ۷۵٪)' },
  { value: '1', label: 'چارک ۱ (۲۵٪ کوچک‌ترین)' },
]

const LAST = MONTHS[MONTHS.length - 1]
const periodOpts: Opt[] = [
  { value: 'all', label: 'کل دوره داده‌های مسیر' },
  { value: '6m', label: '۶ ماه اخیر' },
  { value: '3m', label: '۳ ماه کامل اخیر' },
  ...MONTHS.map((m) => ({ value: `m:${m}`, label: persianMonth(m) })),
]

/**
 * The filter bar:
 * 5 primary filters in order (کالا، کشور مبدأ، کشور مقصد، گلوگاه کاندید، روش حمل‌ونقل)
 * + «فیلتر بیشتر» button revealing secondary filters aligned beneath the first dropdown.
 */
export function FilterCard({ s, set, compact }: { s: RoutesState; set: (patch: Partial<RoutesState>) => void; compact: boolean }) {
  const [sheet, setSheet] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)

  const periodValue = s.month
    ? `m:${s.month}`
    : s.from === MONTHS[0] && s.to === LAST
      ? 'all'
      : s.from === MONTHS[Math.max(0, MONTHS.length - 6)] && s.to === LAST
        ? '6m'
        : s.from === MONTHS[Math.max(0, LAST_COMPLETE - 2)] && s.to === MONTHS[LAST_COMPLETE]
          ? '3m'
          : 'all'

  const setPeriod = (val: string) => {
    if (val === 'all') set({ from: MONTHS[0], to: LAST, month: null })
    else if (val === '6m') set({ from: MONTHS[Math.max(0, MONTHS.length - 6)], to: LAST, month: null })
    else if (val === '3m') set({ from: MONTHS[Math.max(0, LAST_COMPLETE - 2)], to: MONTHS[LAST_COMPLETE], month: null })
    else if (val.startsWith('m:')) set({ from: MONTHS[0], to: LAST, month: val.slice(2) as RoutesState['month'] })
  }

  const periodActive = s.month !== null || s.from !== MONTHS[0] || s.to !== LAST
  const activeCount = s.goods.length + s.origin.length + s.dest.length + s.via.length + s.mode.length
  const extraCount = s.lp.length + s.up.length + (s.q ? 1 : 0) + (periodActive ? 1 : 0) + s.form.length
  const anyActive = activeCount + extraCount > 0

  const moreFields = (
    <div className="rfilters__row rfilters__row--more">
      <Field label="بندر بارگیری" opts={ports((r) => r.from)} value={s.lp} onChange={(lp) => set({ lp })} search />
      <Field label="بندر تخلیه" opts={ports((r) => r.to)} value={s.up} onChange={(up) => set({ up })} search />
      <Field
        label="چارک ارزش تجارت"
        opts={quartileOpts}
        value={s.q ? [String(s.q)] : []}
        onChange={(v) => set({ q: v[0] ? (Number(v[0]) as 1 | 2 | 3 | 4) : null })}
      />
      <Field
        label="بازه زمانی"
        opts={periodOpts}
        value={[periodValue]}
        onChange={(v) => setPeriod(v[0] ?? 'all')}
        clearable={false}
      />
    </div>
  )

  const clearBtn = (
    <button
      type="button"
      className={`rfilters__clear ${anyActive ? 'is-on' : ''}`}
      disabled={!anyActive}
      onClick={() => set({ goods: [], origin: [], dest: [], mode: [], from: MONTHS[0], to: LAST, month: null, lp: [], up: [], via: [], q: null, form: [] })}
    >
      پاک کردن همه
    </button>
  )

  const moreIconBtn = (
    <button
      type="button"
      className={`routes-more-icon ${moreOpen ? 'is-open' : ''} ${extraCount > 0 ? 'has-active' : ''}`}
      aria-expanded={moreOpen}
      aria-label="فیلتر پیشرفته"
      title="فیلتر پیشرفته"
      onClick={() => setMoreOpen((v) => !v)}
    >
      <SlidersHorizontal size={15} aria-hidden="true" />
      <span>فیلتر پیشرفته</span>
      {extraCount > 0 && <span className="routes-more-icon__count">{fa(extraCount)}</span>}
    </button>
  )

  const primaryFields = (
    <>
      <Field label="کالا" opts={goodsOpts} value={s.goods} onChange={(goods) => set({ goods })} search />
      <Field label="کشور مبدأ" opts={countries((r) => r.originCountry)} value={s.origin} onChange={(origin) => set({ origin })} search />
      <Field label="کشور مقصد" opts={countries((r) => r.destCountry)} value={s.dest} onChange={(dest) => set({ dest })} search />
      <Field label="گلوگاه کاندید" opts={cpOpts} value={s.via} onChange={(via) => set({ via })} search />
      <Field label="روش حمل‌ونقل" opts={modeOpts} value={s.mode} onChange={(mode) => set({ mode: mode as Mode[] })} />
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

  // Under 768 px: one «فیلترها (n)» button and a sheet
  if (compact)
    return (
      <>
        <button type="button" className="rfilters__open" onClick={() => setSheet(true)}>
          <Filter size={15} aria-hidden="true" />
          فیلترها{anyActive ? ` (${fa(activeCount + extraCount)})` : ''}
        </button>
        {sheet && (
          <div className="rsheet" role="dialog" aria-modal="true" aria-label="فیلترها">
            <div className="rsheet__scrim" onClick={() => setSheet(false)} aria-hidden="true" />
            <div className="rsheet__body">
              {head}
              <div className="rfilters__row rfilters__row--with-more">
                {primaryFields}
                {moreIconBtn}
              </div>
              {moreOpen && moreFields}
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
    <section className="rfilters rfilters--inline" aria-label="فیلترها">
      <div className="rfilters__inline-grid">
        <h2 className="rfilters__inline-title">
          <Filter size={15} aria-hidden="true" />
          فیلترها
        </h2>
        <div className="rfilters__inline-stack">
          <div className="rfilters__inline-fields">
            {primaryFields}
            {moreIconBtn}
          </div>
          {moreOpen && moreFields}
        </div>
        <div className="rfilters__inline-clear">{clearBtn}</div>
      </div>
    </section>
  )
}
