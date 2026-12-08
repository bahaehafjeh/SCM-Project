import { useId, useState } from 'react'
import type { CSSProperties } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { CountrySummary, TradeFlow } from '../../data/tradeFlows'
import { fa } from '../routes/format'
import { formatShare, formatUsd } from './trendsFormat'
import { MonthlyTrendCard, usePlotWidth } from './TrendsCharts'
import type { MonthlyPoint } from './TrendsCharts'
import { PerformanceMap } from './PerformanceMap'

const PARTNER_PALETTE = [
  '#1d3173',
  '#375dd9',
  '#5c82ff',
  '#84a4ff',
  '#38bdf8',
  '#0ea5e9',
  '#6366f1',
  '#8b5cf6',
  '#14b8a6',
  '#64748b',
  '#94a3b8',
  '#cbd5e1',
]

function PartnerScatterCard({
  country,
  partners,
  hoverPartner,
  onHoverPartner,
  onSelectCountry,
}: {
  country: CountrySummary
  partners: CountrySummary['partners']
  hoverPartner: string | null
  onHoverPartner: (iso3: string | null) => void
  onSelectCountry: (iso3: string) => void
}) {
  const [wrapRef, w] = usePlotWidth(500)
  const maxPartnerShare = Math.max(20, ...partners.map((p) => p.sharePct)) * 1.15
  const minGrowth = Math.min(-10, ...partners.map((p) => p.marketGrowthPct)) - 3
  const maxGrowth = Math.max(15, ...partners.map((p) => p.marketGrowthPct)) + 4

  const h = 166
  const padL = 58
  const padR = 16
  const padT = 14
  const padB = 36

  const sx = (share: number) => padL + (share / maxPartnerShare) * (w - padL - padR)
  const sy = (g: number) => h - padB - ((g - minGrowth) / (maxGrowth - minGrowth || 1)) * (h - padT - padB)

  const gStep = Math.max(5, Math.ceil((maxGrowth - minGrowth) / 3 / 5) * 5)
  const yTicks = [Math.ceil(minGrowth / gStep) * gStep, 0, gStep, gStep * 2].filter(
    (v, i, arr) => v >= minGrowth - 1 && v <= maxGrowth + 1 && arr.indexOf(v) === i,
  )

  const xStep = maxPartnerShare > 40 ? 15 : maxPartnerShare > 25 ? 10 : 5
  const xTicks: number[] = []
  for (let v = 0; v <= maxPartnerShare; v += xStep) xTicks.push(v)

  const hoveredIdx = hoverPartner ? partners.findIndex((p) => p.iso3 === hoverPartner) : -1
  const hoveredPartner = hoveredIdx >= 0 ? partners[hoveredIdx] : null
  const bilateralUsd = hoveredPartner ? formatUsd((country.totalValueUsd * hoveredPartner.sharePct) / 100) : null
  const yAxisMid = padT + (h - padT - padB) / 2
  const xAxisMid = (padL + w - padR) / 2

  return (
    <section className="trends-chart-card" aria-label="شرکا: سهم در برابر رشد بازار">
      <header className="trends-chart-card__head">
        <div>
          <h3 className="trends-chart-card__title">شرکا: سهم در برابر رشد بازار</h3>
          <p className="trends-chart-card__sub">مقایسه جایگاه فعلی و نرخ رشد بازار شرکای {country.nameFa}</p>
        </div>
        <div className="trends-growth-legend">
          <span>
            <i className="trends-dot trends-dot--grow" aria-hidden="true" />
            بازار رو به رشد
          </span>
          <span>
            <i className="trends-dot trends-dot--decline" aria-hidden="true" />
            بازار رو به کاهش
          </span>
        </div>
      </header>

      <div
        ref={wrapRef}
        className="trends-chart-wrap"
        onMouseLeave={() => {
          onHoverPartner(null)
        }}
      >
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} className="trends-svg">
          {yTicks.map((g) => {
            const y = sy(g)
            return (
              <g key={g}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke={g === 0 ? 'var(--raw-slate-300)' : 'var(--color-border)'}
                  strokeDasharray={g === 0 ? '4 4' : '2 4'}
                  strokeWidth="1"
                />
                <text x={padL - 8} y={y + 4} className="trends-axis-text" textAnchor="end" direction="ltr">
                  {g === 0 ? '-' : `${g.toLocaleString('fa-IR')}٪`}
                </text>
              </g>
            )
          })}

          {xTicks.map((shVal) => {
            const x = sx(shVal)
            return (
              <g key={shVal}>
                <line x1={x} y1={padT} x2={x} y2={h - padB} stroke="var(--color-border)" strokeDasharray="2 4" strokeWidth="1" />
                <text x={x} y={h - 20} className="trends-axis-text" textAnchor="middle">
                  {shVal.toLocaleString('fa-IR')}٪
                </text>
              </g>
            )
          })}

          <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--color-border)" strokeWidth="1" />
          <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="var(--color-border)" strokeWidth="1" />

          <text
            x={14}
            y={yAxisMid}
            transform={`rotate(-90 14 ${yAxisMid})`}
            className="trends-axis-title"
            textAnchor="middle"
          >
            رشد بازار (٪)
          </text>
          <text x={xAxisMid} y={h - 3} className="trends-axis-title" textAnchor="middle">
            سهم (٪)
          </text>

          {partners.map((p, idx) => {
            const cx = sx(p.sharePct)
            const cy = sy(p.marketGrowthPct)
            const isHovered = hoverPartner === p.iso3
            const isGrowing = p.marketGrowthPct >= 0
            const r = (4.8 + Math.sqrt(p.sharePct) * 1.15) * (isHovered ? 1.24 : 1)
            const strokeColor = isGrowing ? 'var(--raw-emerald-600)' : 'var(--raw-red-600)'
            const fillColor = isGrowing
              ? isHovered
                ? 'color-mix(in srgb, var(--raw-emerald-500) 42%, transparent)'
                : 'color-mix(in srgb, var(--raw-emerald-500) 24%, transparent)'
              : isHovered
                ? 'color-mix(in srgb, var(--raw-red-500) 40%, transparent)'
                : 'color-mix(in srgb, var(--raw-red-500) 22%, transparent)'
            const haloColor = isGrowing ? 'var(--raw-emerald-500)' : 'var(--raw-red-500)'
            return (
              <g
                key={p.iso3}
                className="trends-scatter-pt"
                onMouseEnter={() => onHoverPartner(p.iso3)}
                onClick={() => onSelectCountry(p.iso3)}
              >
                {isHovered && (
                  <circle cx={cx} cy={cy} r={r + 4} fill={haloColor} opacity={0.18} />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={isHovered ? 2.2 : 1.4}
                  opacity={hoverPartner === null || isHovered ? 1 : 0.35}
                />
                {idx < 3 && (
                  <text x={cx} y={Math.max(padT + 9, cy - r - 4)} className="trends-scatter-label" textAnchor="middle">
                    {p.nameFa}
                  </text>
                )}
              </g>
            )
          })}
        </svg>

        {hoveredPartner && bilateralUsd && (() => {
          const cx = sx(hoveredPartner.sharePct)
          const cy = sy(hoveredPartner.marketGrowthPct)
          const r = (4.8 + Math.sqrt(hoveredPartner.sharePct) * 1.15) * 1.24
          const placeOnLeft = cx > w * 0.55
          const isGrowing = hoveredPartner.marketGrowthPct >= 0
          const tipH = 136
          const tipLeft = placeOnLeft ? cx - r - 12 : cx + r + 12
          return (
            <div
              className="trends-chart-tip chart-tip"
              dir="rtl"
              style={{
                left: `${tipLeft}px`,
                top: `${Math.max(-12, Math.min(h - tipH, cy - tipH / 2))}px`,
                transform: placeOnLeft ? 'translateX(-100%)' : 'none',
              }}
              role="tooltip"
            >
              <p className="chart-tip__label">{hoveredPartner.nameFa}</p>
              <ul className="chart-tip__list">
                <li>
                  <span className="chart-tip__name">سهم شریک</span>
                  <span className="chart-tip__value">{formatShare(hoveredPartner.sharePct)}</span>
                </li>
                <li>
                  <span className="chart-tip__name">ارزش تجارت دوجانبه</span>
                  <span className="chart-tip__value">
                    {bilateralUsd.value} {bilateralUsd.unit}
                  </span>
                </li>
                <li>
                  <span className="chart-tip__name">رشد بازار شریک</span>
                  <span
                    className="chart-tip__value"
                    dir="ltr"
                    style={{ color: isGrowing ? 'var(--ext-status-success-fg)' : 'var(--ext-status-danger-fg)' }}
                  >
                    {hoveredPartner.marketGrowthPct > 0 ? '+' : ''}
                    {hoveredPartner.marketGrowthPct.toLocaleString('fa-IR')}٪
                  </span>
                </li>
              </ul>
            </div>
          )
        })()}
      </div>
    </section>
  )
}

