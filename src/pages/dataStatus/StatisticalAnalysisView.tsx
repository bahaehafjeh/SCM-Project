import { useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownUp, ArrowLeft, Compass, Layers, PieChart, Route, TrendingUp } from 'lucide-react'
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
  PRODUCTION_HISTORY_SERIES,
} from '../../data/dataStatus'
import type { ChokepointStatRow, ShareSlice } from '../../data/dataStatus'
import { AnchoredPopoverPortal, CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { InfoGuideTip } from '../../components/ui/InfoGuideTip'
import { Select } from '../../components/ui/Select'
import { usePlotWidth } from '../trends/TrendsCharts'
import { formatFixed, formatNumber, formatPercent } from '../../lib/format'

type TopicId = 'all' | 'trends' | 'mix' | 'chokepoints' | 'production'
type ChokepointSortKey = 'tradesCount' | 'valueBillionUsd' | 'weightMillionTonnes'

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

      <div className="st-legend-inline" aria-hidden="true">
        <span className="st-leg-item">
          <span className="st-leg-swatch st-leg-swatch--bar" />
          تعداد تجارت (ستون‌ها)
        </span>
        <span className="st-leg-item">
          <span className="st-leg-swatch st-leg-swatch--blue" />
          ارزش (میلیارد دلار · محور راست)
        </span>
        <span className="st-leg-item">
          <span className="st-leg-swatch st-leg-swatch--orange" />
          وزن (میلیون تن · محور چپ)
        </span>
      </div>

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
            const showBarCount = slotW >= 44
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
                {showBarCount && bh >= 24 && (
                  <text
                    x={cx}
                    y={padT + plotH - 9}
                    textAnchor="middle"
                    className={`st-bar-count ${isActive ? 'is-active' : ''}`}
                  >
                    {formatNumber(Math.round(d.count / 1000))} هزار
                  </text>
                )}
              </g>
            )
          })}

          <polyline
            points={weightPts}
            fill="none"
            stroke="var(--raw-orange-500)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={valPts}
            fill="none"
            stroke="var(--brand-shades-600)"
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
                  fill={isActive ? 'var(--raw-orange-500)' : 'var(--color-card)'}
                  stroke="var(--raw-orange-500)"
                  strokeWidth="1.8"
                />
                <circle
                  cx={cx}
                  cy={yVal(d.value)}
                  r={isActive ? 4.8 : 3}
                  fill={isActive ? 'var(--brand-shades-600)' : 'var(--color-card)'}
                  stroke="var(--brand-shades-600)"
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
                    <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: '#94a3b8' }} aria-hidden="true" />
                    <span className="chart-tip__name">تعداد تجارت</span>
                    <span className="chart-tip__value num">{formatNumber(item.count)}</span>
                  </li>
                  <li>
                    <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: 'var(--brand-shades-600)' }} aria-hidden="true" />
                    <span className="chart-tip__name">ارزش</span>
                    <span className="chart-tip__value num">{formatFixed(item.value, 1)} میلیارد دلار</span>
                  </li>
                  <li>
                    <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: 'var(--raw-orange-500)' }} aria-hidden="true" />
                    <span className="chart-tip__name">وزن</span>
                    <span className="chart-tip__value num">{formatNumber(item.weight)} میلیون تن</span>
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

