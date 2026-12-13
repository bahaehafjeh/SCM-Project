import { useEffect, useId, useRef, useState } from 'react'
import { CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { InfoGuideTip } from '../../components/ui/InfoGuideTip'
import type { CalcBasis, TradeFlow, TradeTimeHorizon } from '../../data/tradeFlows'
import { formatUsd, formatWeight, fullMonthFa, numericMonthFa } from './trendsFormat'

export interface MonthlyPoint {
  month: string
  valueUsd: number | null
  weightTonnes: number | null
  growthPct: number | null
}

function unitScale(vals: (number | null)[], basis: CalcBasis): { div: number; unit: string } {
  const max = Math.max(0, ...vals.map((v) => v ?? 0))
  if (basis === 'value') {
    if (max >= 1e9) return { div: 1e9, unit: 'میلیارد دلار' }
    if (max >= 1e6) return { div: 1e6, unit: 'میلیون دلار' }
    if (max >= 1e3) return { div: 1e3, unit: 'هزار دلار' }
    return { div: 1, unit: 'دلار' }
  }
  if (max >= 1e6) return { div: 1e6, unit: 'میلیون تن' }
  if (max >= 1e3) return { div: 1e3, unit: 'هزار تن' }
  return { div: 1, unit: 'تن' }
}

function barPath(x: number, w: number, y0: number, y1: number, rTop: number, rBottom: number) {
  const h = Math.max(0, y1 - y0)
  const t = Math.max(0, Math.min(rTop, w / 2, h))
  const b = Math.max(0, Math.min(rBottom, w / 2, h - t))
  return [`M${x} ${y0 + t}`, `Q${x} ${y0} ${x + t} ${y0}`, `L${x + w - t} ${y0}`, `Q${x + w} ${y0} ${x + w} ${y0 + t}`, `L${x + w} ${y1 - b}`, `Q${x + w} ${y1} ${x + w - b} ${y1}`, `L${x + b} ${y1}`, `Q${x} ${y1} ${x} ${y1 - b}`, 'Z'].join(' ')
}


function computeAxisIndices(len: number): number[] {
  if (len <= 0) return []
  if (len === 12) return [1, 3, 5, 7, 9, 11]
  if (len <= 8) return Array.from({ length: len }, (_, i) => i)
  const out = new Set<number>([0, len - 1])
  for (let k = 1; k < 5; k++) {
    out.add(Math.round((k / 5) * (len - 1)))
  }
  return [...out].sort((a, b) => a - b)
}

export function usePlotWidth(fallback = 500) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const next = Math.round(el.clientWidth)
      if (next > 160) setWidth(next)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

export function MonthlyTrendCard({
  series,
  basis,
  flow,
  horizon = '12m',
  commodityLabel,
  scopeLabel,
  highlightMonthIndex = null,
}: {
  series: MonthlyPoint[]
  basis: CalcBasis
  flow: TradeFlow
  horizon?: TradeTimeHorizon
  commodityLabel: string
  scopeLabel: string
  highlightMonthIndex?: number | null
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [wrapRef, w] = usePlotWidth(500)
  const areaGradId = useId()
  const rawVals = series.map((p) => (basis === 'value' ? p.valueUsd : p.weightTonnes))
  const { div, unit } = unitScale(rawVals, basis)
  const scaled = rawVals.map((v) => (v !== null ? v / div : null))
  const valid = scaled.map((v, i) => (v !== null ? { i, v } : null)).filter((x): x is { i: number; v: number } => x !== null)

  const maxVal = Math.max(1, ...valid.map((x) => x.v)) * 1.15
  const tickCount = 4
  const step = Math.ceil(maxVal / tickCount)
  const yTop = step * tickCount

  const visibleLen = (s: string) => s.replace(/[\u200e\u200f]/g, '').length
  const maxTickChars = Math.max(1, ...Array.from({ length: tickCount + 1 }, (_, k) => visibleLen((step * k).toLocaleString('fa-IR'))))
  const h = 152
  const padL = Math.max(20, Math.round(maxTickChars * 5.5 + 8))
  const padR = 12
  const padT = 14
  const padB = 24

  const xAt = (i: number) => (series.length <= 1 ? (padL + w - padR) / 2 : padL + (i / (series.length - 1)) * (w - padL - padR))
  const yAt = (v: number) => h - padB - (v / yTop) * (h - padT - padB)

  const pts = valid.map((p) => `${xAt(p.i).toFixed(1)},${yAt(p.v).toFixed(1)}`).join(' ')
  const areaPath =
    valid.length >= 2
      ? `M${xAt(valid[0].i).toFixed(1)},${yAt(0).toFixed(1)} ${valid.map((p) => `L${xAt(p.i).toFixed(1)},${yAt(p.v).toFixed(1)}`).join(' ')} L${xAt(valid[valid.length - 1].i).toFixed(1)},${yAt(0).toFixed(1)} Z`
      : ''
  const hoveredValidIdx = hoverIdx !== null && scaled[hoverIdx] !== null ? hoverIdx : null
  const pinnedIdx =
    hoveredValidIdx === null && highlightMonthIndex !== null && highlightMonthIndex >= 0 && highlightMonthIndex < scaled.length && scaled[highlightMonthIndex] !== null
      ? highlightMonthIndex
      : null
  const activeIdx = hoveredValidIdx ?? pinnedIdx
  const activeRaw = hoveredValidIdx !== null ? rawVals[hoveredValidIdx] : null
  const activeFormatted =
    activeRaw !== null ? (basis === 'value' ? formatUsd(activeRaw) : formatWeight(activeRaw)) : null

  const flowLabel = flow === 'import' ? 'واردات' : 'صادرات'
  const basisLabel = basis === 'value' ? 'ارزش' : 'وزن'
  const lineColor = basis === 'weight' ? 'var(--ext-metric-weight)' : 'var(--ext-metric-value)'
  const guideColor = basis === 'weight' ? 'var(--raw-orange-300)' : 'var(--brand-shades-300)'
  const axisIndices = computeAxisIndices(series.length)
  const rangeText =
    series.length === 0
      ? ''
      : series.length === 1
        ? numericMonthFa(series[0].month)
        : `${numericMonthFa(series[0].month)} تا ${numericMonthFa(series[series.length - 1].month)}`

  const periodKindLabel = horizon === '7y' ? 'سالانه' : 'ماهانه'
  return (
    <section className="trends-chart-card" aria-label={`روند ${periodKindLabel}`}>
      <header className="trends-chart-card__head">
        <div>
          <h3 className="trends-chart-card__title">
            <span>
              روند {periodKindLabel} {basisLabel} {flowLabel} {commodityLabel}
            </span>
            <InfoGuideTip text="ارزش و وزن فقط از تجارت‌هایی محاسبه شده‌اند که هر دو مقدار معتبر دارند." iconSize={15} prefer="top" portalClassName="trends-page" />
          </h3>
          <p className="trends-chart-card__sub">
            {scopeLabel}
            {pinnedIdx !== null
              ? ` · ${fullMonthFa(series[pinnedIdx].month)}`
              : rangeText
                ? ` · ${rangeText}`
                : ''}
          </p>
        </div>
        <span className="trends-chart-card__unit">{unit}</span>
      </header>

      <div
        ref={wrapRef}
        className="trends-chart-wrap"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} className="trends-svg">
          {Array.from({ length: tickCount + 1 }, (_, k) => {
            const val = step * k
            const y = yAt(val)
            return (
              <g key={k}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="var(--color-border)" strokeDasharray={k === 0 ? undefined : '2 4'} strokeWidth="1" />
                <text x={padL - 6} y={y + 4} className="trends-axis-text" textAnchor="end" direction="ltr">
                  {val === 0 ? '-' : val.toLocaleString('fa-IR')}
                </text>
              </g>
            )
          })}

          <defs>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lineColor} stopOpacity="0.16" />
              <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
            </linearGradient>
          </defs>

          <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--color-border)" strokeWidth="1" />

          {areaPath && <path d={areaPath} fill={`url(#${areaGradId})`} />}
          {pts && <polyline points={pts} fill="none" stroke={lineColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />}

          {activeIdx !== null && scaled[activeIdx] !== null && (
            <line x1={xAt(activeIdx)} y1={padT} x2={xAt(activeIdx)} y2={h - padB} stroke={guideColor} strokeDasharray="3 3" strokeWidth="1" />
          )}

          {valid.map((p) => {
            const isSel = activeIdx === p.i
            return (
              <g key={p.i}>
                <circle
                  cx={xAt(p.i)}
                  cy={yAt(p.v)}
                  r={isSel ? 4.4 : 3.2}
                  fill={isSel ? lineColor : 'var(--color-card)'}
                  stroke={isSel ? 'var(--color-card)' : lineColor}
                  strokeWidth={isSel ? 2 : 1.75}
                />
                <rect x={xAt(p.i) - 18} y={padT} width={36} height={h - padT - padB} fill="transparent" onMouseEnter={() => setHoverIdx(p.i)} />
              </g>
            )
          })}

          {axisIndices.map((idx) => {
            const isSel = activeIdx === idx
            return (
              <text
                key={idx}
                x={xAt(idx)}
                y={h - 6}
                className="trends-axis-text"
                textAnchor="middle"
                style={isSel ? { fill: 'var(--color-foreground)', fontWeight: 700 } : undefined}
              >
                {numericMonthFa(series[idx].month)}
              </text>
            )
          })}
        </svg>

        {hoveredValidIdx !== null && activeFormatted && (() => {
          const rect = wrapRef.current?.getBoundingClientRect()
          if (!rect) return null
          const vpX = rect.left + xAt(hoveredValidIdx)
          const vpY = rect.top + yAt(scaled[hoveredValidIdx]!)
          return (
            <CursorTooltipPortal x={vpX} y={vpY} offsetX={12} offsetY={-78} className="trends-page">
              <div className="trends-chart-tip chart-tip" role="tooltip">
                <p className="chart-tip__label">{fullMonthFa(series[hoveredValidIdx].month)}</p>
                <ul className="chart-tip__list">
                  <li>
                    <span className="chart-tip__name">
                      {basisLabel} {flowLabel}
                    </span>
                    <span className="chart-tip__value">
                      {activeFormatted.value} {activeFormatted.unit}
                    </span>
                  </li>
                </ul>
              </div>
            </CursorTooltipPortal>
          )
        })()}
      </div>
    </section>
  )
}

