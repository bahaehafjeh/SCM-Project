import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { MONTHS } from '../../data/routes'
import type { Month } from '../../data/routes'
import { isIncompleteMonth } from '../../lib/routes/metrics'
import { AnchoredPopoverPortal, CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { InfoGuideTip } from '../../components/ui/InfoGuideTip'
import { usePlotWidth } from '../trends/TrendsCharts'
import { fa, fa1, gregorianMonth, persianMonth } from './format'

export function RoutesInfoTip({ text }: { text: string }) {
  return <InfoGuideTip text={text} iconSize={14} portalClassName="routes-page routes-page--glass" />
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
  activeMonths,
  onSelectMonth,
  tone = 'orange',
  infoText,
  height = 128,
}: {
  title: string
  subtitle: string
  values: number[]
  selectedMonth: Month | null
  activeMonths?: number[]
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
  const hasRangeFilter = !!activeMonths && activeMonths.length > 0 && activeMonths.length < MONTHS.length
  const rangeStart = hasRangeFilter ? Math.min(...activeMonths) : 0
  const rangeEnd = hasRangeFilter ? Math.max(...activeMonths) : MONTHS.length - 1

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

          {hasRangeFilter && rangeEnd > rangeStart && (
            <rect
              x={xAt(rangeStart) - 6}
              y={padT}
              width={xAt(rangeEnd) - xAt(rangeStart) + 12}
              height={h - padT - padB}
              rx={6}
              fill={gradTop}
              fillOpacity="0.08"
            />
          )}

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
            const inRange = !hasRangeFilter || activeMonths!.includes(i)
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
                  opacity={isSel || inRange ? 1 : 0.35}
                />
                <rect
                  x={xAt(i) - 16}
                  y={padT}
                  width={32}
                  height={h - padT}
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
          const rect = wrapRef.current?.getBoundingClientRect()
          if (!rect) return null
          const vpX = rect.left + xAt(hoverIdx)
          const vpY = rect.top + yAt(val)
          return (
            <CursorTooltipPortal x={vpX} y={vpY} offsetX={12} offsetY={-76} className="routes-page routes-page--glass">
              <div className="trends-chart-tip chart-tip" role="tooltip">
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
            </CursorTooltipPortal>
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
  '#ea580c',
  '#0d9488',
  '#f59e0b',
  '#0284c7',
  '#16a34a',
  '#e11d48',
  '#7c3aed',
  '#475569',
]

export function ChokepointsPieSection({
  title,
  items,
  hoverCp,
  onHoverCp,
  onSelectCp,
}: {
  title: string
  items: ChokepointPieItem[]
  hoverCp: string | null
  onHoverCp: (id: string | null) => void
  onSelectCp?: (id: string) => void
}) {
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const [otherPinned, setOtherPinned] = useState(false)
  const otherRowRef = useRef<HTMLButtonElement>(null)
  const donutRowRef = useRef<HTMLDivElement>(null)
  const otherPopRef = useRef<HTMLDivElement>(null)
  const closeOtherTimer = useRef<number | null>(null)
  const donutMaskId = useId()

  const clearOtherTimer = () => {
    if (closeOtherTimer.current !== null) {
      window.clearTimeout(closeOtherTimer.current)
      closeOtherTimer.current = null
    }
  }

  useEffect(() => () => clearOtherTimer(), [])

  useEffect(() => {
    if (!otherPinned) return
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (!otherRowRef.current?.contains(target) && !otherPopRef.current?.contains(target)) {
        setOtherPinned(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOtherPinned(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [otherPinned])

  const hasOther = items.length > 8
  const visibleRows = hasOther ? items.slice(0, 7) : items
  const hiddenItems = hasOther ? items.slice(7) : []
  const hiddenVal = hiddenItems.reduce((sum, x) => sum + x.value, 0)
  const hiddenShare = hiddenItems.reduce((sum, x) => sum + x.share, 0)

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
    ...(hiddenItems.length > 0 && hiddenVal > 0
      ? [
          {
            key: '__other__',
            cpId: null as string | null,
            label: `سایر (${fa(hiddenItems.length)})`,
            fullName: `سایر گلوگاه‌ها (${fa(hiddenItems.length)})`,
            share: hiddenShare,
            value: hiddenVal,
            color: '#94a3b8',
          },
        ]
      : []),
  ]

  const totalVal = slices.reduce((sum, s) => sum + s.value, 0)
  const activeKey = hoverKey ?? (otherPinned ? '__other__' : hoverCp && slices.some((s) => s.key === hoverCp) ? hoverCp : null)
  const activeIdx = activeKey ? slices.findIndex((s) => s.key === activeKey) : -1
  const activeSlice = activeIdx >= 0 ? slices[activeIdx] : null
  const summarySlice = activeSlice ?? slices[0] ?? null

  const donutRadius = 43
  const circ = 2 * Math.PI * donutRadius
  let accOffset = 0

  const handleSliceClick = (sl: (typeof slices)[number]) => {
    if (sl.cpId) {
      setOtherPinned(false)
      setHoverKey(null)
      onHoverCp(null)
      onSelectCp?.(sl.cpId)
    } else if (sl.key === '__other__' && hiddenItems.length > 0) {
      setOtherPinned((v) => !v)
    }
  }

  return (
    <div
      className="routes-cp-donut"
      aria-label={title}
      onMouseLeave={() => {
        clearOtherTimer()
        closeOtherTimer.current = window.setTimeout(() => {
          setHoverKey(null)
          onHoverCp(null)
        }, 120)
      }}
      onMouseEnter={clearOtherTimer}
    >
      <div className="routes-dep-box__head">
        <h3 className="routes-dep-box__title">{title}</h3>
        <span className="routes-perf-meta">{fa(items.length)} گلوگاه</span>
      </div>

      {totalVal > 0 && summarySlice ? (
        <div ref={donutRowRef} className="routes-perf-donut-row">
          <svg
            key={`cp-donut-${items.length}`}
            viewBox="0 0 116 116"
            width="116"
            height="116"
            className="routes-donut-svg"
            role="img"
            aria-label={title}
          >
            <defs>
              <mask id={donutMaskId}>
                <circle
                  cx="58"
                  cy="58"
                  r={donutRadius}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="30"
                  strokeDasharray={circ}
                  transform="rotate(-90 58 58)"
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
                    cx="58"
                    cy="58"
                    r={donutRadius}
                    fill="none"
                    stroke={sl.color}
                    strokeWidth={isHov ? 15 : 12.5}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    opacity={isDim ? 0.45 : 1}
                    transform="rotate(-90 58 58)"
                    role="button"
                    tabIndex={0}
                    aria-label={`${sl.fullName}، سهم ${fa1(sl.share)} درصد`}
                    onMouseEnter={() => {
                      clearOtherTimer()
                      setHoverKey(sl.key)
                      onHoverCp(sl.cpId)
                    }}
                    onClick={() => handleSliceClick(sl)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleSliceClick(sl)
                      }
                    }}
                  />
                )
              })}
            </g>
            <text x="58" y="54" textAnchor="middle" className="routes-donut-center-val">
              {fa1(summarySlice.value)}
            </text>
            <text x="58" y="68" textAnchor="middle" className="routes-donut-center-unit">
              میلیارد دلار
            </text>
          </svg>

          <ul className="routes-rank-list" aria-label="فهرست گلوگاه‌ها به ترتیب سهم">
            {slices.map((sl) => {
              const isHov = activeKey === sl.key
              return (
                <li key={sl.key}>
                  <button
                    ref={sl.key === '__other__' ? otherRowRef : undefined}
                    type="button"
                    className={`routes-rank-row ${isHov ? 'is-hover' : ''} ${sl.key === '__other__' ? 'routes-rank-row--other' : ''}`}
                    title={sl.cpId ? `مشاهده جزئیات ${sl.fullName}` : 'نمایش سایر گلوگاه‌ها'}
                    onMouseEnter={() => {
                      clearOtherTimer()
                      setHoverKey(sl.key)
                      onHoverCp(sl.cpId)
                    }}
                    onClick={() => handleSliceClick(sl)}
                  >
                    <span className="routes-rank-row__dot" style={{ background: sl.color }} aria-hidden="true" />
                    <span className="routes-rank-row__name">{sl.label}</span>
                    <span className="routes-rank-row__share">{fa1(sl.share)}٪</span>
                  </button>
                </li>
              )
            })}
          </ul>

          <AnchoredPopoverPortal
            anchorEl={otherRowRef.current ?? donutRowRef.current}
            open={(activeSlice?.key === '__other__' || otherPinned) && hiddenItems.length > 0}
            prefer="top"
            align="end"
            offset={8}
            popRef={otherPopRef}
            className="routes-page routes-page--glass"
            interactive
            onMouseEnter={clearOtherTimer}
            onMouseLeave={() => {
              clearOtherTimer()
              if (!otherPinned) {
                closeOtherTimer.current = window.setTimeout(() => {
                  setHoverKey(null)
                  onHoverCp(null)
                }, 120)
              }
            }}
          >
            <div className="routes-other-pop chart-tip" role="dialog" aria-label="جزئیات سایر گلوگاه‌ها">
              <p className="chart-tip__label">سایر گلوگاه‌ها ({fa(hiddenItems.length)})</p>
              <ul className="chart-tip__list routes-other-pop__list">
                {hiddenItems.map((cpItem) => (
                  <li key={cpItem.id}>
                    <button
                      type="button"
                      className="routes-other-pop__btn"
                      onClick={() => {
                        setOtherPinned(false)
                        setHoverKey(null)
                        onHoverCp(null)
                        onSelectCp?.(cpItem.id)
                      }}
                    >
                      <span className="chart-tip__name">{cpItem.name}</span>
                      <span className="chart-tip__value">
                        {fa1(cpItem.share)}٪ · {fa1(cpItem.value)} م‌د
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </AnchoredPopoverPortal>
        </div>
      ) : (
        <p className="routes-card-note">داده‌ای با فیلترهای فعلی برای نمایش وجود ندارد.</p>
      )}
    </div>
  )
}