export function TradePerformanceView({
  view,
  onView,
  country,
  byIso,
  flow,
  commodityLabel,
  monthlySeries,
  highlightMonthIndex = null,
  growthCompareLabel = 'نسبت به سه‌ماهه قبل',
  showAllPartners,
  onSelectCountry,
}: {
  view: '2d' | '3d'
  onView: (v: '2d' | '3d') => void
  country: CountrySummary
  byIso: Record<string, CountrySummary>
  flow: TradeFlow
  commodityLabel: string
  monthlySeries: MonthlyPoint[]
  highlightMonthIndex?: number | null
  growthCompareLabel?: string
  showAllPartners: boolean
  onSelectCountry: (iso3: string) => void
}) {
  const [donutHover, setDonutHover] = useState<string | null>(null)
  const [scatterHover, setScatterHover] = useState<string | null>(null)
  const [mapHover, setMapHover] = useState<string | null>(null)
  const donutMaskId = useId()
  const flowLabel = flow === 'import' ? 'واردات' : 'صادرات'
  const usd = formatUsd(country.totalValueUsd)
  const yoy = country.yoyGrowthPct

  const visiblePartners = showAllPartners ? country.partners : country.partners.slice(0, 8)
  const shownShareSum = visiblePartners.reduce((s, p) => s + p.sharePct, 0)
  const othersShare = Math.max(0, 100 - shownShareSum)
  const hasOthers = !showAllPartners && othersShare > 0.1

  const donutRadius = 44
  const circ = 2 * Math.PI * donutRadius
  let accOffset = 0

  const hoveredIdx = donutHover ? visiblePartners.findIndex((p) => p.iso3 === donutHover) : -1
  const hoveredPartner = hoveredIdx >= 0 ? visiblePartners[hoveredIdx] : null
  const isHoverOthers = donutHover === '__others__'
  const mapHoverPartner = scatterHover ?? mapHover ?? (donutHover === '__others__' ? null : donutHover)
  const summaryColor = hoveredPartner
    ? PARTNER_PALETTE[hoveredIdx % PARTNER_PALETTE.length]
    : isHoverOthers
      ? '#94a3b8'
      : PARTNER_PALETTE[0]
  const summaryLabel = hoveredPartner ? `رتبه ${fa(hoveredIdx + 1)}` : isHoverOthers ? 'سایر شرکا' : 'بزرگ‌ترین شریک'
  const summaryName = hoveredPartner ? hoveredPartner.nameFa : isHoverOthers ? 'سایر کشورها' : (visiblePartners[0]?.nameFa ?? '—')
  const summaryShare = hoveredPartner
    ? hoveredPartner.sharePct
    : isHoverOthers
      ? othersShare
      : (visiblePartners[0]?.sharePct ?? 0)

  const sideCard = (
    <aside className="trends-sidecard trends-perf-sidecard" aria-label={`عملکرد تجارت ${country.nameFa}`}>
      <div className="trends-sidecard__head">
        <div>
          <span className="trends-rank-tag">
            رتبه {fa(country.rank)} در {flowLabel}
          </span>
          <h3 className="trends-country-title">{country.nameFa}</h3>
        </div>
        {yoy !== null && (
          <div className="trends-yoy-wrap">
            <span
              className={`trends-yoy-pill ${yoy >= 0 ? 'is-up' : 'is-down'}`}
              title={`تغییر ${growthCompareLabel}`}
              aria-label={`تغییر ${growthCompareLabel} ${yoy >= 0 ? 'افزایش' : 'کاهش'} ${Math.abs(yoy).toLocaleString('fa-IR')} درصد`}
            >
              {yoy >= 0 ? <ArrowUp size={12} strokeWidth={2.3} aria-hidden="true" /> : <ArrowDown size={12} strokeWidth={2.3} aria-hidden="true" />}
              <span dir="ltr">{Math.abs(yoy).toLocaleString('fa-IR')}٪</span>
            </span>
            <span className="trends-yoy-note">{growthCompareLabel}</span>
          </div>
        )}
      </div>

      <div className="trends-kpi-pair">
        <div className="trends-kpi-tile">
          <span className="trends-kpi-tile__label">ارزش تجارت</span>
          <strong className="trends-kpi-tile__val">{usd.value}</strong>
          <span className="trends-kpi-tile__unit">{usd.unit}</span>
        </div>
        <div className="trends-kpi-tile">
          <span className="trends-kpi-tile__label">سهم جهانی</span>
          <strong className="trends-kpi-tile__val">{formatShare(country.sharePct)}</strong>
          <span className="trends-kpi-tile__unit">از کل {flowLabel}</span>
        </div>
      </div>

      <div className="trends-perf-partners">
        <div className="trends-perf-partners__head">
          <span className="trends-perf-partners__title">سهم شرکا</span>
          <span className="trends-perf-partners__meta">
            {showAllPartners ? `${fa(visiblePartners.length)} شریک` : `${fa(visiblePartners.length)} شریک برتر`}
          </span>
        </div>

        <div className="trends-perf-donut-row">
          <svg
            key={`${country.iso3}-${flow}-${showAllPartners ? 'all' : 'top8'}`}
            viewBox="0 0 118 118"
            width="118"
            height="118"
            className="trends-donut-svg"
            aria-hidden="true"
          >
            <defs>
              <mask id={donutMaskId}>
                <circle
                  cx="59"
                  cy="59"
                  r={donutRadius}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="30"
                  strokeDasharray={circ}
                  transform="rotate(-90 59 59)"
                  className="trends-donut-reveal"
                  style={{ '--donut-circ': `${circ}` } as CSSProperties}
                />
              </mask>
            </defs>
            <g mask={`url(#${donutMaskId})`}>
              {visiblePartners.map((p, idx) => {
                const len = (p.sharePct / 100) * circ
                const dashArray = `${Math.max(0, len - 1.5)} ${circ}`
                const dashOffset = -accOffset
                accOffset += len
                const isHov = donutHover === p.iso3
                return (
                  <circle
                    key={p.iso3}
                    cx="59"
                    cy="59"
                    r={donutRadius}
                    fill="none"
                    stroke={PARTNER_PALETTE[idx % PARTNER_PALETTE.length]}
                    strokeWidth={isHov ? 16 : 13}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 59 59)"
                    onMouseEnter={() => setDonutHover(p.iso3)}
                    onMouseLeave={() => setDonutHover(null)}
                    onClick={() => onSelectCountry(p.iso3)}
                  />
                )
              })}
              {hasOthers && (
                <circle
                  cx="59"
                  cy="59"
                  r={donutRadius}
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth={isHoverOthers ? 15 : 12}
                  strokeDasharray={`${Math.max(0, (othersShare / 100) * circ - 1.5)} ${circ}`}
                  strokeDashoffset={-accOffset}
                  transform="rotate(-90 59 59)"
                  onMouseEnter={() => setDonutHover('__others__')}
                  onMouseLeave={() => setDonutHover(null)}
                />
              )}
            </g>
            <text x="59" y="63" textAnchor="middle" className="trends-donut-center-val">
              {formatShare(summaryShare)}
            </text>
          </svg>

          <div className="trends-perf-donut-summary">
            <span className="trends-perf-donut-summary__label">
              <i className="trends-perf-donut-summary__dot" style={{ background: summaryColor }} aria-hidden="true" />
              {summaryLabel}
            </span>
            <strong className="trends-perf-donut-summary__name">{summaryName}</strong>
            <span className="trends-perf-donut-summary__val">
              {formatShare(summaryShare)} از {flowLabel}
            </span>
          </div>
        </div>
      </div>
    </aside>
  )

  return (
    <PerformanceMap
      view={view}
      onView={onView}
      flow={flow}
      country={country}
      byIso={byIso}
      visiblePartners={visiblePartners}
      hoverPartner={mapHoverPartner}
      onHoverPartner={setMapHover}
      onSelectCountry={onSelectCountry}
      side={sideCard}
      bottom={
        <>
          <MonthlyTrendCard
            series={monthlySeries}
            basis="value"
            flow={flow}
            commodityLabel={commodityLabel}
            scopeLabel={country.nameFa}
            highlightMonthIndex={highlightMonthIndex}
          />
          <PartnerScatterCard
            country={country}
            partners={visiblePartners}
            hoverPartner={scatterHover}
            onHoverPartner={setScatterHover}
            onSelectCountry={onSelectCountry}
          />
        </>
      }
    />
  )
}
