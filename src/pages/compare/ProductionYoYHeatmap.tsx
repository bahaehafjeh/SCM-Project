import { useMemo, useRef, useState } from 'react'
import { Panel } from '../../components/overview/Panel'
import { fa, signedPct } from '../../lib/industry/format'
import { faDigits } from '../../lib/industry/months'
import type {
  CompareCountry,
  CompareMetricMeta,
  CompareProduct,
  CompareSeriesRow,
} from '../../data/productionCompare'

const HEAT_STOPS = [
  { id: 'gt15', label: 'بیش از ۱۵٪', color: '#2f855a' },
  { id: 'p5_15', label: '۵ تا ۱۵٪', color: '#68b88e' },
  { id: 'p1_5', label: '۱ تا ۵٪', color: '#a7dec0' },
  { id: 'p0_1', label: '۰ تا ۱٪', color: '#dff3e8' },
  { id: 'flat', label: '۰٪ (بدون تغییر)', color: '#f1f5f9' },
  { id: 'n0_1', label: '−۱ تا ۰٪', color: '#fbe8e8' },
  { id: 'n1_5', label: '−۵ تا −۱٪', color: '#f3b4b4' },
  { id: 'n5_15', label: '−۱۵ تا −۵٪', color: '#e07676' },
  { id: 'lt_n15', label: 'کمتر از −۱۵٪', color: '#be4242' },
] as const

function yoyColor(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct)) return 'transparent'
  if (pct > 15) return HEAT_STOPS[0].color
  if (pct >= 5) return HEAT_STOPS[1].color
  if (pct >= 1) return HEAT_STOPS[2].color
  if (pct >= 0.05) return HEAT_STOPS[3].color
  if (pct > -0.05) return HEAT_STOPS[4].color
  if (pct > -1) return HEAT_STOPS[5].color
  if (pct > -5) return HEAT_STOPS[6].color
  if (pct >= -15) return HEAT_STOPS[7].color
  return HEAT_STOPS[8].color
}

interface HoverCell {
  prod: CompareProduct
  year: number
  yoy: number | null
  curVal: number | null
  prevVal: number | null
  x: number
  y: number
}

