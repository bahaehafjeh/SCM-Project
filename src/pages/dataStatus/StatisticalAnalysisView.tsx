import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from '../../components/ui/icons'
import '../../components/ui/chart.css'
import {
  ALTERNATIVE_SCENARIOS,
  ANNUAL_GLOBAL_TRADE,
  CHOKEPOINT_STATS,
  CHOKEPOINT_STATS_SUMMARY,
  COMMODITIES_14_SHARES,
  COMMODITIES_14_TOTAL,
  COMMODITY_GROUPS_18_SHARES,
  MONTHLY_TRADE_ACTIVITY,
  PORT_TYPES_SUMMARY,
} from '../../data/dataStatus'
import type { ChokepointStatRow, ShareSlice } from '../../data/dataStatus'
import {
  ALL_YEARS,
  COMPARE_METRICS,
  buildComparisonSeries,
  productsForMetric,
} from '../../data/productionCompare'
import type { ProductionMetricId } from '../../data/productionCompare'
import { AnchoredPopoverPortal, CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { InfoGuideTip } from '../../components/ui/InfoGuideTip'
import { Select } from '../../components/ui/Select'
import { usePlotWidth } from '../trends/TrendsCharts'
import { formatFixed, formatNumber, formatPercent } from '../../lib/format'

interface ComboDatum {
  key: string
  axisLabel: string
  tipLabel: string
  count: number
  value: number
  weight: number
  incomplete?: boolean
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
function toFaDigits(s: string) {
  return s.replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d)
}

interface ChartPoint {
  x: number
  y: number
}

function buildSmoothCurvePath(pts: ChartPoint[], tension = 0.18): string {
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const cp1x = p1.x + (p2.x - p0.x) * tension
    const cp1y = p1.y + (p2.y - p0.y) * tension
    const cp2x = p2.x - (p3.x - p1.x) * tension
    const cp2y = p2.y - (p3.y - p1.y) * tension
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  return d
}

function niceScaleTicks(minRaw: number, maxRaw: number, targetSteps = 4, forceZero = false) {
  const loRaw = forceZero ? Math.min(0, minRaw) : minRaw
  const hiRaw = forceZero ? Math.max(0, maxRaw) : maxRaw
  const span = Math.max(1e-6, hiRaw - loRaw)
  const roughStep = span / Math.max(1, targetSteps)
  const pow10 = Math.pow(10, Math.floor(Math.log10(roughStep)))
  const norm = roughStep / pow10
  const niceFactor = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10
  const step = niceFactor * pow10
  const min = Math.floor(loRaw / step) * step
  const max = Math.ceil(hiRaw / step) * step
  const ticks: number[] = []
  const count = Math.min(10, Math.round((max - min) / step))
  for (let i = 0; i <= count; i++) {
    ticks.push(Math.round((min + i * step) * 1000) / 1000)
  }
  return { min, max, ticks }
}

const COUNTRY_RANGE_BY_PRODUCT: Record<string, [number, number]> = {
  wheat: [102, 134],
  rice: [96, 122],
  maize: [128, 165],
  barley: [88, 116],
  soybean: [52, 98],
  beef: [148, 178],
  poultry: [162, 188],
  soybean_oil: [64, 112],
  sunflower_oil: [58, 96],
  canola_oil: [44, 82],
  other_oils: [84, 126],
  raw_sugar: [92, 118],
}

function buildProducingCountryCounts(productId: string): number[] {
  const [start, end] = COUNTRY_RANGE_BY_PRODUCT[productId] ?? [90, 130]
  const n = ALL_YEARS.length - 1
  return ALL_YEARS.map((yr, i) => {
    const t = i / Math.max(1, n)
    const stepShift = yr >= 1991 ? Math.min(1, (yr - 1991) / 3) * 10 : 0
    return Math.round(start + (end - start) * Math.pow(t, 0.85) + stepShift * 0.45)
  })
}

const MONTHLY_FULL_LABELS: Record<string, string> = {
  '2025-05': 'مه ۲۰۲۵',
  '2025-06': 'ژوئن ۲۰۲۵',
  '2025-07': 'ژوئیه ۲۰۲۵',
  '2025-08': 'اوت ۲۰۲۵',
  '2025-09': 'سپتامبر ۲۰۲۵',
  '2025-10': 'اکتبر ۲۰۲۵',
  '2025-11': 'نوامبر ۲۰۲۵',
  '2025-12': 'دسامبر ۲۰۲۵',
  '2026-01': 'ژانویه ۲۰۲۶',
  '2026-02': 'فوریه ۲۰۲۶',
  '2026-03': 'مارس ۲۰۲۶',
  '2026-04': 'آوریل ۲۰۲۶',
}

function MergedTradeTrendsChart({
  monthlyData,
  annualData,
}: {
  monthlyData: ComboDatum[]
  annualData: ComboDatum[]
}) {
  const [granularity, setGranularity] = useState<'monthly' | 'annual'>('monthly')
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [wrapRef, w] = usePlotWidth(920)

  const data = granularity === 'monthly' ? monthlyData : annualData
  const subtitle =
    granularity === 'monthly'
      ? 'تعداد تجارت ثبت‌شده، ارزش و وزن · ۲۰۲۵/۰۵ تا ۲۰۲۶/۰۴'
      : 'تعداد تجارت، ارزش و وزن · ۲۰۱۹ تا ۲۰۲۴ (سری زمانی HS6)'
  const guide =
    granularity === 'monthly'
      ? 'دو ماه پایانی (۲۰۲۶/۰۳ و ۲۰۲۶/۰۴) به دلیل تأخیر گزارش‌دهی گمرکی ناقص هستند.'
      : 'در سال ۲۰۲۴ بخشی از معاملات اواخر سال هنوز در پایگاه داده بین‌المللی نهایی نشده است.'

  const h = 304
  const padL = 74
  const padR = 74
  const padT = 18
  const padB = 38
  const plotW = Math.max(160, w - padL - padR)
  const plotH = h - padT - padB

  // Expanded, clean round upper bounds so both Y-axes have wider headroom & clear separation
  const maxCount = granularity === 'monthly' ? 35000 : 140000
  const maxVal = granularity === 'monthly' ? 50 : 150
  const maxWeight = granularity === 'monthly' ? 1000 : 6000

  const slotW = plotW / Math.max(1, data.length)
  const barW = Math.min(44, Math.max(16, slotW * 0.48))
  const xCenter = (i: number) => padL + (i + 0.5) * slotW
  const yCount = (v: number) => padT + plotH - (v / maxCount) * plotH
  const yVal = (v: number) => padT + plotH - (v / maxVal) * plotH
  const yWeight = (v: number) => padT + plotH - (v / maxWeight) * plotH

  const valPts = data.map((d, i) => `${xCenter(i).toFixed(1)},${yVal(d.value).toFixed(1)}`).join(' ')
  const weightPts = data.map((d, i) => `${xCenter(i).toFixed(1)},${yWeight(d.weight).toFixed(1)}`).join(' ')

  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1]

  return (
    <section className="ds-panel st-chart-card" aria-label="روند تجارت جهانی">
      <header className="st-card-head">
        <div>
          <h3 className="st-card-title">
            روند فعالیت تجارت جهانی
            <InfoGuideTip text={guide} iconSize={14} />
          </h3>
          <p className="st-card-sub">{subtitle}</p>
        </div>

        <div className="st-seg" role="tablist" aria-label="بازه زمانی روند تجارت">
          <button
            type="button"
            role="tab"
            aria-selected={granularity === 'monthly'}
            aria-pressed={granularity === 'monthly'}
            onClick={() => {
              setGranularity('monthly')
              setHoverIdx(null)
            }}
          >
            ماهانه
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={granularity === 'annual'}
            aria-pressed={granularity === 'annual'}
            onClick={() => {
              setGranularity('annual')
              setHoverIdx(null)
            }}
          >
            سالانه
          </button>
        </div>
      </header>

      <div ref={wrapRef} className="st-plot-wrap" onMouseLeave={() => setHoverIdx(null)}>
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} className="st-svg">
          {/* Axis Titles: Vertical & Gray on Left (Weight) and Right (Value) */}
          <text
            x={14}
            y={padT + plotH / 2}
            transform={`rotate(-90 14 ${padT + plotH / 2})`}
            textAnchor="middle"
            className="st-axis-cap is-weight"
          >
            وزن (میلیون تن)
          </text>
          <text
            x={w - 14}
            y={padT + plotH / 2}
            transform={`rotate(-90 ${w - 14} ${padT + plotH / 2})`}
            textAnchor="middle"
            className="st-axis-cap is-value"
          >
            ارزش (میلیارد دلار)
          </text>

          {ticks.map((t, idx) => {
            const y = padT + plotH * (1 - t)
            const weightLabel = Math.round(maxWeight * t)
            const valLabel = Math.round(maxVal * t)
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="var(--color-border)"
                  strokeDasharray={t === 0 ? undefined : '2 4'}
                  strokeWidth="1"
                />
                {/* Left axis = Weight */}
                <text x={padL - 10} y={y + 4} className="st-axis-text" textAnchor="end">
                  {t === 0 ? '۰' : formatNumber(weightLabel)}
                </text>
                {/* Right axis = Value */}
                <text x={w - padR + 10} y={y + 4} className="st-axis-text" textAnchor="start">
                  {t === 0 ? '۰' : formatNumber(valLabel)}
                </text>
              </g>
            )
          })}

          {data.map((d, i) => {
            const cx = xCenter(i)
            const yTop = yCount(d.count)
            const bh = Math.max(2, padT + plotH - yTop)
            const isActive = hoverIdx === i
            return (
              <g key={d.key}>
                <rect
                  x={cx - barW / 2}
                  y={yTop}
                  width={barW}
                  height={bh}
                  rx={6}
                  className={`st-bar ${d.incomplete ? 'is-incomplete' : ''} ${isActive ? 'is-active' : ''}`}
                />
              </g>
            )
          })}

          <polyline
            points={weightPts}
            fill="none"
            stroke="var(--ext-metric-weight)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={valPts}
            fill="none"
            stroke="var(--ext-metric-value)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {hoverIdx !== null && (
            <line
              x1={xCenter(hoverIdx)}
              y1={padT}
              x2={xCenter(hoverIdx)}
              y2={padT + plotH}
              stroke="var(--brand-shades-300)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          )}

          {data.map((d, i) => {
            const cx = xCenter(i)
            const isActive = hoverIdx === i
            const showLabel = w >= 660 || data.length <= 8 || i % 2 === 0 || i === data.length - 1
            return (
              <g key={d.key}>
                <circle
                  cx={cx}
                  cy={yWeight(d.weight)}
                  r={isActive ? 4.8 : 3}
                  fill={isActive ? 'var(--ext-metric-weight)' : 'var(--color-card)'}
                  stroke="var(--ext-metric-weight)"
                  strokeWidth="1.8"
                />
                <circle
                  cx={cx}
                  cy={yVal(d.value)}
                  r={isActive ? 4.8 : 3}
                  fill={isActive ? 'var(--ext-metric-value)' : 'var(--color-card)'}
                  stroke="var(--ext-metric-value)"
                  strokeWidth="1.8"
                />
                {showLabel && (
                  <text
                    x={cx}
                    y={h - 11}
                    textAnchor="middle"
                    className={`st-axis-text ${isActive ? 'is-active' : ''}`}
                  >
                    {d.axisLabel}
                  </text>
                )}
                <rect
                  x={padL + i * slotW}
                  y={padT}
                  width={slotW}
                  height={plotH}
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoverIdx(i)}
                />
              </g>
            )
          })}
        </svg>

        {hoverIdx !== null && (() => {
          const item = data[hoverIdx]
          const rect = wrapRef.current?.getBoundingClientRect()
          if (!rect || !item) return null
          return (
            <CursorTooltipPortal
              x={rect.left + xCenter(hoverIdx)}
              y={rect.top + Math.min(yVal(item.value), yWeight(item.weight))}
              offsetX={12}
              offsetY={-86}
            >
              <div className="trends-chart-tip chart-tip" role="tooltip" dir="rtl">
                <p className="chart-tip__label">
                  {item.tipLabel}
                  {item.incomplete ? ' · دوره ناقص' : ''}
                </p>
                <ul className="chart-tip__list">
                  <li>
                    <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: 'var(--ext-metric-count)' }} aria-hidden="true" />
                    <span className="chart-tip__name">تعداد تجارت</span>
                    <span className="chart-tip__value num">{formatNumber(item.count)}</span>
                  </li>
                  <li>
                    <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: 'var(--ext-metric-value)' }} aria-hidden="true" />
                    <span className="chart-tip__name">ارزش</span>
                    <span className="chart-tip__value num">{formatFixed(item.value, 1)} میلیارد دلار</span>
                  </li>
                  <li>
                    <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: 'var(--ext-metric-weight)' }} aria-hidden="true" />
                    <span className="chart-tip__name">وزن</span>
                    <span className="chart-tip__value num">{formatNumber(item.weight)} میلیون تن</span>
                  </li>
                </ul>
              </div>
            </CursorTooltipPortal>
          )
        })()}
      </div>

      <div className="st-legend-inline" aria-hidden="true">
        <span className="st-leg-item">
          <span className="st-leg-swatch st-leg-swatch--count" />
          تعداد تجارت (ستون‌ها)
        </span>
        <span className="st-leg-item">
          <span className="st-leg-swatch st-leg-swatch--value" />
          ارزش (میلیارد دلار · محور راست)
        </span>
        <span className="st-leg-item">
          <span className="st-leg-swatch st-leg-swatch--weight" />
          وزن (میلیون تن · محور چپ)
        </span>
      </div>
    </section>
  )
}

