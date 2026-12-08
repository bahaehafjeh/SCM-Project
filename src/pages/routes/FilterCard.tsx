import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Filter, Search, SlidersHorizontal, X } from 'lucide-react'
import { CHOKEPOINTS, COUNTRY_FA, GOODS, MODE_LABEL, MONTHS, ROUTES } from '../../data/routes'
import type { Mode, Port } from '../../data/routes'
import { GOOD_SLUG } from '../../lib/routes/url'
import type { RoutesState } from '../../lib/routes/url'
import { fa } from './format'

type Opt = { value: string; label: string }
const norm = (s: string) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase()

/** One filter field: label, value and a chevron; active: blue, and the chevron clears it (§8) */
function Field({ label, opts, value, onChange, single = false, search = false }: { label: string; opts: Opt[]; value: string[]; onChange: (v: string[]) => void; single?: boolean; search?: boolean }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  const active = value.length > 0
  const first = opts.find((o) => o.value === value[0])?.label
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
  const shown = opts.filter((o) => norm(o.label).includes(norm(q.trim())))
  const toggle = (v: string) => (single ? (onChange(value[0] === v ? [] : [v]), setOpen(false)) : onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]))
  return (
    <div className={`rfield ${active ? 'is-active' : ''}`} ref={root}>
      <button type="button" className="rfield__btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="rfield__label">{label}</span>
        <span className="rfield__value">{text}</span>
      </button>
      {active ? (
        <button type="button" className="rfield__clear" aria-label={`برداشتن فیلتر ${label}`} onClick={() => onChange([])}>
          <X size={14} aria-hidden="true" />
        </button>
      ) : (
        <ChevronDown size={14} className="rfield__chev" aria-hidden="true" />
      )}
      {open && (
        <div className="rfield__pop" id={id}>
          {search && (
            <label className="rfield__search">
              <Search size={14} aria-hidden="true" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`جستجوی ${label}…`} aria-label={`جستجوی ${label}`} />
            </label>
          )}
          <ul role="listbox" aria-multiselectable={!single} aria-label={label}>
            {shown.map((o) => (
              <li key={o.value} role="option" aria-selected={value.includes(o.value)}>
                <button type="button" onClick={() => toggle(o.value)}>
                  <span className={`rfield__box ${single ? 'is-radio' : ''}`} aria-hidden="true">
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

/** Last month constant for clear reset */
const LAST = MONTHS[MONTHS.length - 1]

/**
 * The filter card (§8): 4 primary dropdowns + «فیلترهای بیشتر» toggle revealing the remaining 4 filters.
 */
export function FilterCard({ s, set, compact }: { s: RoutesState; set: (patch: Partial<RoutesState>) => void; compact: boolean }) {
  const [sheet, setSheet] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const activeCount = s.via.length + s.mode.length + s.goods.length + s.origin.length
  const extraCount = s.lp.length + s.up.length + s.dest.length + (s.q ? 1 : 0)
  const anyActive = activeCount + extraCount + s.form.length > 0

  const moreFields = (
    <div className="rfilters__row rfilters__row--more">
      <Field label="بندر بارگیری" opts={ports((r) => r.from)} value={s.lp} onChange={(lp) => set({ lp })} search />
      <Field label="بندر تخلیه" opts={ports((r) => r.to)} value={s.up} onChange={(up) => set({ up })} search />
      <Field label="کشور مقصد" opts={countries((r) => r.destCountry)} value={s.dest} onChange={(dest) => set({ dest })} search />
      <Field
        label="چارک ارزش تجارت"
        opts={quartileOpts}
        value={s.q ? [String(s.q)] : []}
        onChange={(v) => set({ q: v[0] ? (Number(v[0]) as 1 | 2 | 3 | 4) : null })}
        single
      />
    </div>
  )

  const fields = (
    <>
      <div className="rfilters__row rfilters__row--with-more">
        <Field label="گلوگاه کاندید" opts={cpOpts} value={s.via} onChange={(via) => set({ via })} search />
        <Field label="روش حمل‌ونقل" opts={modeOpts} value={s.mode} onChange={(mode) => set({ mode: mode as Mode[] })} />
        <Field label="کالا" opts={goodsOpts} value={s.goods} onChange={(goods) => set({ goods })} search />
        <Field label="کشور مبدأ" opts={countries((r) => r.originCountry)} value={s.origin} onChange={(origin) => set({ origin })} search />
        <button
          type="button"
          className={`routes-more-btn ${moreOpen ? 'is-open' : ''} ${extraCount > 0 ? 'has-active' : ''}`}
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          <span>فیلترهای بیشتر</span>
          {extraCount > 0 && <span className="routes-more-btn__badge">{fa(extraCount)}</span>}
          <ChevronDown size={14} className="routes-more-btn__chev" aria-hidden="true" />
        </button>
      </div>
      {moreOpen && moreFields}
    </>
  )

  const head = (
    <div className="rfilters__head">
      <h2>
        <Filter size={15} aria-hidden="true" />
        فیلترها
      </h2>
      <button
        type="button"
        className={`rfilters__clear ${anyActive ? 'is-on' : ''}`}
        disabled={!anyActive}
        onClick={() => set({ goods: [], origin: [], dest: [], mode: [], from: MONTHS[0], to: LAST, lp: [], up: [], via: [], q: null, form: [] })}
      >
        پاک کردن فیلترها
      </button>
    </div>
  )

  // Under 768 px: one «فیلترها (n)» button and a sheet
  if (compact)
    return (
      <>
        <button type="button" className="rfilters__open" onClick={() => setSheet(true)}>
          <Filter size={15} aria-hidden="true" />
          فیلترها{anyActive ? ` (${fa(activeCount + extraCount + s.form.length)})` : ''}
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