export function ProductionYoYHeatmap({
  rows,
  yoyRows,
  prevByYear,
  products,
  selectedIds,
  country,
  metricMeta,
}: {
  rows: CompareSeriesRow[]
  yoyRows: CompareSeriesRow[]
  prevByYear: Map<number, Record<string, number | null>>
  products: CompareProduct[]
  selectedIds: string[]
  country: CompareCountry
  metricMeta: CompareMetricMeta
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<HoverCell | null>(null)

  const shown = useMemo(
    () => products.filter((p) => selectedIds.includes(p.id)),
    [products, selectedIds],
  )

  const tickStep = rows.length > 40 ? 5 : rows.length > 22 ? 3 : rows.length > 10 ? 2 : 1
  const showTick = (year: number, idx: number) => {
    if (tickStep === 1) return true
    if (tickStep === 5) return year % 5 === 0
    return idx % tickStep === 0
  }

  if (shown.length === 0) return null

  const rawByYear = new Map(rows.map((r) => [r.year, r]))

  const handleCellEnter = (
    el: HTMLButtonElement,
    prod: CompareProduct,
    year: number,
    yoy: number | null,
  ) => {
    const wrap = wrapRef.current
    if (!wrap) return
    const wr = wrap.getBoundingClientRect()
    const cr = el.getBoundingClientRect()
    const curRaw = rawByYear.get(year)?.[prod.id]
    const prevRaw = prevByYear.get(year)?.[prod.id]
    setHover({
      prod,
      year,
      yoy,
      curVal: typeof curRaw === 'number' ? curRaw : null,
      prevVal: typeof prevRaw === 'number' ? prevRaw : null,
      x: cr.left - wr.left + cr.width / 2,
      y: cr.top - wr.top,
    })
  }

  return (
    <Panel
      title={`رشد سالانه ${metricMeta.label} نسبت به سال قبل`}
      subtitle={`${country.nameFa} · هر ردیف یک محصول و هر ستون یک سال`}
      guide="درصد تغییر سالانه هر محصول نسبت به سال قبل؛ طیف سبز نشانگر رشد و طیف قرمز نشانگر کاهش است."
      className="ind-card cmp-heat-card"
    >
      <div
        className="cmp-heat-wrap"
        ref={wrapRef}
        onMouseLeave={() => setHover(null)}
      >
        <div className="cmp-heat-scroll" dir="ltr">
          <div className="cmp-heat-table" dir="ltr">
            {shown.map((prod) => {
              const isRowHovered = hover?.prod.id === prod.id
              return (
                <div
                  key={prod.id}
                  className={`cmp-heat-row ${isRowHovered ? 'is-hot' : ''}`}
                >
                  <div className="cmp-heat-label" dir="rtl" title={prod.nameFa}>
                    {prod.nameFa}
                  </div>
                  <div
                    className="cmp-heat-cells"
                    dir="ltr"
                    style={{
                      gridTemplateColumns: `repeat(${yoyRows.length}, minmax(7px, 1fr))`,
                    }}
                  >
                    {yoyRows.map((yr) => {
                      const rawYoy = yr[prod.id]
                      const yoy = typeof rawYoy === 'number' ? rawYoy : null
                      const isCellHovered = isRowHovered && hover?.year === yr.year
                      const bg = yoyColor(yoy)
                      return (
                        <button
                          key={`${prod.id}-${yr.year}`}
                          type="button"
                          className={`cmp-heat-cell ${yoy == null ? 'is-empty' : ''} ${isCellHovered ? 'is-active' : ''}`}
                          style={yoy != null ? { backgroundColor: bg } : undefined}
                          aria-label={`${prod.nameFa} در سال ${faDigits(String(yr.year))}: ${yoy != null ? signedPct(yoy, 1) : 'نامشخص'}`}
                          onMouseEnter={(e) => handleCellEnter(e.currentTarget, prod, yr.year, yoy)}
                          onFocus={(e) => handleCellEnter(e.currentTarget, prod, yr.year, yoy)}
                          onBlur={() => setHover(null)}
                        />
                      )
                    })}
                  </div>
                </div>
              )
            })}

            <div className="cmp-heat-axis-row">
              <div className="cmp-heat-label cmp-heat-label--spacer" aria-hidden="true" />
              <div
                className="cmp-heat-axis"
                dir="ltr"
                style={{
                  gridTemplateColumns: `repeat(${yoyRows.length}, minmax(7px, 1fr))`,
                }}
              >
                {yoyRows.map((yr, idx) => (
                  <span key={yr.year} className="cmp-heat-tick">
                    {showTick(yr.year, idx) ? faDigits(String(yr.year)) : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="cmp-heat-legend" role="list" aria-label="راهنمای رنگ رشد سالانه">
          {HEAT_STOPS.map((stop) => (
            <div key={stop.id} className="cmp-heat-legend__item" role="listitem">
              <span className="cmp-heat-legend__swatch" style={{ backgroundColor: stop.color }} aria-hidden="true" />
              <span className="cmp-heat-legend__lbl">{stop.label}</span>
            </div>
          ))}
        </div>

        {hover && (
          <div
            className="chart-tip cmp-heat-tip"
            dir="rtl"
            role="tooltip"
            style={{
              left: Math.max(145, Math.min(hover.x, (wrapRef.current?.clientWidth ?? 600) - 145)),
              top: Math.max(12, hover.y - 10),
            }}
          >
            <p className="chart-tip__label">
              {hover.prod.nameFa} · {faDigits(String(hover.year))}
            </p>
            <ul className="chart-tip__list">
              <li>
                <span className="chart-tip__name">تغییر سالانه</span>
                <span
                  className="chart-tip__value"
                  dir="ltr"
                  style={{
                    color:
                      hover.yoy == null
                        ? 'var(--color-muted-foreground)'
                        : hover.yoy >= 0
                          ? 'var(--ext-status-success-fg)'
                          : 'var(--ext-status-danger-fg)',
                  }}
                >
                  {hover.yoy != null ? signedPct(hover.yoy, 1) : 'نامشخص'}
                </span>
              </li>
              <li>
                <span className="chart-tip__name">مقدار {faDigits(String(hover.year))}</span>
                <span className="chart-tip__value">
                  {hover.curVal != null
                    ? `${fa(hover.curVal, metricMeta.decimals)} ${metricMeta.unitLabel}`
                    : '—'}
                </span>
              </li>
              <li>
                <span className="chart-tip__name">مقدار {faDigits(String(hover.year - 1))}</span>
                <span className="chart-tip__value">
                  {hover.prevVal != null
                    ? `${fa(hover.prevVal, metricMeta.decimals)} ${metricMeta.unitLabel}`
                    : '—'}
                </span>
              </li>
            </ul>
          </div>
        )}
      </div>

      <p className="cmp-heat-foot">
        سبز = رشد، قرمز = کاهش. رنگ‌ها در بازه ±۱۵٪ اشباع می‌شوند؛ مقدار دقیق در راهنمای شناور است. خانه خالی: مقدار سال جاری نامشخص یا سال قبل نامشخص یا صفر است.
      </p>
    </Panel>
  )
}