export function MonthlyGrowthCard({
  series,
  basis,
  flow,
  horizon = '12m',
  scopeLabel,
}: {
  series: MonthlyPoint[]
  basis: CalcBasis
  flow: TradeFlow
  horizon?: TradeTimeHorizon
  scopeLabel: string
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [wrapRef, w] = usePlotWidth(500)
  const values = series.map((p) => p.growthPct)
  const nums = values.filter((v): v is number => v !== null)
  const maxPos = Math.max(10, ...nums.filter((n) => n > 0), 0)
  const minNeg = Math.min(0, ...nums.filter((n) => n < 0), 0)
  const absMax = Math.max(maxPos, Math.abs(minNeg), 20)
  const yTop = Math.ceil(absMax / 4) * 4
  const yBot = minNeg < 0 ? -Math.ceil(Math.abs(minNeg) / (yTop / 4)) * (yTop / 4) : 0

  const visibleLen = (s: string) => s.replace(/[\u200e\u200f]/g, '').length
  const ticks = yBot < 0 ? [yBot, Math.round(yBot / 2), 0, Math.round(yTop / 2), yTop] : [0, Math.round(yTop * 0.25), Math.round(yTop * 0.5), Math.round(yTop * 0.75), yTop]
  const maxTickChars = Math.max(2, ...ticks.map((v) => (v === 0 ? 1 : visibleLen(`${v.toLocaleString('fa-IR')}٪`))))

  const h = 152
  const padL = Math.max(22, Math.round(maxTickChars * 5.2 + 6))
  const padR = 12
  const padT = 14
  const padB = 24

  const plotH = h - padT - padB
  const range = yTop - yBot || 1
  const yAt = (v: number) => padT + ((yTop - v) / range) * plotH
  const zeroY = yAt(0)
  const colW = (w - padL - padR) / series.length
  const barW = Math.min(26, colW * 0.56)
  const xCenter = (i: number) => padL + colW * i + colW / 2

  const axisIndices = computeAxisIndices(series.length)
  const flowLabel = flow === 'import' ? 'واردات' : 'صادرات'
  const basisLabel = basis === 'value' ? 'ارزش' : 'وزن'

  const growthTitle = horizon === '7y' ? 'رشد سالانه نسبت به سال قبل' : 'رشد ماهانه نسبت به دوره قبل'
  return (
    <section className="trends-chart-card" aria-label={growthTitle}>
      <header className="trends-chart-card__head">
        <div>
          <h3 className="trends-chart-card__title">
            <span>{growthTitle}</span>
            <InfoGuideTip text="رشد هر دوره نسبت به دوره قبل؛ دوره اول، دوره فاقد داده و دوره‌ای با مبنای صفر، رشد درصدی ندارند." iconSize={15} prefer="top" portalClassName="trends-page" />
          </h3>
          <p className="trends-chart-card__sub">
            {basisLabel} {flowLabel} · {scopeLabel}
          </p>
        </div>
        <div className="trends-growth-legend">
          <span>
            <i className="trends-dot trends-dot--up" aria-hidden="true" />
            افزایش (بالای محور)
          </span>
          <span>
            <i className="trends-dot trends-dot--down" aria-hidden="true" />
            کاهش (پایین محور)
          </span>
        </div>
      </header>

      <div
        ref={wrapRef}
        className="trends-chart-wrap"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} className="trends-svg">
          {ticks.map((val) => {
            const y = yAt(val)
            return (
              <g key={val}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="var(--color-border)" strokeDasharray={val === 0 ? undefined : '2 4'} strokeWidth="1" />
                <text x={padL - 6} y={y + 4} className="trends-axis-text" textAnchor="end" direction="ltr">
                  {val === 0 ? '-' : `${val.toLocaleString('fa-IR')}٪`}
                </text>
              </g>
            )
          })}

          <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--color-border)" strokeWidth="1" />
          <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="var(--color-border)" strokeWidth="1" />

          {hoverIdx !== null && series[hoverIdx]?.growthPct !== null && (
            <rect
              x={xCenter(hoverIdx) - colW / 2 + 1}
              y={padT}
              width={Math.max(8, colW - 2)}
              height={plotH}
              rx={6}
              fill="var(--color-muted)"
              opacity={0.6}
              pointerEvents="none"
            />
          )}

          {series.map((p, i) => {
            const g = p.growthPct
            if (g === null) return null
            const cx = xCenter(i)
            const yVal = yAt(g)
            const yTopBar = g >= 0 ? Math.min(yVal, zeroY - 2) : zeroY
            const yBotBar = g >= 0 ? zeroY : Math.max(yVal, zeroY + 2)
            return (
              <g key={p.month} onMouseEnter={() => setHoverIdx(i)} style={{ cursor: 'pointer' }}>
                <path
                  d={barPath(cx - barW / 2, barW, yTopBar, yBotBar, g >= 0 ? 4 : 0, g < 0 ? 4 : 0)}
                  fill={g >= 0 ? 'var(--raw-emerald-600)' : 'var(--raw-red-600)'}
                  opacity={0.94}
                />
                <rect x={cx - colW / 2} y={padT} width={colW} height={plotH} fill="transparent" />
              </g>
            )
          })}

          {axisIndices.map((idx) => (
            <text
              key={idx}
              x={xCenter(idx)}
              y={h - 6}
              className="trends-axis-text"
              textAnchor="middle"
            >
              {numericMonthFa(series[idx].month)}
            </text>
          ))}
        </svg>

        {hoverIdx !== null && series[hoverIdx]?.growthPct !== null && (() => {
          const rect = wrapRef.current?.getBoundingClientRect()
          if (!rect) return null
          const hg = series[hoverIdx].growthPct!
          const barAnchorY = hg >= 0 ? Math.min(yAt(hg), zeroY - 2) : zeroY
          const vpX = rect.left + xCenter(hoverIdx)
          const vpY = rect.top + barAnchorY
          return (
            <CursorTooltipPortal x={vpX} y={vpY} offsetX={12} offsetY={-78} className="trends-page">
              <div className="trends-chart-tip chart-tip" role="tooltip">
                <p className="chart-tip__label">{fullMonthFa(series[hoverIdx].month)}</p>
                <ul className="chart-tip__list">
                  <li>
                    <span className="chart-tip__name">
                      {horizon === '7y' ? (hg >= 0 ? 'افزایش سالانه' : 'کاهش سالانه') : hg >= 0 ? 'افزایش ماهانه' : 'کاهش ماهانه'}
                    </span>
                    <span
                      className="chart-tip__value"
                      dir="ltr"
                      style={{ color: hg >= 0 ? 'var(--ext-status-success-fg)' : 'var(--ext-status-danger-fg)' }}
                    >
                      {hg > 0 ? '+' : ''}
                      {hg.toLocaleString('fa-IR')}٪
                    </span>
                  </li>
                </ul>
              </div>
            </CursorTooltipPortal>
          )
        })()}
      </div>
    </section>
  )
}
