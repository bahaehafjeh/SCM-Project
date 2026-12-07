import { useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { CountrySummary, TradeFlow } from '../../data/tradeFlows'
import { fa } from '../routes/format'
import { formatShare, formatUsd } from './trendsFormat'
import { MonthlyTrendCard } from './TrendsCharts'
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
  const maxPartnerShare = Math.max(20, ...partners.map((p) => p.sharePct)) * 1.15
  const minGrowth = Math.min(-10, ...partners.map((p) => p.marketGrowthPct)) - 3
  const maxGrowth = Math.max(15, ...partners.map((p) => p.marketGrowthPct)) + 4

  const w = 560
  const h = 152
  const padL = 46
  const padR = 16
  const padT = 14
  const padB = 24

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

  return (
    <section className="trends-chart-card" aria-label="شرکا: سهم در برابر رشد بازار">
      <header className="trends-chart-card__head">
        <div>
          <h3 className="trends-chart-card__title">شرکا: سهم در برابر رشد بازار</h3>
          <p className="trends-chart-card__sub">مقایسه جایگاه فعلی و نرخ رشد بازار شرکای {country.nameFa}</p>
        </div>
        <span className="trends-chart-card__unit">رشد بازار (٪) / سهم</span>
      </header>

      <div className="trends-chart-wrap" onMouseLeave={() => onHoverPartner(null)}>
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} className="trends-svg">
          {yTicks.map((g) => {
            const y = sy(g)
            return (
              <g key={g}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="var(--color-border)" strokeDasharray={g === 0 ? undefined : '2 4'} strokeWidth="1" />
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
                <text x={x} y={h - 6} className="trends-axis-text" textAnchor="middle">
                  {shVal.toLocaleString('fa-IR')}٪
                </text>
              </g>
            )
          })}

          <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--color-border)" strokeWidth="1" />
          <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="var(--color-border)" strokeWidth="1" />

          {partners.map((p, idx) => {
            const cx = sx(p.sharePct)
            const cy = sy(p.marketGrowthPct)
            const isHovered = hoverPartner === p.iso3
            const r = (4.8 + Math.sqrt(p.sharePct) * 1.15) * (isHovered ? 1.25 : 1)
            const color = PARTNER_PALETTE[idx % PARTNER_PALETTE.length]
            return (
              <g
                key={p.iso3}
                className="trends-scatter-pt"
                onMouseEnter={() => onHoverPartner(p.iso3)}
                onClick={() => onSelectCountry(p.iso3)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={color}
                  stroke="#ffffff"
                  strokeWidth={isHovered ? 2 : 1.2}
                  opacity={hoverPartner === null || isHovered ? 0.92 : 0.35}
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

        {hoveredPartner && (
          <div
            className="trends-chart-tip chart-tip"
            dir="rtl"
            style={{
              left: `${Math.max(18, Math.min(82, (sx(hoveredPartner.sharePct) / w) * 100))}%`,
              top: `${Math.max(6, Math.min(46, (sy(hoveredPartner.marketGrowthPct) / h) * 100))}%`,
            }}
            role="tooltip"
          >
            <p className="chart-tip__label">{hoveredPartner.nameFa}</p>
            <ul className="chart-tip__list">
              <li>
                <span
                  className="chart-tip__ind chart-tip__ind--dot"
                  style={{ background: PARTNER_PALETTE[hoveredIdx % PARTNER_PALETTE.length] }}
                  aria-hidden="true"
                />
                <span className="chart-tip__name">سهم از شریک</span>
                <span className="chart-tip__value">{formatShare(hoveredPartner.sharePct)}</span>
              </li>
            </ul>
            <div className="chart-tip__summary">
              <span className="chart-tip__summary-name">رشد بازار</span>
              <span className="chart-tip__summary-value" dir="ltr">
                {hoveredPartner.marketGrowthPct > 0 ? '+' : ''}
                {hoveredPartner.marketGrowthPct.toLocaleString('fa-IR')}٪
              </span>
            </div>
          </div>
        )}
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
  showAllPartners: boolean
  onSelectCountry: (iso3: string) => void
}) {
  const [hoverPartner, setHoverPartner] = useState<string | null>(null)
  const flowLabel = flow === 'import' ? 'واردات' : 'صادرات'
  const usd = formatUsd(country.totalValueUsd)
  const yoy = country.yoyGrowthPct

  const visiblePartners = showAllPartners ? country.partners : country.partners.slice(0, 5)
  const shownShareSum = visiblePartners.reduce((s, p) => s + p.sharePct, 0)
  const othersShare = Math.max(0, 100 - shownShareSum)
  const hasOthers = !showAllPartners && othersShare > 0.1

  const donutRadius = 31
  const circ = 2 * Math.PI * donutRadius
  let accOffset = 0
  const maxPartnerShare = Math.max(visiblePartners[0]?.sharePct || 1, hasOthers ? othersShare : 0)

  const sideCard = (
    <aside className="trends-sidecard trends-perf-sidecard" aria-label={`عملکرد تجارت ${country.nameFa}`}>
      <div className="trends-sidecard__head">
        <div>
          <span className="trends-eyebrow">
            رتبه {fa(country.rank)} در {flowLabel}
          </span>
          <h3 className="trends-country-title">{country.nameFa}</h3>
        </div>
        {yoy !== null && (
          <span
            className={`trends-yoy-pill ${yoy >= 0 ? 'is-up' : 'is-down'}`}
            title="تغییر دوره"
            aria-label={`تغییر دوره ${yoy >= 0 ? 'افزایش' : 'کاهش'} ${Math.abs(yoy).toLocaleString('fa-IR')} درصد`}
          >
            {yoy >= 0 ? <ArrowUp size={12} strokeWidth={2.3} aria-hidden="true" /> : <ArrowDown size={12} strokeWidth={2.3} aria-hidden="true" />}
            <span dir="ltr">{Math.abs(yoy).toLocaleString('fa-IR')}٪</span>
          </span>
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
            {showAllPartners ? `${fa(visiblePartners.length)} شریک` : '۵ شریک برتر'}
          </span>
        </div>

        <div className="trends-perf-donut-row">
          <svg viewBox="0 0 84 84" width="84" height="84" className="trends-donut-svg" aria-hidden="true">
            {visiblePartners.map((p, idx) => {
              const len = (p.sharePct / 100) * circ
              const dashArray = `${Math.max(0, len - 1.5)} ${circ}`
              const dashOffset = -accOffset
              accOffset += len
              const isHov = hoverPartner === p.iso3
              return (
                <circle
                  key={p.iso3}
                  cx="42"
                  cy="42"
                  r={donutRadius}
                  fill="none"
                  stroke={PARTNER_PALETTE[idx % PARTNER_PALETTE.length]}
                  strokeWidth={isHov ? 13 : 10}
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 42 42)"
                  onMouseEnter={() => setHoverPartner(p.iso3)}
                  onMouseLeave={() => setHoverPartner(null)}
                  onClick={() => onSelectCountry(p.iso3)}
                />
              )
            })}
            {hasOthers && (
              <circle
                cx="42"
                cy="42"
                r={donutRadius}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth={9}
                strokeDasharray={`${Math.max(0, (othersShare / 100) * circ - 1.5)} ${circ}`}
                strokeDashoffset={-accOffset}
                transform="rotate(-90 42 42)"
              />
            )}
          </svg>

          <div className="trends-perf-donut-summary">
            <span className="trends-perf-donut-summary__label">بزرگ‌ترین شریک</span>
            <strong className="trends-perf-donut-summary__name">{visiblePartners[0]?.nameFa ?? '—'}</strong>
            <span className="trends-perf-donut-summary__val">
              {visiblePartners[0] ? formatShare(visiblePartners[0].sharePct) : '۰٪'} از {flowLabel}
            </span>
          </div>
        </div>

        <ul className={`trends-top10 trends-perf-partners__list ${showAllPartners ? 'is-scrollable' : ''}`}>
          {visiblePartners.map((p, idx) => {
            const color = PARTNER_PALETTE[idx % PARTNER_PALETTE.length]
            const isHovered = hoverPartner === p.iso3
            return (
              <li key={p.iso3}>
                <button
                  type="button"
                  className={`trends-top10__row ${isHovered ? 'is-hover' : ''}`}
                  onMouseEnter={() => setHoverPartner(p.iso3)}
                  onMouseLeave={() => setHoverPartner(null)}
                  onClick={() => onSelectCountry(p.iso3)}
                >
                  <span className="trends-top10__rank">{fa(idx + 1)}</span>
                  <span className="trends-top10__name">{p.nameFa}</span>
                  <span className="trends-top10__track" aria-hidden="true">
                    <span
                      className="trends-top10__fill"
                      style={{
                        width: `${Math.max(6, (p.sharePct / maxPartnerShare) * 100)}%`,
                        background: color,
                      }}
                    />
                  </span>
                  <span className="trends-top10__share">{formatShare(p.sharePct)}</span>
                </button>
              </li>
            )
          })}
          {hasOthers && (
            <li key="__other_partners" className="trends-top10__other-item">
              <div className="trends-top10__row is-other">
                <span className="trends-top10__rank">—</span>
                <span className="trends-top10__name">سایر شرکا</span>
                <span className="trends-top10__track" aria-hidden="true">
                  <span
                    className="trends-top10__fill"
                    style={{
                      width: `${Math.max(6, (othersShare / maxPartnerShare) * 100)}%`,
                      background: 'var(--brand-neutrals-400, #94a3b8)',
                    }}
                  />
                </span>
                <span className="trends-top10__share">{formatShare(othersShare)}</span>
              </div>
            </li>
          )}
        </ul>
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
      hoverPartner={hoverPartner}
      onHoverPartner={setHoverPartner}
      onSelectCountry={onSelectCountry}
      side={sideCard}
      bottom={
        <>
          <PartnerScatterCard
            country={country}
            partners={visiblePartners}
            hoverPartner={hoverPartner}
            onHoverPartner={setHoverPartner}
            onSelectCountry={onSelectCountry}
          />
          <MonthlyTrendCard
            series={monthlySeries}
            basis="value"
            flow={flow}
            commodityLabel={commodityLabel}
            scopeLabel={country.nameFa}
          />
        </>
      }
    />
  )
}