function CleanDonutPanel({
  title,
  subtitle,
  centerValue,
  centerLabel,
  slices,
  actions,
  maxVisible = 8,
  otherTitle = 'سایر موارد',
  footNote,
}: {
  title: string
  subtitle: string
  centerValue: string
  centerLabel: string
  slices: ShareSlice[]
  actions?: React.ReactNode
  maxVisible?: number
  otherTitle?: string
  footNote?: string
}) {
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const otherRowRef = useRef<HTMLLIElement>(null)
  const rowWrapRef = useRef<HTMLDivElement>(null)
  const maskId = useId()

  const visible = slices.slice(0, maxVisible)
  const hidden = slices.slice(maxVisible)
  const hiddenShare = hidden.reduce((s, x) => s + x.share, 0)
  const hiddenCount = hidden.reduce((s, x) => s + x.count, 0)

  const displaySlices = [
    ...visible,
    ...(hidden.length > 0
      ? [
          {
            id: '__other__',
            label: `سایر (${formatNumber(hidden.length)})`,
            share: Math.round(hiddenShare * 10) / 10,
            count: hiddenCount,
            color: '#94a3b8',
          },
        ]
      : []),
  ]

  const totalShare = displaySlices.reduce((s, x) => s + x.share, 0) || 100
  const activeSlice = displaySlices.find((s) => s.id === hoverKey) ?? null

  const r = 45
  const circ = 2 * Math.PI * r
  let acc = 0

  return (
    <section
      className="ds-panel st-donut-card"
      aria-label={title}
      onMouseLeave={() => setHoverKey(null)}
    >
      <header className="st-card-head">
        <div>
          <h3 className="st-card-title">{title}</h3>
          <p className="st-card-sub">{subtitle}</p>
        </div>
        {actions && <div className="st-card-actions">{actions}</div>}
      </header>

      <div ref={rowWrapRef} className="st-donut-body">
        <div className="st-donut-svg-wrap">
          <svg viewBox="0 0 124 124" width="144" height="144" role="img" aria-label={title}>
            <defs>
              <mask id={maskId}>
                <circle
                  cx="62"
                  cy="62"
                  r={r}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="26"
                  strokeDasharray={circ}
                  transform="rotate(-90 62 62)"
                />
              </mask>
            </defs>
            <g mask={`url(#${maskId})`}>
              {displaySlices.map((sl) => {
                const len = (sl.share / totalShare) * circ
                const dashArray = `${Math.max(0, len - 1.5)} ${circ}`
                const dashOffset = -acc
                acc += len
                const isHov = hoverKey === sl.id
                const isDim = hoverKey !== null && !isHov
                return (
                  <circle
                    key={sl.id}
                    cx="62"
                    cy="62"
                    r={r}
                    fill="none"
                    stroke={sl.color}
                    strokeWidth={isHov ? 16 : 13.5}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    opacity={isDim ? 0.4 : 1}
                    transform="rotate(-90 62 62)"
                    style={{ cursor: 'pointer', transition: 'opacity 160ms ease, stroke-width 160ms ease' }}
                    onMouseEnter={() => setHoverKey(sl.id)}
                  />
                )
              })}
            </g>
            <text x="62" y="58" textAnchor="middle" className="st-donut-center-val num">
              {activeSlice ? formatPercent(activeSlice.share) : centerValue}
            </text>
            <text x="62" y="74" textAnchor="middle" className="st-donut-center-sub">
              {activeSlice ? activeSlice.label : centerLabel}
            </text>
          </svg>
        </div>

        <ul className="st-legend-list" aria-label="سهم اقلام">
          {displaySlices.map((sl) => {
            const isHov = hoverKey === sl.id
            return (
              <li
                key={sl.id}
                ref={sl.id === '__other__' ? otherRowRef : undefined}
                className={`st-legend-row ${isHov ? 'is-hover' : ''}`}
                onMouseEnter={() => setHoverKey(sl.id)}
              >
                <span className="st-legend-dot" style={{ background: sl.color }} aria-hidden="true" />
                <span className="st-legend-name">{sl.label}</span>
                <span className="st-legend-share num">{formatPercent(sl.share)}</span>
              </li>
            )
          })}
        </ul>

        <AnchoredPopoverPortal
          anchorEl={otherRowRef.current ?? rowWrapRef.current}
          open={hoverKey === '__other__' && hidden.length > 0}
          prefer="top"
          align="end"
          offset={8}
          interactive={false}
        >
          <div className="routes-other-pop chart-tip" role="tooltip">
            <p className="chart-tip__label">
              {otherTitle} ({formatNumber(hidden.length)})
            </p>
            <ul className="chart-tip__list">
              {hidden.map((item) => (
                <li key={item.id}>
                  <span className="chart-tip__name">{item.label}</span>
                  <span className="chart-tip__value num">{formatPercent(item.share)}</span>
                </li>
              ))}
            </ul>
          </div>
        </AnchoredPopoverPortal>
      </div>

      {footNote && <p className="st-card-foot">{footNote}</p>}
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

function CommodityGroupsDonutCard({
  slices,
  period,
  onPeriodChange,
}: {
  slices: ShareSlice[]
  period: 'all' | '2024' | '2023'
  onPeriodChange: (next: 'all' | '2024' | '2023') => void
}) {
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null)

  const orderedSlices = useMemo(() => {
    const soy = slices.find((s) => s.id === 'soy-oil')
    if (!soy) return slices
    const rest = slices.filter((s) => s.id !== 'soy-oil')
    const insertAt = Math.min(rest.length, 6)
    return [...rest.slice(0, insertAt), soy, ...rest.slice(insertAt)]
  }, [slices])

  const arcs = useMemo(() => {
    const total = orderedSlices.reduce((sum, s) => sum + s.share, 0) || 100
    let cursor = -90
    return orderedSlices.map((sl) => {
      const span = (sl.share / total) * 360
      const startDeg = cursor + 0.6
      const endDeg = cursor + span - 0.6
      cursor += span
      return { slice: sl, startDeg, endDeg }
    })
  }, [orderedSlices])

  const hoverArc = arcs.find((a) => a.slice.id === hoverId) ?? null
  const cx = 190
  const cy = 190
  const rIn = 84
  const rOut = 166
  const rOutHover = 178

  return (
    <section
      className="ds-panel st-donut-card st-cg-card"
      aria-label="سهم هر گروه کالاهای اساسی از کل تجارت‌های جهانی ثبت‌شده"
      onMouseLeave={() => {
        setHoverId(null)
        setTipPos(null)
      }}
    >
      <header className="st-card-head">
        <div>
          <h3 className="st-card-title">
            سهم هر گروه کالاهای اساسی از کل تجارت‌های جهانی ثبت‌شده (۱۹۶۱–۲۰۲۴)
          </h3>
        </div>
      </header>

      <div className="st-cg-filter-row">
        <div className="st-cg-filter-field">
          <Select
            label="دوره"
            value={period}
            searchable={false}
            options={[
              { value: 'all', label: 'همه دوره‌ها' },
              { value: '2024', label: 'سال ۲۰۲۴' },
              { value: '2023', label: 'سال ۲۰۲۳' },
            ]}
            onChange={(v) => onPeriodChange(v as 'all' | '2024' | '2023')}
          />
        </div>
      </div>

      <div className="st-cg-stage">
        <div className="st-cg-svg-wrap">
          <svg
            viewBox="0 0 380 380"
            className="st-cg-svg"
            role="img"
            aria-label="نمودار دونات سهم هر گروه کالاهای اساسی"
          >
            {arcs.map(({ slice, startDeg, endDeg }) => {
              const isHighlighted = hoverId === slice.id
              const isDim = hoverId !== null && hoverId !== slice.id
              const d = describeRingSlice(
                cx,
                cy,
                rIn,
                isHighlighted ? rOutHover : rOut,
                startDeg,
                endDeg,
              )
              return (
                <path
                  key={slice.id}
                  d={d}
                  fill={slice.color}
                  opacity={isDim ? 0.55 : 1}
                  style={{ cursor: 'pointer', transition: 'opacity 150ms ease' }}
                  onMouseEnter={(e) => {
                    setHoverId(slice.id)
                    setTipPos({ x: e.clientX, y: e.clientY })
                  }}
                  onMouseMove={(e) => setTipPos({ x: e.clientX, y: e.clientY })}
                />
              )
            })}
          </svg>
        </div>

        {hoverArc && tipPos && (
          <CursorTooltipPortal x={tipPos.x} y={tipPos.y} offsetX={16} offsetY={-110}>
            <div className="trends-chart-tip chart-tip st-cg-tip-card" role="tooltip" dir="rtl">
              <p className="chart-tip__label">
                <span
                  className="chart-tip__ind chart-tip__ind--dot"
                  style={{ background: hoverArc.slice.color }}
                  aria-hidden="true"
                />
                {hoverArc.slice.label}
              </p>
              <ul className="chart-tip__list">
                <li>
                  <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: hoverArc.slice.color }} aria-hidden="true" />
                  <span className="chart-tip__name">تعداد تجارت‌های ثبت‌شده</span>
                  <span className="chart-tip__value num">
                    {formatNumber(hoverArc.slice.count)} ({formatPercent(hoverArc.slice.share)})
                  </span>
                </li>
                <li>
                  <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: 'var(--brand-shades-600)' }} aria-hidden="true" />
                  <span className="chart-tip__name">مجموع ارزش تجارت‌شده</span>
                  <span className="chart-tip__value num">
                    {formatFixed(hoverArc.slice.valueMillionUsd ?? 0, 2)} میلیون دلار
                  </span>
                </li>
                <li>
                  <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: 'var(--raw-orange-500)' }} aria-hidden="true" />
                  <span className="chart-tip__name">مجموع وزن محموله</span>
                  <span className="chart-tip__value num">
                    {formatFixed(hoverArc.slice.weightMillionTonnes ?? 0, 2)} میلیون تن
                  </span>
                </li>
              </ul>
            </div>
          </CursorTooltipPortal>
        )}
      </div>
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

  const cx = 190
  const cy = 160
  const r0 = 48
  const r1 = 104
  const r2 = 110
  const r3 = 154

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

  // Precompute evenly spaced label Y positions while hugging outer arc heights
  const labelPositions = useMemo(() => {
    const rawYs = outerArcs.map((a) => cy + (r3 + 4) * Math.sin((a.midDeg * Math.PI) / 180))
    const adjusted = [...rawYs]
    const minGap = 25
    for (let i = 1; i < adjusted.length; i++) {
      if (adjusted[i] - adjusted[i - 1] < minGap) {
        adjusted[i] = adjusted[i - 1] + minGap
      }
    }
    const overflow = adjusted[adjusted.length - 1] - 282
    if (overflow > 0) {
      for (let i = 0; i < adjusted.length; i++) adjusted[i] -= overflow
    }
    return outerArcs.map((a, idx) => {
      const anchorPt = polarPt(cx, cy, r3 + 8, a.midDeg)
      return {
        ...a,
        labelX: Math.max(anchorPt.x + 6, cx + r3 * Math.cos((a.midDeg * Math.PI) / 180) + 10),
        labelY: adjusted[idx],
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
            <span>تعداد کشورهای متمایز دارای بندر</span>
            <strong>{formatNumber(PORT_TYPES_SUMMARY.distinctCountries)}</strong>
          </article>
          <article className="st-ports-stat">
            <span>تعداد نواحی متمایز بندری</span>
            <strong>{formatNumber(PORT_TYPES_SUMMARY.distinctZones)}</strong>
          </article>
        </div>

        <div className="st-ports-sunburst-wrap">
          <svg
            viewBox="0 0 600 320"
            className="st-ports-sunburst-svg"
            role="img"
            aria-label="نمودار توزیع انواع بنادر"
          >
            {/* Maritime 96% inner arc */}
            <path
              d={describeRingSlice(cx, cy, r0, r1, innerOtherEnd + 0.8, 360 + innerOtherStart - 0.8)}
              fill="#22273c"
              opacity={hoverPort && hoverPort.id !== 'maritime' ? 0.6 : 1}
              style={{ cursor: 'pointer', transition: 'opacity 150ms ease' }}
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
              opacity={hoverPort && hoverPort.id !== 'other' ? 0.72 : 1}
              style={{ cursor: 'pointer', transition: 'opacity 150ms ease' }}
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
                opacity={hoverPort && hoverPort.id !== item.id ? 0.55 : 1}
                style={{ cursor: 'pointer', transition: 'opacity 150ms ease' }}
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
              <text x={cx - 76} y={cy - 6} textAnchor="middle" className="st-ports-inner-label">
                بندر دریایی
              </text>
              <rect x={cx - 93} y={cy + 4} width={34} height={18} rx={4} fill="#ffffff" />
              <text x={cx - 76} y={cy + 17} textAnchor="middle" className="st-ports-inner-badge num">
                {formatPercent(PORT_TYPES_SUMMARY.maritimePct)}
              </text>
            </g>

            {/* Inner label: سایر 3.95% */}
            <g pointerEvents="none">
              <text x={cx + 76} y={cy - 6} textAnchor="middle" className="st-ports-inner-label">
                سایر
              </text>
              <rect x={cx + 55} y={cy + 4} width={42} height={18} rx={4} fill="#ffffff" />
              <text
                x={cx + 76}
                y={cy + 17}
                textAnchor="middle"
                className="st-ports-inner-badge is-blue num"
              >
                {formatPercent(PORT_TYPES_SUMMARY.otherPct, 2)}
              </text>
            </g>

            {/* Outer labels + colored percentage pills */}
            {labelPositions.map(({ item, labelX, labelY }) => {
              const badgeW = 42
              const badgeX = labelX
              const textX = badgeX + badgeW + 8
              const isLight = item.id === 'inland'
              return (
                <g
                  key={item.id}
                  style={{ cursor: 'pointer' }}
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
                >
                  <rect
                    x={badgeX}
                    y={labelY - 10}
                    width={badgeW}
                    height={19}
                    rx={4}
                    fill={item.badgeBg}
                  />
                  <text
                    x={badgeX + badgeW / 2}
                    y={labelY + 3.5}
                    textAnchor="middle"
                    fill={item.badgeText}
                    className="st-ports-out-badge num"
                  >
                    {item.pctLabel}
                  </text>
                  <text
                    x={textX}
                    y={labelY + 4}
                    textAnchor="start"
                    fill={isLight ? '#7882dc' : item.color}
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
                <span
                  className="chart-tip__ind chart-tip__ind--dot"
                  style={{ background: hoverPort.color }}
                  aria-hidden="true"
                />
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

export function StatisticalAnalysisView() {
  const [topic, setTopic] = useState<TopicId>('all')
  const [groupPeriod, setGroupPeriod] = useState<'all' | '2024' | '2023'>('all')
  const [cpSort, setCpSort] = useState<ChokepointSortKey>('tradesCount')
  const [cpHoverId, setCpHoverId] = useState<string | null>(null)
  const [prodMetric, setProdMetric] = useState<'production' | 'area' | 'yield'>('production')
  const [prodId, setProdId] = useState<'wheat' | 'rice' | 'corn' | 'soy'>('wheat')
  const [prodHoverIdx, setProdHoverIdx] = useState<number | null>(null)
  const [prodWrapRef, prodW] = usePlotWidth(760)

  const showSection = (t: Exclude<TopicId, 'all'>) => topic === 'all' || topic === t

  const sortedChokepoints = useMemo<ChokepointStatRow[]>(() => {
    return [...CHOKEPOINT_STATS].sort((a, b) => b[cpSort] - a[cpSort])
  }, [cpSort])

  const maxTrades = Math.max(...CHOKEPOINT_STATS.map((c) => c.tradesCount))
  const maxVal = Math.max(...CHOKEPOINT_STATS.map((c) => c.valueBillionUsd))
  const maxWeight = Math.max(...CHOKEPOINT_STATS.map((c) => c.weightMillionTonnes))

  const activeProdSeries = useMemo(() => {
    return (
      PRODUCTION_HISTORY_SERIES.find((s) => s.metricId === prodMetric && s.productId === prodId) ??
      PRODUCTION_HISTORY_SERIES.find((s) => s.metricId === prodMetric) ??
      PRODUCTION_HISTORY_SERIES[0]
    )
  }, [prodId, prodMetric])

  const availableProducts = useMemo(() => {
    const items = PRODUCTION_HISTORY_SERIES.filter((s) => s.metricId === prodMetric)
    return items.map((s) => ({ value: s.productId, label: s.productName }))
  }, [prodMetric])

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

  const scenarioSlices: ShareSlice[] = ALTERNATIVE_SCENARIOS.slices.map((s) => ({
    id: s.id,
    label: s.label,
    share: s.share,
    count: s.count,
    color: s.color,
  }))

  // Production history SVG dimensions
  const ph = 220
  const pPadL = 52
  const pPadR = 44
  const pPadT = 18
  const pPadB = 30
  const pPlotW = Math.max(160, prodW - pPadL - pPadR)
  const pPlotH = ph - pPadT - pPadB
  const pVals = activeProdSeries.values
  const pCountries = activeProdSeries.countryCounts
  const pMaxV = Math.max(1, ...pVals) * 1.12
  const pMaxC = Math.max(1, ...pCountries) * 1.15
  const pxAt = (i: number) => pPadL + (i / Math.max(1, pVals.length - 1)) * pPlotW
  const pyVal = (v: number) => pPadT + pPlotH - (v / pMaxV) * pPlotH
  const pyCnt = (c: number) => pPadT + pPlotH - (c / pMaxC) * pPlotH

  return (
    <div className="st-wrap">
      {/* Topic Filter Anchor Bar */}
      <nav className="ds-panel st-topic-bar" aria-label="فیلتر موضوعی تحلیل‌های آماری">
        {(
          [
            { id: 'all', label: 'همه تحلیل‌ها', icon: Layers },
            { id: 'trends', label: 'روندهای تجارت', icon: TrendingUp },
            { id: 'mix', label: 'ترکیب کالاها', icon: PieChart },
            { id: 'chokepoints', label: 'گلوگاه‌ها و بنادر', icon: Compass },
            { id: 'production', label: 'تولید جهانی', icon: Route },
          ] as const
        ).map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className={`st-topic-btn ${topic === item.id ? 'is-active' : ''}`}
              aria-pressed={topic === item.id}
              onClick={() => setTopic(item.id)}
            >
              <Icon size={15} aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </nav>

      {/* 1. Trade Trends (Merged Monthly + Annual) */}
      {showSection('trends') && (
        <section className="st-section" aria-label="روندهای ماهانه و سالانه تجارت">
          <MergedTradeTrendsChart
            monthlyData={monthlyComboData}
            annualData={annualComboData}
          />
        </section>
      )}

      {/* 2. Commodity Mix (Zero Spider Lines) */}
      {showSection('mix') && (
        <section className="st-section" aria-label="ترکیب کالاها و گروه‌های کالایی">
          <div className="st-stack">
            <CleanDonutPanel
              title="سهم هر یک از ۱۴ کالای اساسی"
              subtitle="سهم از تعداد تجارت‌های دارای ارزش و وزن ثبت‌شده (۱۲ ماه اخیر)"
              centerValue={formatNumber(COMMODITIES_14_TOTAL)}
              centerLabel="تجارت معتبر"
              slices={COMMODITIES_14_SHARES}
              maxVisible={8}
              otherTitle="سایر کالاهای اساسی"
              footNote="مبنای محاسبه: ۲۵۳٬۴۶۹ معامله‌ای که هر دو مقدار ارزش و وزن در آن‌ها ثبت شده است."
            />

            <CommodityGroupsDonutCard
              slices={COMMODITY_GROUPS_18_SHARES[groupPeriod] ?? COMMODITY_GROUPS_18_SHARES.all}
              period={groupPeriod}
              onPeriodChange={setGroupPeriod}
            />
          </div>
        </section>
      )}

      {/* 3. Chokepoints, Alternative Scenarios & Ports */}
      {showSection('chokepoints') && (
        <section className="st-section" aria-label="گلوگاه‌های حیاتی، سناریوهای مسیر و بنادر">
          {/* Chokepoints Multi-Metric Matrix */}
          <article className="ds-panel st-cp-panel">
            <header className="st-card-head">
              <div>
                <h3 className="st-card-title">تجارت‌های عبوری از ۱۱ گلوگاه حیاتی</h3>
                <p className="st-card-sub">
                  مقایسه تعداد تجارت، ارزش کل و وزن کل عبوری · روی عنوان هر ستون برای مرتب‌سازی کلیک کنید
                </p>
              </div>
              <Link to="/trade/routes" className="ds-btn ds-btn--outline">
                مشاهده روی نقشه مسیرها
                <ArrowLeft size={14} aria-hidden="true" />
              </Link>
            </header>

            <div className="st-cp-kpis num">
              <div className="st-cp-kpi">
                <span>تجارت‌های واجد شرایط محاسبه مسیر</span>
                <strong>{formatNumber(CHOKEPOINT_STATS_SUMMARY.eligibleCount)}</strong>
                <small>
                  {formatPercent(CHOKEPOINT_STATS_SUMMARY.eligiblePct)} از{' '}
                  {formatNumber(CHOKEPOINT_STATS_SUMMARY.totalTradesBase)} تجارت
                </small>
              </div>
              <div className="st-cp-kpi">
                <span>تجارت‌های دارای گلوگاه محاسبه‌شده</span>
                <strong>{formatNumber(CHOKEPOINT_STATS_SUMMARY.calculatedCount)}</strong>
                <small>
                  {formatPercent(CHOKEPOINT_STATS_SUMMARY.calculatedPct)} از{' '}
                  {formatNumber(CHOKEPOINT_STATS_SUMMARY.totalTradesBase)} تجارت
                </small>
              </div>
            </div>

            <div className="st-cp-table-wrap">
              <table className="st-cp-table">
                <thead>
                  <tr>
                    <th>گلوگاه</th>
                    <th>
                      <button
                        type="button"
                        className={`st-sort-btn ${cpSort === 'tradesCount' ? 'is-active' : ''}`}
                        onClick={() => setCpSort('tradesCount')}
                      >
                        تعداد تجارت ثبت‌شده
                        <ArrowDownUp size={13} aria-hidden="true" />
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className={`st-sort-btn ${cpSort === 'valueBillionUsd' ? 'is-active' : ''}`}
                        onClick={() => setCpSort('valueBillionUsd')}
                      >
                        مجموع ارزش (میلیارد دلار)
                        <ArrowDownUp size={13} aria-hidden="true" />
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className={`st-sort-btn ${cpSort === 'weightMillionTonnes' ? 'is-active' : ''}`}
                        onClick={() => setCpSort('weightMillionTonnes')}
                      >
                        مجموع وزن (میلیون تن)
                        <ArrowDownUp size={13} aria-hidden="true" />
                      </button>
                    </th>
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
                              className="st-metric-bar__fill is-blue"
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
                              className="st-metric-bar__fill is-teal"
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
                              className="st-metric-bar__fill is-amber"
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
            <p className="st-card-foot">
              ارزش و وزن بر اساس تجارت‌های دارای هر دو مقدار محاسبه شده‌اند. هر تجارت ممکن است از چند گلوگاه عبور کند؛ بنابراین مجموع گلوگاه‌ها با تعداد کل تجارت‌ها برابر نیست.
            </p>
          </article>

          {/* Alternative Scenarios & Port Types */}
          <div className="st-stack">
            <CleanDonutPanel
              title="سناریوهای بررسی‌شده برای تعیین مسیر جایگزین"
              subtitle={`۲۲۱٬۵۷۸ مسیر ارزیابی‌شده · ${formatNumber(ALTERNATIVE_SCENARIOS.uniqueModes)} نوع مسیر یکتا · بیشینه ${formatNumber(ALTERNATIVE_SCENARIOS.maxPerTrade)} مسیر جایگزین برای هر تجارت`}
              centerValue={formatNumber(ALTERNATIVE_SCENARIOS.totalScenarios)}
              centerLabel="مسیر جایگزین"
              slices={scenarioSlices}
              maxVisible={6}
            />

            <PortTypesSunburstCard />
          </div>
        </section>
      )}

      {/* 4. Historical Production (1961 - 2024) */}
      {showSection('production') && (
        <section className="st-section" aria-label="روند تاریخی تولید جهانی">
          <article className="ds-panel st-prod-card">
            <header className="st-card-head">
              <div>
                <h3 className="st-card-title">
                  روند تاریخی تولید جهانی ({activeProdSeries.productName})
                </h3>
                <p className="st-card-sub num">
                  {activeProdSeries.metricLabel} ({activeProdSeries.unit}) و تعداد کشورهای تولیدکننده · ۱۹۶۱ تا ۲۰۲۴
                </p>
              </div>
              <div className="st-prod-controls">
                <Select
                  label="شاخص"
                  value={prodMetric}
                  searchable={false}
                  options={[
                    { value: 'production', label: 'میزان تولید' },
                    { value: 'area', label: 'سطح برداشت‌شده' },
                    { value: 'yield', label: 'عملکرد در واحد سطح' },
                  ]}
                  onChange={(v) => {
                    const nextMetric = v as 'production' | 'area' | 'yield'
                    setProdMetric(nextMetric)
                    const hasCurr = PRODUCTION_HISTORY_SERIES.some(
                      (s) => s.metricId === nextMetric && s.productId === prodId,
                    )
                    if (!hasCurr) setProdId('wheat')
                  }}
                />
                <Select
                  label="محصول"
                  value={prodId}
                  searchable={false}
                  options={availableProducts}
                  onChange={(v) => setProdId(v as 'wheat' | 'rice' | 'corn' | 'soy')}
                />
                <Link to="/trade/compare" className="ds-btn ds-btn--outline">
                  مقایسه پیشرفته محصولات
                  <ArrowLeft size={14} aria-hidden="true" />
                </Link>
              </div>
            </header>

            <div className="st-legend-inline" style={{ marginBottom: 8 }}>
              <span className="st-leg-item">
                <span className="st-leg-swatch st-leg-swatch--blue" />
                {activeProdSeries.productName} — {activeProdSeries.metricLabel} ({activeProdSeries.unit})
              </span>
              <span className="st-leg-item">
                <span className="st-leg-swatch st-leg-swatch--dashed" />
                تعداد کشورهای تولیدکننده
              </span>
            </div>

            <div ref={prodWrapRef} className="st-plot-wrap" onMouseLeave={() => setProdHoverIdx(null)}>
              <svg viewBox={`0 0 ${prodW} ${ph}`} width="100%" height={ph} className="st-svg">
                {[0, 0.33, 0.66, 1].map((t, idx) => {
                  const y = pPadT + pPlotH * (1 - t)
                  return (
                    <g key={idx}>
                      <line
                        x1={pPadL}
                        y1={y}
                        x2={prodW - pPadR}
                        y2={y}
                        stroke="var(--color-border)"
                        strokeDasharray={t === 0 ? undefined : '2 4'}
                        strokeWidth="1"
                      />
                      <text x={pPadL - 8} y={y + 3.5} className="st-axis-text" textAnchor="end">
                        {formatNumber(Math.round(pMaxV * t))}
                      </text>
                      <text x={prodW - pPadR + 8} y={y + 3.5} className="st-axis-text" textAnchor="start">
                        {formatNumber(Math.round(pMaxC * t))}
                      </text>
                    </g>
                  )
                })}

                <polyline
                  points={pCountries.map((c, i) => `${pxAt(i).toFixed(1)},${pyCnt(c).toFixed(1)}`).join(' ')}
                  fill="none"
                  stroke="var(--color-muted-foreground)"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
                <polyline
                  points={pVals.map((v, i) => `${pxAt(i).toFixed(1)},${pyVal(v).toFixed(1)}`).join(' ')}
                  fill="none"
                  stroke="var(--brand-shades-600)"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {prodHoverIdx !== null && (
                  <>
                    <line
                      x1={pxAt(prodHoverIdx)}
                      y1={pPadT}
                      x2={pxAt(prodHoverIdx)}
                      y2={pPadT + pPlotH}
                      stroke="var(--brand-shades-300)"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={pxAt(prodHoverIdx)}
                      cy={pyVal(pVals[prodHoverIdx])}
                      r={4.5}
                      fill="var(--brand-shades-600)"
                      stroke="var(--color-card)"
                      strokeWidth="2"
                    />
                    <circle
                      cx={pxAt(prodHoverIdx)}
                      cy={pyCnt(pCountries[prodHoverIdx])}
                      r={4}
                      fill="var(--color-muted-foreground)"
                      stroke="var(--color-card)"
                      strokeWidth="1.5"
                    />
                  </>
                )}

                {activeProdSeries.years.map((yr, i) => {
                  const showTick = yr === 1961 || yr === 2024 || yr % 10 === 0
                  const slot = pPlotW / activeProdSeries.years.length
                  return (
                    <g key={yr}>
                      {showTick && (
                        <text x={pxAt(i)} y={ph - 8} textAnchor="middle" className="st-axis-text">
                          {formatNumber(yr)}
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
                const yr = activeProdSeries.years[prodHoverIdx]
                return (
                  <CursorTooltipPortal
                    x={rect.left + pxAt(prodHoverIdx)}
                    y={rect.top + pyVal(pVals[prodHoverIdx])}
                    offsetX={12}
                    offsetY={-74}
                  >
                    <div className="trends-chart-tip chart-tip" role="tooltip">
                      <p className="chart-tip__label num">{formatNumber(yr)}</p>
                      <ul className="chart-tip__list">
                        <li>
                          <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: 'var(--brand-shades-600)' }} aria-hidden="true" />
                          <span className="chart-tip__name">{activeProdSeries.metricLabel}</span>
                          <span className="chart-tip__value num">
                            {formatFixed(pVals[prodHoverIdx], 1)} {activeProdSeries.unit}
                          </span>
                        </li>
                        <li>
                          <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: 'var(--color-muted-foreground)' }} aria-hidden="true" />
                          <span className="chart-tip__name">تعداد کشورها</span>
                          <span className="chart-tip__value num">{formatNumber(pCountries[prodHoverIdx])} کشور</span>
                        </li>
                      </ul>
                    </div>
                  </CursorTooltipPortal>
                )
              })()}
            </div>
          </article>
        </section>
      )}
    </div>
  )
}
