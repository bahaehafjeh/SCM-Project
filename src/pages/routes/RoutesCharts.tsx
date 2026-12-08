import { useId, useState } from 'react'
import { Info } from 'lucide-react'
import { MONTHS } from '../../data/routes'
import type { Month } from '../../data/routes'
import { isIncompleteMonth } from '../../lib/routes/metrics'
import { usePlotWidth } from '../trends/TrendsCharts'
import { fa1, gregorianMonth, persianMonth } from './format'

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
