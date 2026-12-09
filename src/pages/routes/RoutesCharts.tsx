import { useId, useState } from 'react'
import type { CSSProperties } from 'react'
import { Info } from 'lucide-react'
import { MONTHS } from '../../data/routes'
import type { Month } from '../../data/routes'
import { isIncompleteMonth } from '../../lib/routes/metrics'
import { usePlotWidth } from '../trends/TrendsCharts'
import { fa, fa1, gregorianMonth, persianMonth } from './format'

export function RoutesInfoTip({ text }: { text: string }) {
  const id = useId()
  return (
    <span className="ov-guide" tabIndex={0} aria-label="راهنما" aria-describedby={id}>
      <Info size={14} aria-hidden="true" />
      <span id={id} role="tooltip" className="ov-guide__pop">
        {text}
      </span>
    </span>
  )
}

function shortMonthLabel(m: Month): string {
  const parts = persianMonth(m).split(' ')
  return parts[0] ?? gregorianMonth(m)
}

function computeAxisIndices(len: number): number[] {
  if (len <= 0) return []
  if (len === 12) return [0, 2, 4, 6, 8, 11]
  if (len <= 6) return Array.from({ length: len }, (_, i) => i)
  return [0, Math.floor(len / 2), len - 1]
}

export function TransitMonthlyCard({
  title,
  subtitle,
  values,
  selectedMonth,
  onSelectMonth,
  tone = 'orange',
  infoText,
  height = 128,
}: {
  title: string
  subtitle: string
  values: number[]
  selectedMonth: Month | null
  onSelectMonth: (m: Month | null) => void
  tone?: 'orange' | 'blue'
  infoText?: string
  height?: number
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [wrapRef, w] = usePlotWidth(420)
  const areaGradId = useId()

  const safeVals = values.length === MONTHS.length ? values : MONTHS.map((_, i) => values[i] ?? 0)
  const maxVal = Math.max(1, ...safeVals) * 1.16
  const tickCount = 3
  const step = Math.max(1, Math.ceil(maxVal / tickCount))
  const yTop = step * tickCount

  const h = height
  const padL = 42
  const padR = 14
  const padT = 12
  const padB = 22

  const xAt = (i: number) =>
    safeVals.length <= 1 ? (padL + w - padR) / 2 : padL + (i / (safeVals.length - 1)) * (w - padL - padR)
  const yAt = (v: number) => h - padB - (v / yTop) * (h - padT - padB)

  const completeEnd = safeVals.length - 1
  const solidPts = safeVals
    .slice(0, completeEnd)
    .map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`)
    .join(' ')

  const lastSegPts =
    safeVals.length >= 2
      ? `${xAt(completeEnd - 1).toFixed(1)},${yAt(safeVals[completeEnd - 1]).toFixed(1)} ${xAt(completeEnd).toFixed(1)},${yAt(safeVals[completeEnd]).toFixed(1)}`
      : ''

  const baseLineY = yAt(0)
  const areaPath =
    safeVals.length >= 2
      ? [
          `M ${xAt(0).toFixed(1)} ${baseLineY.toFixed(1)}`,
          ...safeVals.slice(0, completeEnd).map((v, i) => `L ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`),
          `L ${xAt(completeEnd - 1).toFixed(1)} ${baseLineY.toFixed(1)}`,
          'Z',
        ].join(' ')
      : ''

  const strokeColor = tone === 'orange' ? 'var(--raw-orange-500)' : 'var(--brand-shades-600)'
  const guideColor = tone === 'orange' ? 'var(--raw-orange-300)' : 'var(--brand-shades-300)'
  const gradTop = tone === 'orange' ? '#ff622e' : '#416dff'
  const axisIndices = computeAxisIndices(safeVals.length)

  const selectedIdx = selectedMonth ? MONTHS.indexOf(selectedMonth) : -1
  const activeIdx = hoverIdx ?? (selectedIdx >= 0 ? selectedIdx : null)

  return (
    <section className="routes-glass-card routes-chart-card" aria-label={title}>
      <header className="routes-card-head">
        <div className="routes-card-head__text">
          <h3 className="routes-card-title">
            <span>{title}</span>
            {infoText && <RoutesInfoTip text={infoText} />}
          </h3>
          <p className="routes-card-sub">{subtitle}</p>
        </div>
        <span className="routes-card-unit">میلیارد دلار</span>
      </header>

      <div ref={wrapRef} className="trends-chart-wrap" onMouseLeave={() => setHoverIdx(null)}>
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} className="trends-svg">
          <defs>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={gradTop} stopOpacity="0.22" />
              <stop offset="100%" stopColor={gradTop} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {Array.from({ length: tickCount + 1 }, (_, k) => {
            const val = step * k
            const y = yAt(val)
            return (
              <g key={k}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="var(--color-border)"
                  strokeDasharray={k === 0 ? undefined : '2 4'}
                  strokeWidth="1"
                />
                <text x={padL - 7} y={y + 3.5} className="trends-axis-text" textAnchor="end" direction="ltr">
                  {val === 0 ? '-' : val.toLocaleString('fa-IR')}
                </text>
              </g>
            )
          })}

          {areaPath && <path d={areaPath} fill={`url(#${areaGradId})`} />}

          {solidPts && (
            <polyline
              points={solidPts}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {lastSegPts && (
            <polyline
              points={lastSegPts}
              fill="none"
              stroke={strokeColor}
              strokeWidth="1.9"
              strokeDasharray="3 3"
              strokeLinecap="round"
            />
          )}

          {activeIdx !== null && (
            <line
              x1={xAt(activeIdx)}
              y1={padT}
              x2={xAt(activeIdx)}
              y2={h - padB}
              stroke={guideColor}
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          )}

          {safeVals.map((v, i) => {
            const m = MONTHS[i]
            const isSel = activeIdx === i
            const incomplete = isIncompleteMonth(m)
            return (
              <g key={m} style={{ cursor: 'pointer' }} onClick={() => onSelectMonth(selectedMonth === m ? null : m)}>
                <circle
                  cx={xAt(i)}
                  cy={yAt(v)}
                  r={isSel ? 4.4 : 2.8}
                  fill={isSel ? strokeColor : incomplete ? 'var(--color-muted)' : 'var(--color-card)'}
                  stroke={isSel ? 'var(--color-card)' : strokeColor}
                  strokeWidth={isSel ? 2 : 1.7}
                />
                <rect
                  x={xAt(i) - 16}
                  y={padT}
                  width={32}
                  height={h - padT - padB}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              </g>
            )
          })}

          {axisIndices.map((idx) => {
            const isSel = activeIdx === idx
            return (
              <text
                key={idx}
                x={xAt(idx)}
                y={h - 5}
                className="trends-axis-text"
                textAnchor="middle"
                style={isSel ? { fill: 'var(--color-foreground)', fontWeight: 700 } : undefined}
              >
                {shortMonthLabel(MONTHS[idx])}
              </text>
            )
          })}
        </svg>

        {hoverIdx !== null && (() => {
          const m = MONTHS[hoverIdx]
          const val = safeVals[hoverIdx]
          const ptX = xAt(hoverIdx)
          const ptY = yAt(val)
          const tipHalf = Math.min(118, Math.max(0, w / 2 - 4))
          const tipLeft = Math.max(tipHalf, Math.min(w - tipHalf, ptX))
          const tipTop = ptY < 74 ? Math.min(h - 68, ptY + 12) : Math.max(4, ptY - 72)
          return (
            <div
              className="trends-chart-tip chart-tip"
              dir="rtl"
              style={{
                left: `${tipLeft}px`,
                top: `${tipTop}px`,
                transform: 'translateX(-50%)',
              }}
              role="tooltip"
            >
              <p className="chart-tip__label">
                {persianMonth(m)}
                {isIncompleteMonth(m) ? ' · ناقص' : ''}
              </p>
              <ul className="chart-tip__list">
                <li>
                  <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: strokeColor }} aria-hidden="true" />
                  <span className="chart-tip__name">ارزش عبوری</span>
                  <span className="chart-tip__value">{fa1(Math.round(val * 10) / 10)} میلیارد دلار</span>
                </li>
              </ul>
            </div>
          )
        })()}
      </div>
    </section>
  )
}

export interface ChokepointPieItem {
  id: string
  name: string
  short: string
  value: number
  share: number
}

const CHOKEPOINT_DONUT_PALETTE = [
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

export function ChokepointsPieSection({
  title,
  items,
  iran,
  hoverCp,
  onHoverCp,
  onSelectCp,
}: {
  title: string
  items: ChokepointPieItem[]
  iran: boolean
  hoverCp: string | null
  onHoverCp: (id: string | null) => void
  onSelectCp: (id: string) => void
}) {
  const [showAll, setShowAll] = useState(false)
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const donutMaskId = useId()

  const canExpand = !iran && items.length > 8
  const visibleRows = iran || showAll ? items : items.slice(0, 8)
  const hiddenItems = iran || showAll ? [] : items.slice(8)
  const hiddenVal = hiddenItems.reduce((sum, x) => sum + x.value, 0)

  const slices = [
    ...visibleRows.map((x, idx) => ({
      key: x.id,
      cpId: x.id as string | null,
      label: x.short,
      fullName: x.name,
      share: x.share,
      value: x.value,
      color: CHOKEPOINT_DONUT_PALETTE[idx % CHOKEPOINT_DONUT_PALETTE.length],
    })),
    ...(hiddenVal > 0
      ? [
          {
            key: '__other__',
            cpId: null as string | null,
            label: `سایر (${fa(hiddenItems.length)})`,
            fullName: `سایر گلوگاه‌ها (${fa(hiddenItems.length)})`,
            share: hiddenItems.reduce((sum, x) => sum + x.share, 0),
            value: hiddenVal,
            color: '#cbd5e1',
          },
        ]
      : []),
  ]

  const totalVal = slices.reduce((sum, s) => sum + s.value, 0)
  const activeKey = hoverKey ?? (hoverCp && slices.some((s) => s.key === hoverCp) ? hoverCp : null)
  const activeIdx = activeKey ? slices.findIndex((s) => s.key === activeKey) : -1
  const activeSlice = activeIdx >= 0 ? slices[activeIdx] : null
  const summarySlice = activeSlice ?? slices[0] ?? null
  const summaryLabel =
    activeSlice?.key === '__other__'
      ? 'سایر گلوگاه‌ها'
      : activeIdx >= 0
        ? `رتبه ${fa(activeIdx + 1)}`
        : 'بزرگ‌ترین گلوگاه'

  const donutRadius = 44
  const circ = 2 * Math.PI * donutRadius
  let accOffset = 0

  return (
    <div className="routes-cp-donut" aria-label={title}>
      <div className="routes-dep-box__head">
        <h3 className="routes-dep-box__title">{title}</h3>
        {canExpand ? (
          <button type="button" className="routes-text-btn" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'کمتر' : `همه (${fa(items.length)})`}
          </button>
        ) : (
          <span className="routes-perf-meta">{fa(visibleRows.length)} گلوگاه</span>
        )}
      </div>

      {totalVal > 0 && summarySlice ? (
        <div
          className="routes-perf-donut-row"
          onMouseLeave={() => {
            setHoverKey(null)
            onHoverCp(null)
          }}
        >
          <svg
            key={`${iran ? 'ir' : 'gl'}-${showAll ? 'all' : 'top8'}`}
            viewBox="0 0 118 118"
            width="118"
            height="118"
            className="routes-donut-svg"
            role="img"
            aria-label={title}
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
                  className="routes-donut-reveal"
                  style={{ '--donut-circ': `${circ}` } as CSSProperties}
                />
              </mask>
            </defs>
            <g mask={`url(#${donutMaskId})`}>
              {slices.map((sl) => {
                const len = (sl.value / totalVal) * circ
                const dashArray = slices.length === 1 ? `${circ} ${circ}` : `${Math.max(0, len - 1.5)} ${circ}`
                const dashOffset = -accOffset
                accOffset += len
                const isHov = activeKey === sl.key
                const isDim = activeKey !== null && !isHov
                return (
                  <circle
                    key={sl.key}
                    cx="59"
                    cy="59"
                    r={donutRadius}
                    fill="none"
                    stroke={sl.color}
                    strokeWidth={isHov ? 16 : 13}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    opacity={isDim ? 0.55 : 1}
                    transform="rotate(-90 59 59)"
                    tabIndex={0}
                    role="button"
                    aria-label={`${sl.fullName}، سهم ${fa1(sl.share)} درصد`}
                    onMouseEnter={() => {
                      setHoverKey(sl.key)
                      onHoverCp(sl.cpId)
                    }}
                    onFocus={() => {
                      setHoverKey(sl.key)
                      onHoverCp(sl.cpId)
                    }}
                    onBlur={() => {
                      setHoverKey(null)
                      onHoverCp(null)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        if (sl.cpId) onSelectCp(sl.cpId)
                        else setShowAll(true)
                      }
                    }}
                    onClick={() => {
                      if (sl.cpId) onSelectCp(sl.cpId)
                      else setShowAll(true)
                    }}
                  />
                )
              })}
            </g>
            <text x="59" y="63" textAnchor="middle" className="routes-donut-center-val">
              {fa1(summarySlice.share)}٪
            </text>
          </svg>

          <div className="routes-perf-donut-summary">
            <span className="routes-perf-donut-summary__label">
              <i className="routes-perf-donut-summary__dot" style={{ background: summarySlice.color }} aria-hidden="true" />
              {summaryLabel}
            </span>
            <strong className="routes-perf-donut-summary__name">{summarySlice.fullName}</strong>
            <span className="routes-perf-donut-summary__val">
              {fa1(summarySlice.share)}٪ · {fa1(summarySlice.value)} میلیارد دلار
            </span>
          </div>
        </div>
      ) : (
        <p className="routes-card-note">داده‌ای با فیلترهای فعلی برای نمایش وجود ندارد.</p>
      )}
    </div>
  )
}