function CommoditiesSemiDonutCard({
  slices,
  totalCount,
}: {
  slices: ShareSlice[]
  totalCount: number
}) {
  const [selectedId, setSelectedId] = useState<string>('coffee')
  const [hoverId, setHoverId] = useState<string | null>(null)

  const cx = 460
  const cy = 328
  const rIn = 104
  const rOut = 204
  const rOutHover = 212

  // Balance share weight between the left and right quadrants so labels never cross the crown
  const ordered = useMemo(() => {
    const desc = [...slices].sort((a, b) => b.share - a.share)
    const leftGroup: typeof desc = []
    const rightGroup: typeof desc = []
    let leftSum = 0
    let rightSum = 0
    desc.forEach((sl) => {
      if (leftSum <= rightSum) {
        leftGroup.push(sl)
        leftSum += sl.share
      } else {
        rightGroup.push(sl)
        rightSum += sl.share
      }
    })
    return [...leftGroup, ...rightGroup.reverse()]
  }, [slices])

  const arcs = useMemo(() => {
    const total = ordered.reduce((sum, s) => sum + s.share, 0) || 100
    let cursor = -180
    const raw = ordered.map((sl, idx) => {
      const span = (sl.share / total) * 180
      const startDeg = cursor + 0.3
      const endDeg = cursor + span - 0.3
      const midDeg = (startDeg + endDeg) / 2
      cursor += span
      return { slice: sl, startDeg, endDeg, midDeg, idx }
    })

    const rElbow = rOut + 14
    const busOff = rOut + 24
    const colOff = rOut + 64
    const yTop = 48
    const yBot = cy - 10

    const layoutSide = (items: typeof raw, side: 'left' | 'right') => {
      const isLeft = side === 'left'
      // Strictly monotonic top-to-bottom ordering matches actual arc angles
      const sorted = [...items].sort((a, b) => (isLeft ? b.midDeg - a.midDeg : a.midDeg - b.midDeg))
      const n = sorted.length
      const busX = isLeft ? cx - busOff : cx + busOff
      const colX = isLeft ? cx - colOff : cx + colOff

      return sorted.map((item, idx) => {
        const t = n === 1 ? 0.5 : idx / (n - 1)
        const labelY = yTop + t * (yBot - yTop)
        const p0 = polarPt(cx, cy, rOut + 2, item.midDeg)
        const p1 = polarPt(cx, cy, rElbow, item.midDeg)
        const dy = Math.min(0, p1.y - cy)
        const archX = Math.sqrt(Math.max(0, rElbow * rElbow - dy * dy))
        const p2 = {
          x: isLeft ? Math.min(busX, cx - archX - 4) : Math.max(busX, cx + archX + 4),
          y: p1.y,
        }
        const labelX = colX
        const points = [
          `${p0.x.toFixed(1)},${p0.y.toFixed(1)}`,
          `${p1.x.toFixed(1)},${p1.y.toFixed(1)}`,
          `${p2.x.toFixed(1)},${p2.y.toFixed(1)}`,
          `${labelX.toFixed(1)},${labelY.toFixed(1)}`,
        ].join(' ')
        return { item, points, labelX, labelY, side }
      })
    }

    const leftComputed = layoutSide(
      raw.filter((a) => a.midDeg < -90),
      'left',
    )
    const rightComputed = layoutSide(
      raw.filter((a) => a.midDeg >= -90),
      'right',
    )

    const computedMap = new Map(
      [...leftComputed, ...rightComputed].map((entry) => [entry.item.slice.id, entry]),
    )

    return raw.map((a) => {
      const meta = computedMap.get(a.slice.id)!
      return {
        ...a,
        points: meta.points,
        labelX: meta.labelX,
        labelY: meta.labelY,
        side: meta.side,
      }
    })
  }, [ordered])

  const hoverArc = arcs.find((a) => a.slice.id === hoverId) ?? null
  const detailSlice =
    hoverArc?.slice ?? ordered.find((s) => s.id === selectedId) ?? ordered[0] ?? null

  return (
    <section
      className="ds-panel st-semi-card"
      aria-label="سهم هر یک از ۱۴ کالای اساسی"
      onMouseLeave={() => setHoverId(null)}
    >
      <header className="st-card-head">
        <div>
          <h3 className="st-card-title">
            سهم هر یک از ۱۴ کالای اساسی
            <InfoGuideTip
              text="مبنای محاسبه: ۲۵۳٬۴۶۹ تجارتی که هر دو مقدار ارزش و وزن در آن‌ها ثبت شده است."
              iconSize={14}
            />
          </h3>
          <p className="st-card-sub">
            سهم از تعداد تجارت‌های دارای ارزش و وزن ثبت‌شده (۱۲ ماه اخیر)
          </p>
        </div>
      </header>

      <div className="st-semi-stage">
        <div className="st-semi-svg-wrap">
          <svg
            viewBox="0 0 920 348"
            className="st-semi-svg"
            role="img"
            aria-label="نمودار نیم‌دایره سهم ۱۴ کالای اساسی"
          >
            {/* Subtle inner decorative baseline & architectural arch */}
            <path
              d={`M ${cx - 94} ${cy} A 94 94 0 0 1 ${cx + 94} ${cy}`}
              fill="none"
              stroke="var(--color-unofficial-border-2, var(--color-border))"
              strokeWidth="1"
              strokeDasharray="3 4"
              pointerEvents="none"
            />
            <line
              x1={cx - rOut}
              y1={cy}
              x2={cx + rOut}
              y2={cy}
              stroke="var(--color-unofficial-border-1)"
              strokeWidth="1"
              pointerEvents="none"
            />

            {/* 14 Semi-Donut Slices */}
            {arcs.map(({ slice, startDeg, endDeg }) => {
              const isHov = hoverId === slice.id
              const isDim = hoverId !== null && !isHov
              return (
                <path
                  key={slice.id}
                  d={describeRingSlice(cx, cy, rIn, isHov ? rOutHover : rOut, startDeg, endDeg)}
                  fill={slice.color}
                  opacity={isDim ? 0.34 : 1}
                  style={{ cursor: 'pointer', transition: 'opacity 280ms var(--ext-ease)' }}
                  onMouseEnter={() => setHoverId(slice.id)}
                  onClick={() => setSelectedId(slice.id)}
                />
              )
            })}

            {/* Non-crossing Sunburst Leader Lines + Callout Labels */}
            {arcs.map(({ slice, points, labelX, labelY, side }) => {
              const isHov = hoverId === slice.id
              const isDim = hoverId !== null && !isHov
              return (
                <g
                  key={slice.id}
                  opacity={isDim ? 0.34 : 1}
                  style={{ cursor: 'pointer', transition: 'opacity 280ms var(--ext-ease)' }}
                  onMouseEnter={() => setHoverId(slice.id)}
                  onClick={() => setSelectedId(slice.id)}
                >
                  <polyline
                    points={points}
                    fill="none"
                    stroke={isHov ? slice.color : 'var(--color-border)'}
                    strokeWidth={isHov ? 1.8 : 1.1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ transition: 'stroke 240ms var(--ext-ease), stroke-width 240ms var(--ext-ease)' }}
                  />
                  <circle cx={labelX} cy={labelY} r={isHov ? 4.4 : 3.5} fill={slice.color} />
                  {side === 'left' ? (
                    <>
                      <text
                        x={labelX - 8}
                        y={labelY + 4.5}
                        textAnchor="end"
                        className={`st-semi-pct num ${isHov ? 'is-active' : ''}`}
                      >
                        {formatPercent(slice.share)}
                      </text>
                      <text
                        x={labelX - 50}
                        y={labelY + 4.5}
                        textAnchor="end"
                        className={`st-semi-lbl ${isHov ? 'is-active' : ''}`}
                      >
                        {slice.label}
                      </text>
                    </>
                  ) : (
                    <>
                      <text
                        x={labelX + 8}
                        y={labelY + 4.5}
                        textAnchor="start"
                        className={`st-semi-pct num ${isHov ? 'is-active' : ''}`}
                      >
                        {formatPercent(slice.share)}
                      </text>
                      <text
                        x={labelX + 50}
                        y={labelY + 4.5}
                        textAnchor="start"
                        className={`st-semi-lbl ${isHov ? 'is-active' : ''}`}
                      >
                        {slice.label}
                      </text>
                    </>
                  )}
                </g>
              )
            })}

            {/* Center Arch Readout */}
            {hoverArc ? (
              <g pointerEvents="none">
                <text
                  x={cx}
                  y={cy - 48}
                  textAnchor="middle"
                  fill={hoverArc.slice.color}
                  className="st-semi-center-pct num"
                >
                  {formatPercent(hoverArc.slice.share)}
                </text>
                <text x={cx} y={cy - 24} textAnchor="middle" className="st-semi-center-name">
                  {hoverArc.slice.label}
                </text>
                <text x={cx} y={cy - 5} textAnchor="middle" className="st-semi-center-sub num">
                  تعداد تجارت: {formatNumber(hoverArc.slice.count)}
                </text>
              </g>
            ) : (
              <g pointerEvents="none">
                <text x={cx} y={cy - 30} textAnchor="middle" className="st-semi-center-val num">
                  {formatNumber(totalCount)}
                </text>
                <text x={cx} y={cy - 8} textAnchor="middle" className="st-semi-center-sub">
                  تجارت معتبر ثبت‌شده
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Matching Commodity Inspector Card */}
      {detailSlice && (
        <div className="st-bubble-detail" aria-live="polite">
          <div className="st-bubble-detail__row">
            <div className="st-bubble-detail__identity">
              <strong className="st-bubble-detail__name">
                <span
                  className="st-bubble-detail__swatch"
                  style={{ backgroundColor: detailSlice.color }}
                  aria-hidden="true"
                />
                {detailSlice.label}
              </strong>
              <span className="st-bubble-detail__share-mini">
                سهم از کل تجارت:{' '}
                <strong className="num" style={{ color: detailSlice.color }}>
                  {formatPercent(detailSlice.share)}
                </strong>
              </span>
            </div>

            <div className="st-bubble-detail__metrics num">
              <div className="st-bubble-detail__metric">
                <span className="st-bubble-detail__m-label">تعداد تجارت</span>
                <strong className="st-bubble-detail__m-val">
                  {formatNumber(detailSlice.count)}
                </strong>
              </div>
              <div className="st-bubble-detail__metric">
                <span className="st-bubble-detail__m-label">ارزش</span>
                <strong className="st-bubble-detail__m-val">
                  {formatFixed(detailSlice.valueBillionUsd ?? 0, 2)}{' '}
                  <span className="st-bubble-detail__m-unit">میلیارد دلار</span>
                </strong>
              </div>
              <div className="st-bubble-detail__metric">
                <span className="st-bubble-detail__m-label">وزن</span>
                <strong className="st-bubble-detail__m-val">
                  {formatFixed(detailSlice.weightMillionTonnes ?? 0, 1)}{' '}
                  <span className="st-bubble-detail__m-unit">میلیون تن</span>
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function polarPt(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeRingSlice(
  cx: number,
  cy: number,
  rIn: number,
  rOut: number,
  startDeg: number,
  endDeg: number,
) {
  const p1 = polarPt(cx, cy, rOut, startDeg)
  const p2 = polarPt(cx, cy, rOut, endDeg)
  const p3 = polarPt(cx, cy, rIn, endDeg)
  const p4 = polarPt(cx, cy, rIn, startDeg)
  const largeArc = endDeg - startDeg > 180 ? 1 : 0
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ')
}

function CommodityGroupsBubbleCard({
  slices,
  period,
  onPeriodChange,
}: {
  slices: ShareSlice[]
  period: 'all' | '2024' | '2023'
  onPeriodChange: (next: 'all' | '2024' | '2023') => void
}) {
  const [selectedId, setSelectedId] = useState<string>('veal')
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [hsOpen, setHsOpen] = useState(false)
  const hsTriggerRef = useRef<HTMLButtonElement>(null)
  const hsCloseTimer = useRef<number | null>(null)
  const [wrapRef, w] = usePlotWidth(580)

  useEffect(() => {
    return () => {
      if (hsCloseTimer.current !== null) window.clearTimeout(hsCloseTimer.current)
    }
  }, [])

  const openHs = () => {
    if (hsCloseTimer.current !== null) {
      window.clearTimeout(hsCloseTimer.current)
      hsCloseTimer.current = null
    }
    setHsOpen(true)
  }

  const scheduleCloseHs = () => {
    if (hsCloseTimer.current !== null) window.clearTimeout(hsCloseTimer.current)
    hsCloseTimer.current = window.setTimeout(() => setHsOpen(false), 180)
  }

  const h = 264
  const padL = 50
  const padR = 16
  const padT = 18
  const padB = 42
  const plotW = Math.max(180, w - padL - padR)
  const plotH = h - padT - padB

  const maxWeight = Math.max(100, ...slices.map((s) => s.weightMillionTonnes ?? 0))
  const maxVal = Math.max(10, ...slices.map((s) => s.valueMillionUsd ?? 0))
  const maxCount = Math.max(1, ...slices.map((s) => s.count))

  const xScale = useMemo(() => niceScaleTicks(0, maxWeight * 1.12, 4, true), [maxWeight])
  const yScale = useMemo(() => niceScaleTicks(0, maxVal * 1.16, 4, true), [maxVal])

  const xAt = (weight: number) =>
    padL + ((weight - xScale.min) / Math.max(1e-6, xScale.max - xScale.min)) * plotW
  const yAt = (val: number) =>
    padT + plotH - ((val - yScale.min) / Math.max(1e-6, yScale.max - yScale.min)) * plotH
  const rAt = (count: number) => 9.5 + Math.sqrt(count / maxCount) * 16

  const bubbles = useMemo(() => {
    const raw = [...slices]
      .sort((a, b) => b.count - a.count)
      .map((slice) => ({
        slice,
        x: xAt(slice.weightMillionTonnes ?? 0),
        y: yAt(slice.valueMillionUsd ?? 0),
        r: rAt(slice.count),
      }))

    // Mild non-overlapping relaxation pass for stacked siblings (e.g. semi/white rice)
    for (let iter = 0; iter < 4; iter++) {
      for (let i = 0; i < raw.length; i++) {
        for (let j = i + 1; j < raw.length; j++) {
          const a = raw[i]
          const b = raw[j]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const dist = Math.hypot(dx, dy) || 0.01
          const minDist = (a.r + b.r) * 0.72
          if (dist < minDist) {
            const push = (minDist - dist) * 0.45
            const ux = dx / dist
            const uy = dy / dist
            a.x -= ux * push
            a.y -= uy * push
            b.x += ux * push
            b.y += uy * push
          }
        }
      }
      for (const b of raw) {
        b.x = Math.max(padL + b.r + 4, Math.min(padL + plotW - b.r - 4, b.x))
        b.y = Math.max(padT + b.r + 4, Math.min(padT + plotH - b.r - 4, b.y))
      }
    }

    return raw
  }, [slices, plotW, plotH, xScale, yScale, maxCount])

  const effectiveSelectedId = slices.some((s) => s.id === selectedId)
    ? selectedId
    : (slices[0]?.id ?? '')
  const activeId = hoverId ?? effectiveSelectedId
  const activeBubble = bubbles.find((b) => b.slice.id === activeId) ?? bubbles[0]
  const activeSlice = activeBubble?.slice

  return (
    <section
      className="ds-panel st-bubble-card"
      aria-label="سهم گروه‌های کالا از تجارت جهانی"
    >
      <header className="st-card-head">
        <div>
          <h3 className="st-card-title">
            سهم گروه‌های کالا از تجارت جهانی
            <InfoGuideTip
              text="موقعیت هر حباب بیانگر مجموع وزن (محور افقی) و مجموع ارزش تجارت (محور عمودی) است و مساحت هر حباب متناسب با تعداد تجارت‌هاست."
              iconSize={14}
            />
          </h3>
        </div>

        <div className="st-card-actions">
          <Select
            label="دوره"
            value={period}
            searchable={false}
            options={[
              { value: 'all', label: 'همه دوره‌ها' },
              { value: '2024', label: 'سال ۲۰۲۴' },
              { value: '2023', label: 'سال ۲۰۲۳' },
            ]}
            onChange={(v) => {
              onPeriodChange(v as 'all' | '2024' | '2023')
              setHoverId(null)
            }}
          />
        </div>
      </header>

      <div ref={wrapRef} className="st-bubble-plot-wrap" onMouseLeave={() => setHoverId(null)}>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          height={h}
          className="st-svg"
          role="img"
          aria-label="نمودار حبابی ارزش، وزن و تعداد تجارت گروه‌های کالایی"
        >
          {/* Y-Axis Vertical Caption */}
          <text
            x={16}
            y={padT + plotH / 2}
            transform={`rotate(-90 16 ${padT + plotH / 2})`}
            textAnchor="middle"
            className="st-axis-cap"
          >
            مجموع ارزش تجارت (میلیون دلار)
          </text>

          {/* Horizontal Gridlines & Y Ticks */}
          {yScale.ticks.map((tickVal, idx) => {
            const y = yAt(tickVal)
            const isBase = idx === 0
            return (
              <g key={`y-${tickVal}`}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke={isBase ? 'var(--color-unofficial-border-3)' : 'var(--color-border)'}
                  strokeDasharray={isBase ? undefined : '3 4'}
                  strokeWidth="1"
                />
                <text x={padL - 10} y={y + 3.5} className="st-axis-text" textAnchor="end">
                  {formatNumber(Math.round(tickVal))}
                </text>
              </g>
            )
          })}

          {/* Vertical Gridlines & X Ticks */}
          {xScale.ticks.map((tickVal, idx) => {
            const x = xAt(tickVal)
            const isBase = idx === 0
            return (
              <g key={`x-${tickVal}`}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + plotH}
                  stroke={isBase ? 'var(--color-unofficial-border-3)' : 'var(--color-border)'}
                  strokeDasharray={isBase ? undefined : '3 4'}
                  strokeWidth="1"
                />
                <text x={x} y={padT + plotH + 18} className="st-axis-text" textAnchor="middle">
                  {formatNumber(Math.round(tickVal))}
                </text>
              </g>
            )
          })}

          {/* X-Axis Bottom Caption */}
          <text
            x={padL + plotW / 2}
            y={h - 8}
            textAnchor="middle"
            className="st-axis-cap"
          >
            مجموع وزن محموله (میلیون تن)
          </text>

          {/* Dashed Crosshair Guides for Active Bubble */}
          {activeBubble && (
            <g pointerEvents="none">
              <line
                x1={activeBubble.x}
                y1={activeBubble.y}
                x2={activeBubble.x}
                y2={padT + plotH}
                stroke={activeBubble.slice.color}
                strokeDasharray="3 3"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              <line
                x1={padL}
                y1={activeBubble.y}
                x2={activeBubble.x}
                y2={activeBubble.y}
                stroke={activeBubble.slice.color}
                strokeDasharray="3 3"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
            </g>
          )}

          {/* Commodity Bubbles */}
          {bubbles.map((b) => {
            const isActive = b.slice.id === activeId
            const isDim = activeId !== null && !isActive
            return (
              <g
                key={b.slice.id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoverId(b.slice.id)}
                onClick={() => setSelectedId(b.slice.id)}
              >
                {isActive && (
                  <circle
                    cx={b.x}
                    cy={b.y}
                    r={b.r + 5}
                    fill="none"
                    stroke={b.slice.color}
                    strokeOpacity="0.38"
                    strokeWidth="2"
                  />
                )}
                <circle
                  cx={b.x}
                  cy={b.y}
                  r={b.r}
                  fill={b.slice.color}
                  fillOpacity={isActive ? 0.94 : isDim ? 0.45 : 0.78}
                  stroke="var(--color-card)"
                  strokeWidth={isActive ? 2.2 : 1.6}
                  style={{ transition: 'fill-opacity 280ms var(--ext-ease), r 280ms var(--ext-ease), stroke-width 240ms var(--ext-ease)' }}
                />
                {/* Larger hit region for smaller bubbles */}
                <circle cx={b.x} cy={b.y} r={Math.max(16, b.r + 4)} fill="transparent" />
              </g>
            )
          })}
        </svg>
      </div>

      {/* Selected Commodity Inspector Card */}
      {activeSlice && (
        <div className="st-bubble-detail" aria-live="polite">
          <div className="st-bubble-detail__row">
            <div className="st-bubble-detail__identity">
              <strong className="st-bubble-detail__name">
                <span
                  className="st-bubble-detail__swatch"
                  style={{ backgroundColor: activeSlice.color }}
                  aria-hidden="true"
                />
                {activeSlice.label}
              </strong>
              <span className="st-bubble-detail__share-mini">
                سهم از کل تجارت:{' '}
                <strong className="num" style={{ color: activeSlice.color }}>
                  {formatPercent(activeSlice.share)}
                </strong>
              </span>
            </div>

            <div className="st-bubble-detail__metrics num">
              <div className="st-bubble-detail__metric">
                <span className="st-bubble-detail__m-label">تعداد تجارت</span>
                <strong className="st-bubble-detail__m-val">
                  {formatNumber(activeSlice.count)}
                </strong>
              </div>
              <div className="st-bubble-detail__metric">
                <span className="st-bubble-detail__m-label">ارزش</span>
                <strong className="st-bubble-detail__m-val">
                  {formatFixed(activeSlice.valueMillionUsd ?? 0, 2)}{' '}
                  <span className="st-bubble-detail__m-unit">میلیون دلار</span>
                </strong>
              </div>
              <div className="st-bubble-detail__metric">
                <span className="st-bubble-detail__m-label">وزن</span>
                <strong className="st-bubble-detail__m-val">
                  {formatFixed(activeSlice.weightMillionTonnes ?? 0, 1)}{' '}
                  <span className="st-bubble-detail__m-unit">میلیون تن</span>
                </strong>
              </div>
            </div>
          </div>

          {activeSlice.hsCodes && activeSlice.hsCodes.length > 0 && (
            <div className="st-hs-box">
              <button
                ref={hsTriggerRef}
                type="button"
                className="st-hs-toggle"
                aria-expanded={hsOpen}
                onMouseEnter={openHs}
                onMouseLeave={scheduleCloseHs}
                onFocus={openHs}
                onBlur={scheduleCloseHs}
                onClick={() => setHsOpen((v) => !v)}
              >
                <span className="st-hs-toggle__title">
                  تعرفه‌های تحت پوشش
                  <span className="st-hs-toggle__count num">
                    ({formatNumber(activeSlice.hsCodes.length)})
                  </span>
                </span>
              </button>

              <AnchoredPopoverPortal
                anchorEl={hsTriggerRef.current}
                open={hsOpen}
                align="start"
                prefer="top"
                offset={8}
                matchMinWidth
                minWidth={300}
                interactive
                onMouseEnter={openHs}
                onMouseLeave={scheduleCloseHs}
              >
                <div className="st-hs-popover" role="region" aria-label="فهرست کدهای تعرفه">
                  <div className="st-hs-popover__head">
                    <span>
                      تعرفه‌های تحت پوشش ({formatNumber(activeSlice.hsCodes.length)})
                    </span>
                    <span className="st-hs-popover__prod">{activeSlice.label}</span>
                  </div>
                  <ul className="st-hs-list num">
                    {activeSlice.hsCodes.map((h) => (
                      <li key={`${h.code}-${h.name}`} className="st-hs-item">
                        <span className="st-hs-code">{h.code}</span>
                        <span className="st-hs-name">{h.name}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </AnchoredPopoverPortal>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function PortTypesSunburstCard() {
  const [hoverPort, setHoverPort] = useState<{
    id: string
    label: string
    pctLabel: string
    count: number
    color: string
  } | null>(null)
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null)

  const cx = 186
  const cy = 152
  const r0 = 46
  const r1 = 100
  const r2 = 106
  const r3 = 148

  const innerOtherStart = -28
  const innerOtherEnd = 28
  const outerWeights = [20, 15, 6.5, 5, 4.8, 4.7] // sums to 56 deg matching -28..28

  const outerArcs = useMemo(() => {
    let cursor = innerOtherStart
    return PORT_TYPES_SUMMARY.otherBreakdown.map((item, idx) => {
      const span = outerWeights[idx] ?? 5
      const startDeg = cursor
      const endDeg = cursor + span
      const midDeg = (startDeg + endDeg) / 2
      cursor = endDeg
      return { item, startDeg, endDeg, midDeg }
    })
  }, [])

  // Precompute evenly spaced label Y positions and leader line geometry
  const labelPositions = useMemo(() => {
    const rawYs = outerArcs.map((a) => cy + (r3 + 8) * Math.sin((a.midDeg * Math.PI) / 180))
    const adjusted = [...rawYs]
    const minGap = 25
    for (let i = 1; i < adjusted.length; i++) {
      if (adjusted[i] - adjusted[i - 1] < minGap) {
        adjusted[i] = adjusted[i - 1] + minGap
      }
    }
    const overflow = adjusted[adjusted.length - 1] - 266
    if (overflow > 0) {
      for (let i = 0; i < adjusted.length; i++) adjusted[i] -= overflow
    }
    const topOverflow = 34 - adjusted[0]
    if (topOverflow > 0) {
      for (let i = 0; i < adjusted.length; i++) adjusted[i] += topOverflow
    }
    const labelColX = cx + r3 + 38
    return outerArcs.map((a, idx) => {
      const startPt = polarPt(cx, cy, r3 + 1, a.midDeg)
      const elbowPt = polarPt(cx, cy, r3 + 15, a.midDeg)
      const labelY = adjusted[idx]
      const endX = labelColX - 6
      return {
        ...a,
        startPt,
        elbowPt,
        endX,
        labelX: labelColX,
        labelY,
      }
    })
  }, [outerArcs])

  return (
    <section
      className="ds-panel st-ports-card st-ports-card--wide"
      aria-label="انواع بنادر"
      onMouseLeave={() => {
        setHoverPort(null)
        setTipPos(null)
      }}
    >
      <header className="st-card-head">
        <div>
          <h3 className="st-card-title">انواع بنادر</h3>
          <p className="st-card-sub">توزیع بنادر ثبت‌شده بر اساس نوع، کشور و ناحیه بندری</p>
        </div>
      </header>

      <div className="st-ports-board">
        <div className="st-ports-stack num">
          <article className="st-ports-stat">
            <span>تعداد بنادر با ترافیک دریایی</span>
            <strong>
              <small>({PORT_TYPES_SUMMARY.portsWithTrafficPctLabel})</small>{' '}
              {formatNumber(PORT_TYPES_SUMMARY.portsWithTraffic)} /{' '}
              {formatNumber(PORT_TYPES_SUMMARY.totalPorts)}
            </strong>
          </article>
          <article className="st-ports-stat">
            <span>کشورهای دارای بندر</span>
            <strong>{formatNumber(PORT_TYPES_SUMMARY.distinctCountries)}</strong>
          </article>
          <article className="st-ports-stat">
            <span>تعداد نواحی متمایز بندری</span>
            <strong>{formatNumber(PORT_TYPES_SUMMARY.distinctZones)}</strong>
          </article>
        </div>

        <div className="st-ports-sunburst-wrap">
          <svg
            viewBox="0 0 580 304"
            className="st-ports-sunburst-svg"
            role="img"
            aria-label="نمودار توزیع انواع بنادر"
          >
            {/* Maritime 96% inner arc */}
            <path
              d={describeRingSlice(cx, cy, r0, r1, innerOtherEnd + 0.8, 360 + innerOtherStart - 0.8)}
              fill="#22273c"
              opacity={hoverPort && hoverPort.id !== 'maritime' ? 0.55 : 1}
              style={{ cursor: 'pointer', transition: 'opacity 280ms var(--ext-ease)' }}
              onMouseEnter={(e) => {
                setHoverPort({
                  id: 'maritime',
                  label: 'بندر دریایی',
                  pctLabel: formatPercent(PORT_TYPES_SUMMARY.maritimePct),
                  count: PORT_TYPES_SUMMARY.maritimeCount,
                  color: '#22273c',
                })
                setTipPos({ x: e.clientX, y: e.clientY })
              }}
              onMouseMove={(e) => setTipPos({ x: e.clientX, y: e.clientY })}
            />

            {/* Other 3.95% inner arc */}
            <path
              d={describeRingSlice(cx, cy, r0, r1, innerOtherStart, innerOtherEnd)}
              fill="#274be6"
              opacity={hoverPort && hoverPort.id !== 'other' ? 0.65 : 1}
              style={{ cursor: 'pointer', transition: 'opacity 280ms var(--ext-ease)' }}
              onMouseEnter={(e) => {
                setHoverPort({
                  id: 'other',
                  label: 'سایر انواع بنادر',
                  pctLabel: formatPercent(PORT_TYPES_SUMMARY.otherPct, 2),
                  count: PORT_TYPES_SUMMARY.totalPorts - PORT_TYPES_SUMMARY.maritimeCount,
                  color: '#274be6',
                })
                setTipPos({ x: e.clientX, y: e.clientY })
              }}
              onMouseMove={(e) => setTipPos({ x: e.clientX, y: e.clientY })}
            />

            {/* Outer 6 slices fanning out from Other */}
            {outerArcs.map(({ item, startDeg, endDeg }) => (
              <path
                key={item.id}
                d={describeRingSlice(cx, cy, r2, r3, startDeg, endDeg)}
                fill={item.color}
                opacity={hoverPort && hoverPort.id !== item.id ? 0.45 : 1}
                style={{ cursor: 'pointer', transition: 'opacity 280ms var(--ext-ease)' }}
                onMouseEnter={(e) => {
                  setHoverPort({
                    id: item.id,
                    label: item.label,
                    pctLabel: item.pctLabel,
                    count: item.count,
                    color: item.color,
                  })
                  setTipPos({ x: e.clientX, y: e.clientY })
                }}
                onMouseMove={(e) => setTipPos({ x: e.clientX, y: e.clientY })}
              />
            ))}

            {/* Center 100% */}
            <text x={cx} y={cy + 5} textAnchor="middle" className="st-ports-center-txt num">
              {formatPercent(100)}
            </text>

            {/* Inner label: بندر دریایی 96% */}
            <g pointerEvents="none">
              <text x={cx - 73} y={cy - 6} textAnchor="middle" className="st-ports-inner-label">
                بندر دریایی
              </text>
              <rect x={cx - 90} y={cy + 4} width={34} height={18} rx={4} fill="#ffffff" />
              <text x={cx - 73} y={cy + 17} textAnchor="middle" className="st-ports-inner-badge num">
                {formatPercent(PORT_TYPES_SUMMARY.maritimePct)}
              </text>
            </g>

            {/* Inner label: سایر 3.95% */}
            <g pointerEvents="none">
              <text x={cx + 73} y={cy - 6} textAnchor="middle" className="st-ports-inner-label">
                سایر
              </text>
              <rect x={cx + 52} y={cy + 4} width={42} height={18} rx={4} fill="#ffffff" />
              <text
                x={cx + 73}
                y={cy + 17}
                textAnchor="middle"
                className="st-ports-inner-badge is-blue num"
              >
                {formatPercent(PORT_TYPES_SUMMARY.otherPct, 2)}
              </text>
            </g>

            {/* Outer labels with leader lines (percentages shown only on hover tooltip) */}
            {labelPositions.map(({ item, startPt, elbowPt, endX, labelX, labelY }) => {
              const isLight = item.id === 'inland'
              const strokeColor = isLight ? '#9da6ea' : item.color
              const textColor = isLight ? '#6470d6' : item.color
              const isActive = hoverPort?.id === item.id
              const isDim = hoverPort !== null && !isActive
              return (
                <g
                  key={item.id}
                  opacity={isDim ? 0.45 : 1}
                  style={{ cursor: 'pointer', transition: 'opacity 280ms var(--ext-ease)' }}
                  onMouseEnter={(e) => {
                    setHoverPort({
                      id: item.id,
                      label: item.label,
                      pctLabel: item.pctLabel,
                      count: item.count,
                      color: item.color,
                    })
                    setTipPos({ x: e.clientX, y: e.clientY })
                  }}
                  onMouseMove={(e) => setTipPos({ x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => {
                    setHoverPort(null)
                    setTipPos(null)
                  }}
                >
                  <polyline
                    points={`${startPt.x.toFixed(1)},${startPt.y.toFixed(1)} ${elbowPt.x.toFixed(1)},${labelY.toFixed(1)} ${endX.toFixed(1)},${labelY.toFixed(1)}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isActive ? 1.6 : 1.1}
                    strokeOpacity={isActive ? 0.95 : 0.65}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ transition: 'stroke-width 240ms var(--ext-ease), stroke-opacity 280ms var(--ext-ease)' }}
                  />
                  <circle
                    cx={startPt.x}
                    cy={startPt.y}
                    r={isActive ? 2.6 : 1.9}
                    fill={strokeColor}
                    style={{ transition: 'r 240ms var(--ext-ease)' }}
                  />
                  <text
                    x={labelX}
                    y={labelY + 4}
                    textAnchor="start"
                    fill={textColor}
                    className="st-ports-out-label"
                  >
                    {item.label}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>

      {hoverPort && tipPos && (
        <CursorTooltipPortal x={tipPos.x} y={tipPos.y} offsetX={14} offsetY={-74}>
          <div className="trends-chart-tip chart-tip" role="tooltip">
            <p className="chart-tip__label">{hoverPort.label}</p>
            <ul className="chart-tip__list">
              <li>
                <span className="chart-tip__name">تعداد بندر</span>
                <span className="chart-tip__value num">{formatNumber(hoverPort.count)}</span>
              </li>
              <li>
                <span
                  className="chart-tip__ind chart-tip__ind--dot"
                  style={{ background: hoverPort.color }}
                  aria-hidden="true"
                />
                <span className="chart-tip__name">سهم</span>
                <span className="chart-tip__value num">{hoverPort.pctLabel}</span>
              </li>
            </ul>
          </div>
        </CursorTooltipPortal>
      )}
    </section>
  )
}

function AlternativeScenariosCard() {
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null)
  const slices = ALTERNATIVE_SCENARIOS.slices
  const hoverSlice = slices.find((s) => s.id === hoverId) ?? null
  const guideText = `${formatNumber(ALTERNATIVE_SCENARIOS.uniqueModes)} نوع مسیر یکتا · بیشینه ${formatNumber(ALTERNATIVE_SCENARIOS.maxPerTrade)} مسیر جایگزین برای هر تجارت`

  return (
    <section
      className="ds-panel st-scen-card"
      aria-label="سناریوهای بررسی‌شده برای تعیین مسیر جایگزین"
      onMouseLeave={() => {
        setHoverId(null)
        setTipPos(null)
      }}
    >
      <header className="st-scen-head">
        <div className="st-scen-head__titles">
          <h3 className="st-card-title">
            سناریوهای بررسی‌شده برای تعیین مسیر جایگزین
            <InfoGuideTip text={guideText} iconSize={14} />
          </h3>
          <p className="st-card-sub">توزیع مسیرها بر اساس سناریوهای جایگزین</p>
        </div>
      </header>

      <div className="st-scen-body">
        <div className="st-cp-kpi">
          <div className="st-cp-kpi__info">
            <span className="st-cp-kpi__label">مسیر ارزیابی‌شده</span>
          </div>
          <strong className="st-cp-kpi__val num">
            {formatNumber(ALTERNATIVE_SCENARIOS.totalScenarios)}
          </strong>
        </div>

        <div
          className="st-scen-bar"
          role="img"
          aria-label="نمودار توزیع درصدی سناریوهای مسیر جایگزین"
          onMouseLeave={() => {
            setHoverId(null)
            setTipPos(null)
          }}
        >
          {slices.map((sl, idx) => {
            const isHov = hoverId === sl.id
            const isDim = hoverId !== null && !isHov
            const isFirst = idx === 0
            const isLast = idx === slices.length - 1
            return (
              <div
                key={sl.id}
                className={`st-scen-bar__seg ${isFirst ? 'is-first' : ''} ${isLast ? 'is-last' : ''}`}
                style={{
                  flexGrow: sl.share,
                  flexBasis: 0,
                  backgroundColor: sl.color,
                  opacity: isDim ? 0.42 : 1,
                }}
                onMouseEnter={(e) => {
                  setHoverId(sl.id)
                  setTipPos({ x: e.clientX, y: e.clientY })
                }}
                onMouseMove={(e) => setTipPos({ x: e.clientX, y: e.clientY })}
              >
                {sl.share >= 15 && (
                  <span className="st-scen-bar__pct num">{formatPercent(sl.share)}</span>
                )}
              </div>
            )
          })}
        </div>

        <ul
          className="st-scen-grid"
          aria-label="سهم سناریوهای مسیر جایگزین"
          onMouseLeave={() => setHoverId(null)}
        >
          {slices.map((sl) => {
            const isHov = hoverId === sl.id
            const isDim = hoverId !== null && !isHov
            return (
              <li
                key={sl.id}
                className={`st-scen-item ${isHov ? 'is-hover' : ''}`}
                style={{ opacity: isDim ? 0.55 : 1, cursor: 'default' }}
                onMouseEnter={() => {
                  setHoverId(sl.id)
                  setTipPos(null)
                }}
              >
                <span className="st-scen-item__head">
                  <span
                    className="st-scen-item__dot"
                    style={{ backgroundColor: sl.color }}
                    aria-hidden="true"
                  />
                  <span className="st-scen-item__label">{sl.label}</span>
                </span>
                <strong className="st-scen-item__val num">{formatPercent(sl.share)}</strong>
              </li>
            )
          })}
        </ul>
      </div>

      {hoverSlice && tipPos && (
        <CursorTooltipPortal x={tipPos.x} y={tipPos.y} offsetX={14} offsetY={-74}>
          <div className="trends-chart-tip chart-tip" role="tooltip" dir="rtl">
            <p className="chart-tip__label">{hoverSlice.label}</p>
            <ul className="chart-tip__list">
              <li>
                <span
                  className="chart-tip__ind chart-tip__ind--dot"
                  style={{ background: hoverSlice.color }}
                  aria-hidden="true"
                />
                <span className="chart-tip__name">تعداد مسیر</span>
                <span className="chart-tip__value num">{formatNumber(hoverSlice.count)}</span>
              </li>
              <li>
                <span className="chart-tip__name">سهم از کل</span>
                <span className="chart-tip__value num">{formatPercent(hoverSlice.share)}</span>
              </li>
            </ul>
          </div>
        </CursorTooltipPortal>
      )}
    </section>
  )
}

export function StatisticalAnalysisView() {
  const [groupPeriod, setGroupPeriod] = useState<'all' | '2024' | '2023'>('all')
  const [cpHoverId, setCpHoverId] = useState<string | null>(null)
  const [prodMetric, setProdMetric] = useState<ProductionMetricId>('production')
  const [prodId, setProdId] = useState<string>('poultry')
  const [prodViewMode, setProdViewMode] = useState<'value' | 'yoy'>('value')
  const [prodHoverIdx, setProdHoverIdx] = useState<number | null>(null)
  const [prodWrapRef, prodW] = usePlotWidth(760)
  const prodGradId = useId()
  const prodNegGradId = useId()
  const prodAboveClipId = useId()
  const prodBelowClipId = useId()

  const sortedChokepoints = useMemo<ChokepointStatRow[]>(() => {
    return [...CHOKEPOINT_STATS].sort((a, b) => b.tradesCount - a.tradesCount)
  }, [])

  const maxTrades = Math.max(...CHOKEPOINT_STATS.map((c) => c.tradesCount))
  const maxVal = Math.max(...CHOKEPOINT_STATS.map((c) => c.valueBillionUsd))
  const maxWeight = Math.max(...CHOKEPOINT_STATS.map((c) => c.weightMillionTonnes))

  const availableProducts = useMemo(
    () => productsForMetric(prodMetric).map((p) => ({ value: p.id, label: p.nameFa, color: p.color })),
    [prodMetric],
  )

  const activeProdId = availableProducts.some((p) => p.value === prodId)
    ? prodId
    : (availableProducts[0]?.value ?? 'wheat')

  const activeProductMeta = availableProducts.find((p) => p.value === activeProdId)
  const activeProductName = activeProductMeta?.label ?? activeProdId
  const activeProductColor = activeProductMeta?.color ?? 'var(--brand-shades-600)'

  const prodComparison = useMemo(
    () => buildComparisonSeries('WLD', prodMetric, 'all'),
    [prodMetric],
  )

  const prodScaleDiv =
    prodMetric === 'production' || prodMetric === 'area_harvested' || prodMetric === 'livestock_count'
      ? 1000
      : 1

  const prodDisplayUnit =
    prodMetric === 'production'
      ? 'میلیون تن'
      : prodMetric === 'area_harvested'
        ? 'میلیون هکتار'
        : prodMetric === 'livestock_count'
          ? 'میلیون رأس'
          : prodComparison.metricMeta.unitLabel

  const prodYears = ALL_YEARS
  const prodRawValues = useMemo(
    () =>
      prodComparison.rows.map((r) => {
        const raw = r[activeProdId]
        if (raw === null || raw === undefined) return null
        return Math.round((raw / prodScaleDiv) * 10) / 10
      }),
    [activeProdId, prodComparison.rows, prodScaleDiv],
  )

  const prodYoyValues = useMemo(
    () =>
      prodComparison.yoyRows.map((r) => {
        const raw = r[activeProdId]
        return raw === null || raw === undefined ? null : raw
      }),
    [activeProdId, prodComparison.yoyRows],
  )

  const prodCountryCounts = useMemo(
    () => buildProducingCountryCounts(activeProdId),
    [activeProdId],
  )

  const monthlyComboData: ComboDatum[] = useMemo(
    () =>
      MONTHLY_TRADE_ACTIVITY.map((m) => ({
        key: m.key,
        axisLabel: toFaDigits(`${m.key.slice(2, 4)}/${m.key.slice(5, 7)}`),
        tipLabel: MONTHLY_FULL_LABELS[m.key] ?? m.labelFa,
        count: m.tradesCount,
        value: m.valueBillionUsd,
        weight: m.weightMillionTonnes,
        incomplete: m.incomplete,
      })),
    [],
  )

  const annualComboData: ComboDatum[] = useMemo(
    () =>
      ANNUAL_GLOBAL_TRADE.map((a) => ({
        key: String(a.year),
        axisLabel: a.labelFa,
        tipLabel: `سال ${a.labelFa}`,
        count: a.tradesCount,
        value: a.valueBillionUsd,
        weight: a.weightMillionTonnes,
      })),
    [],
  )

  // Production history SVG geometry & smooth spline scales
  const ph = 272
  const pPadL = 74
  const pPadR = 74
  const pPadT = 18
  const pPadB = 34
  const pPlotW = Math.max(160, prodW - pPadL - pPadR)
  const pPlotH = ph - pPadT - pPadB

  const activePrimarySeries: (number | null)[] =
    prodViewMode === 'yoy' ? prodYoyValues : prodRawValues
  const validPrimaryNums = activePrimarySeries.filter((v): v is number => v !== null)

  const primaryScale =
    prodViewMode === 'yoy'
      ? niceScaleTicks(
          Math.min(-1, ...(validPrimaryNums.length ? validPrimaryNums : [0])),
          Math.max(2, ...(validPrimaryNums.length ? validPrimaryNums : [5])),
          4,
          true,
        )
      : niceScaleTicks(0, Math.max(1, ...(validPrimaryNums.length ? validPrimaryNums : [10])) * 1.08, 4, true)

  const countryScale = niceScaleTicks(
    0,
    Math.max(10, ...prodCountryCounts) * 1.12,
    Math.max(1, primaryScale.ticks.length - 1),
    true,
  )

  const pxAt = (i: number) => pPadL + (i / Math.max(1, prodYears.length - 1)) * pPlotW
  const pyPrimary = (v: number) => {
    const span = Math.max(1e-6, primaryScale.max - primaryScale.min)
    return pPadT + pPlotH - ((v - primaryScale.min) / span) * pPlotH
  }
  const pyCnt = (c: number) => {
    const span = Math.max(1e-6, countryScale.max - countryScale.min)
    return pPadT + pPlotH - ((c - countryScale.min) / span) * pPlotH
  }

  const primaryChartPoints: ChartPoint[] = activePrimarySeries
    .map((v, i) => (v !== null ? { x: pxAt(i), y: pyPrimary(v) } : null))
    .filter((pt): pt is ChartPoint => pt !== null)

  const countryChartPoints: ChartPoint[] = prodCountryCounts.map((c, i) => ({
    x: pxAt(i),
    y: pyCnt(c),
  }))

  const primaryLinePath = buildSmoothCurvePath(primaryChartPoints, 0.18)
  const countryLinePath = buildSmoothCurvePath(countryChartPoints, 0.18)
  const yBaseline = prodViewMode === 'yoy' ? pyPrimary(0) : pPadT + pPlotH
  const primaryAreaPath =
    primaryChartPoints.length >= 2
      ? `${primaryLinePath} L ${primaryChartPoints[primaryChartPoints.length - 1].x.toFixed(1)} ${yBaseline.toFixed(1)} L ${primaryChartPoints[0].x.toFixed(1)} ${yBaseline.toFixed(1)} Z`
      : ''

  return (
    <div className="st-wrap">
      {/* 1. Trade Trends (Merged Monthly + Annual) */}
      <section className="st-section" aria-label="روندهای ماهانه و سالانه تجارت">
        <MergedTradeTrendsChart
          monthlyData={monthlyComboData}
          annualData={annualComboData}
        />
      </section>

      {/* 2. Commodity Mix Side-by-Side */}
      <section className="st-section" aria-label="ترکیب کالاها و گروه‌های کالایی">
        <div className="st-mix-split">
          <CommoditiesSemiDonutCard
            slices={COMMODITIES_14_SHARES}
            totalCount={COMMODITIES_14_TOTAL}
          />

          <CommodityGroupsBubbleCard
            slices={COMMODITY_GROUPS_18_SHARES[groupPeriod] ?? COMMODITY_GROUPS_18_SHARES.all}
            period={groupPeriod}
            onPeriodChange={setGroupPeriod}
          />
        </div>
      </section>

      {/* 3. Chokepoints, Alternative Scenarios & Ports */}
      <section className="st-section" aria-label="گلوگاه‌های حیاتی، سناریوهای مسیر و بنادر">
        {/* Chokepoints Multi-Metric Matrix */}
        <article className="ds-panel st-cp-panel">
          <header className="st-card-head">
            <div>
              <h3 className="st-card-title">تجارت‌های عبوری از ۱۱ گلوگاه حیاتی</h3>
              <p className="st-card-sub">
                مقایسه تعداد تجارت، ارزش کل و وزن کل عبوری · مرتب‌شده بر اساس بیشترین تعداد تجارت
              </p>
            </div>
          </header>

          <div className="st-cp-kpis num">
            <div className="st-cp-kpi">
              <div className="st-cp-kpi__info">
                <span className="st-cp-kpi__label">تجارت‌های دارای مسیر مشخص</span>
                <span className="st-cp-kpi__chip">
                  {formatPercent(CHOKEPOINT_STATS_SUMMARY.eligiblePct)} از کل
                </span>
              </div>
              <div className="st-cp-kpi__figures">
                <strong className="st-cp-kpi__val">
                  {formatNumber(CHOKEPOINT_STATS_SUMMARY.eligibleCount)}
                </strong>
                <span className="st-cp-kpi__denom">
                  / {formatNumber(CHOKEPOINT_STATS_SUMMARY.totalTradesBase)} تجارت
                </span>
              </div>
            </div>
            <div className="st-cp-kpi">
              <div className="st-cp-kpi__info">
                <span className="st-cp-kpi__label">تجارت‌های عبوری از گلوگاه</span>
                <span className="st-cp-kpi__chip">
                  {formatPercent(CHOKEPOINT_STATS_SUMMARY.calculatedPct)} از کل
                </span>
              </div>
              <div className="st-cp-kpi__figures">
                <strong className="st-cp-kpi__val">
                  {formatNumber(CHOKEPOINT_STATS_SUMMARY.calculatedCount)}
                </strong>
                <span className="st-cp-kpi__denom">
                  / {formatNumber(CHOKEPOINT_STATS_SUMMARY.totalTradesBase)} تجارت
                </span>
              </div>
            </div>
          </div>

            <div className="st-cp-table-wrap">
              <table className="st-cp-table">
                <thead>
                  <tr>
                    <th>گلوگاه</th>
                    <th>تعداد تجارت ثبت‌شده</th>
                    <th>مجموع ارزش (میلیارد دلار)</th>
                    <th>مجموع وزن (میلیون تن)</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedChokepoints.map((cp) => (
                    <tr
                      key={cp.id}
                      className={cpHoverId === cp.id ? 'is-hover' : ''}
                      onMouseEnter={() => setCpHoverId(cp.id)}
                      onMouseLeave={() => setCpHoverId(null)}
                    >
                      <td className="st-cp-name">{cp.name}</td>
                      <td>
                        <div className="st-metric-bar">
                          <span className="st-metric-bar__val num">{formatNumber(cp.tradesCount)}</span>
                          <span className="st-metric-bar__track">
                            <span
                              className="st-metric-bar__fill is-count"
                              style={{ width: `${(cp.tradesCount / maxTrades) * 100}%` }}
                            />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="st-metric-bar">
                          <span className="st-metric-bar__val num">{formatFixed(cp.valueBillionUsd, 2)}</span>
                          <span className="st-metric-bar__track">
                            <span
                              className="st-metric-bar__fill is-value"
                              style={{ width: `${(cp.valueBillionUsd / maxVal) * 100}%` }}
                            />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="st-metric-bar">
                          <span className="st-metric-bar__val num">{formatFixed(cp.weightMillionTonnes, 2)}</span>
                          <span className="st-metric-bar__track">
                            <span
                              className="st-metric-bar__fill is-weight"
                              style={{ width: `${(cp.weightMillionTonnes / maxWeight) * 100}%` }}
                            />
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="st-card-foot st-card-foot--split">
              <p className="st-card-foot__note">
                محاسبه بر مبنای تجارت‌های دارای ارزش و وزن؛ هر تجارت ممکن است از چند گلوگاه عبور کند.
              </p>
              <Link to="/trade/routes" className="ds-btn ds-btn--outline">
                مشاهده روی نقشه مسیرها
                <ArrowLeft size={14} aria-hidden="true" />
              </Link>
            </footer>
          </article>

          {/* Alternative Scenarios & Port Types Side-by-Side */}
          <div className="st-cp-split">
            <AlternativeScenariosCard />
            <PortTypesSunburstCard />
          </div>
        </section>

      {/* 4. Historical Production (1961 - 2024) */}
      <section className="st-section" aria-label="روند تاریخی تولید جهانی">
          <article className="ds-panel st-prod-card">
            <header className="st-card-head">
              <div>
                <h3 className="st-card-title">
                  روند تاریخی تولید جهانی ({activeProductName})
                </h3>
                <p className="st-card-sub num">
                  {activeProductName} ·{' '}
                  {prodViewMode === 'yoy'
                    ? 'رشد سالانه (درصد)'
                    : `${prodComparison.metricMeta.label} (${prodDisplayUnit})`}{' '}
                  · {toFaDigits('1961')} تا {toFaDigits('2024')}
                </p>
              </div>
              <div className="st-prod-controls">
                <Select
                  label="شاخص"
                  value={prodMetric}
                  searchable={false}
                  options={COMPARE_METRICS.map((m) => ({ value: m.id, label: m.label }))}
                  onChange={(v) => {
                    const nextMetric = v as ProductionMetricId
                    setProdMetric(nextMetric)
                    const allowed = productsForMetric(nextMetric)
                    if (!allowed.some((p) => p.id === activeProdId)) {
                      setProdId(allowed[0]?.id ?? 'wheat')
                    }
                    setProdHoverIdx(null)
                  }}
                />
                <Select
                  label="محصول"
                  value={activeProdId}
                  searchable={false}
                  options={availableProducts}
                  onChange={(v) => {
                    setProdId(v)
                    setProdHoverIdx(null)
                  }}
                />
                <div className="st-seg" role="tablist" aria-label="نحوه نمایش شاخص تولید">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={prodViewMode === 'value'}
                    aria-pressed={prodViewMode === 'value'}
                    onClick={() => {
                      setProdViewMode('value')
                      setProdHoverIdx(null)
                    }}
                  >
                    مقدار شاخص
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={prodViewMode === 'yoy'}
                    aria-pressed={prodViewMode === 'yoy'}
                    onClick={() => {
                      setProdViewMode('yoy')
                      setProdHoverIdx(null)
                    }}
                  >
                    رشد سالانه
                  </button>
                </div>
              </div>
            </header>

            <div ref={prodWrapRef} className="st-plot-wrap" onMouseLeave={() => setProdHoverIdx(null)}>
              <svg viewBox={`0 0 ${prodW} ${ph}`} width="100%" height={ph} className="st-svg">
                <defs>
                  <linearGradient id={prodGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={activeProductColor} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={activeProductColor} stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id={prodNegGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--raw-red-500)" stopOpacity="0.03" />
                    <stop offset="100%" stopColor="var(--raw-red-500)" stopOpacity="0.22" />
                  </linearGradient>
                  <clipPath id={prodAboveClipId}>
                    <rect
                      x={pPadL}
                      y={pPadT - 6}
                      width={pPlotW}
                      height={Math.max(0, yBaseline - (pPadT - 6))}
                    />
                  </clipPath>
                  <clipPath id={prodBelowClipId}>
                    <rect
                      x={pPadL}
                      y={yBaseline}
                      width={pPlotW}
                      height={Math.max(0, pPadT + pPlotH - yBaseline + 6)}
                    />
                  </clipPath>
                </defs>

                {/* Vertical Axis Titles beside Left and Right Axes */}
                <text
                  x={14}
                  y={pPadT + pPlotH / 2}
                  transform={`rotate(-90 14 ${pPadT + pPlotH / 2})`}
                  textAnchor="middle"
                  className="st-axis-cap"
                >
                  {prodViewMode === 'yoy' ? 'رشد سالانه (٪)' : prodDisplayUnit}
                </text>
                <text
                  x={prodW - 14}
                  y={pPadT + pPlotH / 2}
                  transform={`rotate(-90 ${prodW - 14} ${pPadT + pPlotH / 2})`}
                  textAnchor="middle"
                  className="st-axis-cap"
                >
                  تعداد کشورهای تولیدکننده
                </text>

                {/* Primary & Secondary Horizontal Gridlines & Axis Ticks */}
                {primaryScale.ticks.map((tickVal, idx) => {
                  const y = pyPrimary(tickVal)
                  const isZero = prodViewMode === 'yoy' && Math.abs(tickVal) < 1e-6
                  const rightTick =
                    countryScale.min +
                    (idx / Math.max(1, primaryScale.ticks.length - 1)) *
                      (countryScale.max - countryScale.min)
                  return (
                    <g key={tickVal}>
                      <line
                        x1={pPadL}
                        y1={y}
                        x2={prodW - pPadR}
                        y2={y}
                        stroke={isZero ? 'var(--color-unofficial-border-3)' : 'var(--color-border)'}
                        strokeDasharray={isZero || idx === 0 ? undefined : '2 4'}
                        strokeWidth={isZero ? 1.25 : 1}
                      />
                      <text x={pPadL - 10} y={y + 3.5} className="st-axis-text" textAnchor="end">
                        {prodViewMode === 'yoy'
                          ? `${tickVal < 0 ? '−' : ''}${formatNumber(Math.abs(tickVal))}٪`
                          : formatNumber(Math.round(tickVal))}
                      </text>
                      <text x={prodW - pPadR + 10} y={y + 3.5} className="st-axis-text" textAnchor="start">
                        {formatNumber(Math.round(rightTick))}
                      </text>
                    </g>
                  )
                })}

                {/* Secondary Curve: Producing Country Count */}
                {countryLinePath && (
                  <path
                    d={countryLinePath}
                    fill="none"
                    stroke="var(--raw-slate-400)"
                    strokeWidth="1.65"
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                  />
                )}

                {/* Primary Smooth Area & Curve */}
                {prodViewMode === 'yoy' ? (
                  <>
                    {primaryAreaPath && (
                      <>
                        <path
                          d={primaryAreaPath}
                          fill={`url(#${prodGradId})`}
                          clipPath={`url(#${prodAboveClipId})`}
                        />
                        <path
                          d={primaryAreaPath}
                          fill={`url(#${prodNegGradId})`}
                          clipPath={`url(#${prodBelowClipId})`}
                        />
                      </>
                    )}
                    {primaryLinePath && (
                      <>
                        <path
                          d={primaryLinePath}
                          fill="none"
                          stroke={activeProductColor}
                          strokeWidth="2.3"
                          strokeLinecap="round"
                          clipPath={`url(#${prodAboveClipId})`}
                        />
                        <path
                          d={primaryLinePath}
                          fill="none"
                          stroke="var(--raw-red-600)"
                          strokeWidth="2.3"
                          strokeLinecap="round"
                          clipPath={`url(#${prodBelowClipId})`}
                        />
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {primaryAreaPath && <path d={primaryAreaPath} fill={`url(#${prodGradId})`} />}
                    {primaryLinePath && (
                      <path
                        d={primaryLinePath}
                        fill="none"
                        stroke={activeProductColor}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    )}
                  </>
                )}

                {/* Hover Vertical Guide & Highlighted Points */}
                {prodHoverIdx !== null && (() => {
                  const val = activePrimarySeries[prodHoverIdx]
                  const cnt = prodCountryCounts[prodHoverIdx]
                  const cx = pxAt(prodHoverIdx)
                  const isNeg = prodViewMode === 'yoy' && val !== null && val < 0
                  const dotColor = isNeg ? 'var(--raw-red-600)' : activeProductColor
                  return (
                    <>
                      <line
                        x1={cx}
                        y1={pPadT}
                        x2={cx}
                        y2={pPadT + pPlotH}
                        stroke={isNeg ? 'var(--raw-red-300)' : activeProductColor}
                        strokeOpacity={isNeg ? 1 : 0.45}
                        strokeDasharray="3 3"
                        strokeWidth="1.2"
                      />
                      <circle
                        cx={cx}
                        cy={pyCnt(cnt)}
                        r={4}
                        fill="var(--raw-slate-500)"
                        stroke="var(--color-card)"
                        strokeWidth="1.6"
                      />
                      {val !== null && (
                        <circle
                          cx={cx}
                          cy={pyPrimary(val)}
                          r={5}
                          fill={dotColor}
                          stroke="var(--color-card)"
                          strokeWidth="2.2"
                        />
                      )}
                    </>
                  )
                })()}

                {/* X-Axis Year Labels & Hit Targets */}
                {prodYears.map((yr, i) => {
                  const showTick = yr === 1961 || yr === 2024 || (yr >= 1964 && yr <= 2021 && (yr - 1961) % 3 === 0 && (prodW >= 880 || (yr - 1961) % 6 === 0))
                  const isActive = prodHoverIdx === i
                  const slot = pPlotW / prodYears.length
                  return (
                    <g key={yr}>
                      {showTick && (
                        <text
                          x={pxAt(i)}
                          y={ph - 10}
                          textAnchor="middle"
                          className={`st-axis-text ${isActive ? 'is-active' : ''}`}
                        >
                          {toFaDigits(String(yr))}
                        </text>
                      )}
                      <rect
                        x={pxAt(i) - slot / 2}
                        y={pPadT}
                        width={Math.max(4, slot)}
                        height={pPlotH}
                        fill="transparent"
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setProdHoverIdx(i)}
                      />
                    </g>
                  )
                })}
              </svg>

              {prodHoverIdx !== null && (() => {
                const rect = prodWrapRef.current?.getBoundingClientRect()
                if (!rect) return null
                const yr = prodYears[prodHoverIdx]
                const primaryVal = activePrimarySeries[prodHoverIdx]
                const cntVal = prodCountryCounts[prodHoverIdx]
                const anchorY = primaryVal !== null ? pyPrimary(primaryVal) : pyCnt(cntVal)
                const isNeg = prodViewMode === 'yoy' && primaryVal !== null && primaryVal < 0
                return (
                  <CursorTooltipPortal
                    x={rect.left + pxAt(prodHoverIdx)}
                    y={rect.top + anchorY}
                    offsetX={14}
                    offsetY={-88}
                  >
                    <div className="trends-chart-tip chart-tip" role="tooltip" dir="rtl">
                      <p className="chart-tip__label num">سال {toFaDigits(String(yr))}</p>
                      <ul className="chart-tip__list">
                        <li>
                          <span
                            className="chart-tip__ind chart-tip__ind--dot"
                            style={{ background: isNeg ? 'var(--raw-red-600)' : activeProductColor }}
                            aria-hidden="true"
                          />
                          <span className="chart-tip__name">
                            {prodViewMode === 'yoy' ? 'رشد سالانه' : prodComparison.metricMeta.label}
                          </span>
                          <span className="chart-tip__value num">
                            {primaryVal === null
                              ? '—'
                              : prodViewMode === 'yoy'
                                ? `${primaryVal > 0 ? '+' : primaryVal < 0 ? '−' : ''}${formatFixed(Math.abs(primaryVal), 1)}٪`
                                : `${formatFixed(primaryVal, prodDisplayUnit.includes('کیلوگرم') ? 0 : 1)} ${prodDisplayUnit}`}
                          </span>
                        </li>
                        <li>
                          <span
                            className="chart-tip__ind chart-tip__ind--dot"
                            style={{ background: 'var(--raw-slate-400)' }}
                            aria-hidden="true"
                          />
                          <span className="chart-tip__name">تعداد کشورهای تولیدکننده</span>
                          <span className="chart-tip__value num">{formatNumber(cntVal)} کشور</span>
                        </li>
                      </ul>
                    </div>
                  </CursorTooltipPortal>
                )
              })()}
            </div>

            <div className="st-legend-inline" aria-hidden="true">
              <span className="st-leg-item">
                <span className="st-leg-swatch st-leg-swatch--blue" style={{ background: activeProductColor }} />
                {activeProductName} —{' '}
                {prodViewMode === 'yoy'
                  ? 'رشد سالانه (٪)'
                  : `${prodComparison.metricMeta.label} (${prodDisplayUnit})`}
              </span>
              <span className="st-leg-item">
                <span className="st-leg-swatch st-leg-swatch--dashed" />
                تعداد کشورهای تولیدکننده
              </span>
            </div>

            <footer className="st-card-foot st-card-foot--actions">
              <Link to="/trade/compare" className="ds-btn ds-btn--outline">
                مقایسه پیشرفته محصولات
                <ArrowLeft size={14} aria-hidden="true" />
              </Link>
            </footer>
          </article>
      </section>
    </div>
  )
}
