import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { ArrowDown, ArrowUp, MousePointerClick, PieChart, X } from '../../components/ui/icons'
import { CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { InfoGuideTip } from '../../components/ui/InfoGuideTip'
import type { CountrySummary, TradeFlow, TradeTimeHorizon } from '../../data/tradeFlows'
import { fa } from '../routes/format'
import { formatShare, formatUsd, formatWeight } from './trendsFormat'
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

interface ScatterPoint {
  p: CountrySummary['partners'][number]
  cx: number
  cy: number
  r: number
}

interface ScatterNode {
  key: string
  cx: number
  cy: number
  r: number
  items: CountrySummary['partners']
}

function ClusterZoomSvg({
  countryTotalUsd,
  items,
  width,
  hoverIso,
  onHover,
  onSelect,
}: {
  countryTotalUsd: number
  items: CountrySummary['partners']
  width: number
  hoverIso: string | null
  onHover: (iso3: string | null) => void
  onSelect: (iso3: string) => void
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const h = 128
  const padL = 50
  const padR = 12
  const padT = 10
  const padB = 26

  const shares = items.map((it) => it.sharePct)
  const growths = items.map((it) => it.marketGrowthPct)
  const sMinRaw = Math.min(...shares)
  const sMaxRaw = Math.max(...shares)
  const gMinRaw = Math.min(...growths)
  const gMaxRaw = Math.max(...growths)

  const sSpan = Math.max(2, sMaxRaw - sMinRaw)
  const gSpan = Math.max(3, gMaxRaw - gMinRaw)
  const sDomMin = Math.max(0, sMinRaw - sSpan * 0.28)
  const sDomMax = sMaxRaw + sSpan * 0.28
  const gDomMin = gMinRaw - gSpan * 0.3
  const gDomMax = gMaxRaw + gSpan * 0.3

  const zx = (share: number) => padL + ((share - sDomMin) / (sDomMax - sDomMin || 1)) * (width - padL - padR)
  const zy = (g: number) => h - padB - ((g - gDomMin) / (gDomMax - gDomMin || 1)) * (h - padT - padB)

  const pts = items.map((p) => ({
    p,
    cx: zx(p.sharePct),
    cy: zy(p.marketGrowthPct),
    r: Math.min(10.5, Math.max(5.5, 4.8 + Math.sqrt(p.sharePct) * 0.9)),
  }))

  for (let iter = 0; iter < 40; iter++) {
    let moved = false
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i]
        const b = pts[j]
        const dx = b.cx - a.cx
        const dy = b.cy - a.cy
        const dist = Math.hypot(dx, dy)
        const minDist = a.r + b.r + 9
        if (dist < minDist) {
          moved = true
          const angle = i * 2.39996 + j * 1.1
          const ux = dist > 0.01 ? dx / dist : Math.cos(angle)
          const uy = dist > 0.01 ? dy / dist : Math.sin(angle)
          const push = (minDist - dist) * 0.5
          a.cx -= ux * push
          a.cy -= uy * push
          b.cx += ux * push
          b.cy += uy * push
        }
      }
    }
    for (const pt of pts) {
      pt.cx = Math.max(padL + pt.r + 3, Math.min(width - padR - pt.r - 3, pt.cx))
      pt.cy = Math.max(padT + pt.r + 3, Math.min(h - padB - pt.r - 3, pt.cy))
    }
    if (!moved) break
  }

  const xTicks = [sDomMin, (sDomMin + sDomMax) / 2, sDomMax]
  const yTicksRaw = [gDomMin, (gDomMin + gDomMax) / 2, gDomMax]
  const yTicks = gDomMin < 0 && gDomMax > 0 ? [gDomMin, 0, gDomMax] : yTicksRaw

  const activePt = hoverIso ? pts.find((pt) => pt.p.iso3 === hoverIso) ?? null : null
  const activeUsd = activePt ? formatUsd((countryTotalUsd * activePt.p.sharePct) / 100) : null

  const renderOrder = [...pts].sort((a, b) => b.r - a.r)

  return (
    <div ref={wrapRef} className="trends-scatter-cluster__wrap" onMouseLeave={() => onHover(null)}>
      <svg viewBox={`0 0 ${width} ${h}`} width={width} height={h} className="trends-svg" role="img" aria-label="نمای بزرگ‌نمایی‌شده شرکای هم‌پوشان">
        {yTicks.map((g, i) => {
          const y = zy(g)
          const isZero = Math.abs(g) < 0.05
          return (
            <g key={`zy-${i}`}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={isZero ? 'var(--raw-slate-300)' : 'var(--color-border)'}
                strokeDasharray={isZero ? '4 4' : '2 4'}
                strokeWidth="1"
              />
              <text x={padL - 5} y={y + 3.5} className="trends-axis-text trends-axis-text--sm" textAnchor="end" direction="ltr">
                {isZero ? '-' : `${g.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪`}
              </text>
            </g>
          )
        })}

        {xTicks.map((shVal, i) => {
          const x = zx(shVal)
          return (
            <g key={`zx-${i}`}>
              <line x1={x} y1={padT} x2={x} y2={h - padB} stroke="var(--color-border)" strokeDasharray="2 4" strokeWidth="1" />
              <text x={x} y={h - 14} className="trends-axis-text trends-axis-text--sm" textAnchor="middle">
                {shVal.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪
              </text>
            </g>
          )
        })}

        <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--color-border)" strokeWidth="1" />
        <line x1={padL} y1={h - padB} x2={width - padR} y2={h - padB} stroke="var(--color-border)" strokeWidth="1" />

        <text
          x={8}
          y={padT + (h - padT - padB) / 2}
          transform={`rotate(-90 8 ${padT + (h - padT - padB) / 2})`}
          className="trends-axis-title trends-axis-title--sm"
          textAnchor="middle"
        >
          رشد (٪)
        </text>
        <text x={(padL + width - padR) / 2} y={h - 2} className="trends-axis-title trends-axis-title--sm" textAnchor="middle">
          سهم (٪)
        </text>

        {renderOrder.map(({ p, cx, cy, r: baseR }) => {
          const isHovered = hoverIso === p.iso3
          const isGrowing = p.marketGrowthPct >= 0
          const r = baseR * (isHovered ? 1.24 : 1)
          const strokeColor = isGrowing ? 'var(--raw-emerald-600)' : 'var(--raw-red-600)'
          const fillColor = isGrowing
            ? isHovered
              ? 'color-mix(in srgb, var(--raw-emerald-500) 44%, transparent)'
              : 'color-mix(in srgb, var(--raw-emerald-500) 24%, transparent)'
            : isHovered
              ? 'color-mix(in srgb, var(--raw-red-500) 42%, transparent)'
              : 'color-mix(in srgb, var(--raw-red-500) 22%, transparent)'
          const haloColor = isGrowing ? 'var(--raw-emerald-500)' : 'var(--raw-red-500)'

          return (
            <g
              key={p.iso3}
              className="trends-scatter-pt"
              tabIndex={0}
              role="button"
              aria-label={`${p.nameFa}: سهم ${formatShare(p.sharePct)}، رشد بازار ${p.marketGrowthPct.toLocaleString('fa-IR')} درصد؛ کلیک برای انتخاب`}
              onMouseEnter={() => onHover(p.iso3)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(p.iso3)}
              onBlur={() => onHover(null)}
              onClick={(e) => {
                e.stopPropagation()
                onSelect(p.iso3)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(p.iso3)
                }
              }}
            >
              <circle cx={cx} cy={cy} r={Math.max(14, r + 7)} fill="transparent" />
              {isHovered && <circle cx={cx} cy={cy} r={r + 4} fill={haloColor} opacity={0.18} />}
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={fillColor}
                stroke={strokeColor}
                strokeWidth={isHovered ? 2.2 : 1.5}
                opacity={hoverIso === null || isHovered ? 1 : 0.35}
              />
            </g>
          )
        })}
      </svg>

      {activePt && activeUsd && (() => {
        const rect = wrapRef.current?.getBoundingClientRect()
        if (!rect) return null
        const isGrowing = activePt.p.marketGrowthPct >= 0
        const showBelow = activePt.cy < h * 0.45
        const vpX = rect.left + activePt.cx
        const vpY = rect.top + activePt.cy
        return (
          <CursorTooltipPortal
            x={vpX}
            y={vpY}
            offsetX={12}
            offsetY={showBelow ? Math.round(activePt.r + 10) : -118}
            zIndex={10150}
            className="trends-page"
          >
            <div className="trends-chart-tip chart-tip" role="tooltip">
              <p className="chart-tip__label">{activePt.p.nameFa}</p>
              <ul className="chart-tip__list">
                <li>
                  <span className="chart-tip__name">سهم شریک</span>
                  <span className="chart-tip__value">{formatShare(activePt.p.sharePct)}</span>
                </li>
                <li>
                  <span className="chart-tip__name">ارزش تجارت دوجانبه</span>
                  <span className="chart-tip__value">
                    {activeUsd.value} {activeUsd.unit}
                  </span>
                </li>
                <li>
                  <span className="chart-tip__name">رشد بازار شریک</span>
                  <span
                    className="chart-tip__value"
                    dir="ltr"
                    style={{ color: isGrowing ? 'var(--ext-status-success-fg)' : 'var(--ext-status-danger-fg)' }}
                  >
                    {activePt.p.marketGrowthPct > 0 ? '+' : ''}
                    {activePt.p.marketGrowthPct.toLocaleString('fa-IR')}٪
                  </span>
                </li>
              </ul>
              <p className="chart-tip__foot">
                <MousePointerClick size={13} aria-hidden="true" /> کلیک برای انتخاب کشور
              </p>
            </div>
          </CursorTooltipPortal>
        )
      })()}
    </div>
  )
}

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
  const [cluster, setCluster] = useState<{
    key: string
    items: CountrySummary['partners']
    anchorX: number
    anchorY: number
    anchorR: number
  } | null>(null)
  const [hoverClusterKey, setHoverClusterKey] = useState<string | null>(null)
  const [clusterHoverIso, setClusterHoverIso] = useState<string | null>(null)
  const [wrapRef, w] = usePlotWidth(500)
  const maxPartnerShare = Math.max(20, ...partners.map((p) => p.sharePct)) * 1.15
  const minGrowth = Math.min(-10, ...partners.map((p) => p.marketGrowthPct)) - 3
  const maxGrowth = Math.max(15, ...partners.map((p) => p.marketGrowthPct)) + 4

  const partnersKey = partners.map((p) => p.iso3).join('|')

  useEffect(() => {
    setCluster(null)
    setHoverClusterKey(null)
    setClusterHoverIso(null)
  }, [country.iso3, partnersKey])

  useEffect(() => {
    if (!cluster) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCluster(null)
        setClusterHoverIso(null)
        onHoverPartner(null)
      }
    }
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (!wrapRef.current?.contains(e.target as Node) && !target?.closest?.('.trends-scatter-cluster')) {
        setCluster(null)
        setClusterHoverIso(null)
        onHoverPartner(null)
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [cluster, onHoverPartner, wrapRef])

  const h = 166
  const padL = 48
  const padR = 12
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

  const points: ScatterPoint[] = partners.map((p) => ({
    p,
    cx: sx(p.sharePct),
    cy: sy(p.marketGrowthPct),
    r: 4.8 + Math.sqrt(p.sharePct) * 1.15,
  }))

  // Group only genuinely overlapping/touching circles into cluster nodes
  const visited = new Set<number>()
  const nodes: ScatterNode[] = []
  for (let startIdx = 0; startIdx < points.length; startIdx++) {
    if (visited.has(startIdx)) continue
    visited.add(startIdx)
    const queue = [startIdx]
    const groupIdxs = [startIdx]
    while (queue.length > 0) {
      const curIdx = queue.shift()!
      const cur = points[curIdx]
      for (let i = 0; i < points.length; i++) {
        if (visited.has(i)) continue
        const other = points[i]
        const dist = Math.hypot(cur.cx - other.cx, cur.cy - other.cy)
        if (dist <= cur.r + other.r + 1) {
          visited.add(i)
          queue.push(i)
          groupIdxs.push(i)
        }
      }
    }
    const groupPts = groupIdxs.map((idx) => points[idx]).sort((a, b) => b.p.sharePct - a.p.sharePct)
    if (groupPts.length === 1) {
      const pt = groupPts[0]
      nodes.push({ key: pt.p.iso3, cx: pt.cx, cy: pt.cy, r: pt.r, items: [pt.p] })
    } else {
      const avgX = groupPts.reduce((sum, pt) => sum + pt.cx, 0) / groupPts.length
      const avgY = groupPts.reduce((sum, pt) => sum + pt.cy, 0) / groupPts.length
      const maxR = Math.max(...groupPts.map((pt) => pt.r))
      nodes.push({
        key: groupPts.map((pt) => pt.p.iso3).join('+'),
        cx: avgX,
        cy: avgY,
        r: Math.max(10.5, Math.min(14.5, maxR + 2.2)),
        items: groupPts.map((pt) => pt.p),
      })
    }
  }

  const closeCluster = () => {
    setCluster(null)
    setClusterHoverIso(null)
    onHoverPartner(null)
  }

  const hoveredSinglePartner = hoverPartner ? partners.find((p) => p.iso3 === hoverPartner) ?? null : null
  const hoveredClusterNode = hoverClusterKey ? nodes.find((n) => n.key === hoverClusterKey) ?? null : null
  const anyMainHover = hoveredSinglePartner !== null || hoveredClusterNode !== null
  const yAxisMid = padT + (h - padT - padB) / 2
  const xAxisMid = (padL + w - padR) / 2
  const renderOrder = [...nodes].sort((a, b) => b.r - a.r)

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
          setHoverClusterKey(null)
          if (!cluster) onHoverPartner(null)
        }}
      >
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} className="trends-svg" onClick={() => cluster && closeCluster()}>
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
                <text x={padL - 6} y={y + 4} className="trends-axis-text" textAnchor="end" direction="ltr">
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
            x={10}
            y={yAxisMid}
            transform={`rotate(-90 10 ${yAxisMid})`}
            className="trends-axis-title"
            textAnchor="middle"
          >
            رشد بازار (٪)
          </text>
          <text x={xAxisMid} y={h - 3} className="trends-axis-title" textAnchor="middle">
            سهم (٪)
          </text>

          {renderOrder.map((node) => {
            const isCluster = node.items.length > 1
            const isOpenCluster = isCluster && cluster?.key === node.key
            const isHovered = isCluster
              ? hoverClusterKey === node.key || isOpenCluster
              : hoverPartner === node.items[0].iso3
            const allGrowing = node.items.every((it) => it.marketGrowthPct >= 0)
            const allDeclining = node.items.every((it) => it.marketGrowthPct < 0)
            const isMixed = !allGrowing && !allDeclining
            const r = node.r * (isHovered ? 1.18 : 1)

            const strokeColor = isMixed
              ? 'var(--brand-shades-600)'
              : allGrowing
                ? 'var(--raw-emerald-600)'
                : 'var(--raw-red-600)'
            const fillColor = isMixed
              ? isHovered
                ? 'color-mix(in srgb, var(--brand-shades-500) 34%, transparent)'
                : 'color-mix(in srgb, var(--brand-shades-500) 18%, transparent)'
              : allGrowing
                ? isHovered
                  ? 'color-mix(in srgb, var(--raw-emerald-500) 42%, transparent)'
                  : 'color-mix(in srgb, var(--raw-emerald-500) 24%, transparent)'
                : isHovered
                  ? 'color-mix(in srgb, var(--raw-red-500) 40%, transparent)'
                  : 'color-mix(in srgb, var(--raw-red-500) 22%, transparent)'
            const haloColor = isMixed
              ? 'var(--brand-shades-500)'
              : allGrowing
                ? 'var(--raw-emerald-500)'
                : 'var(--raw-red-500)'
            const ptOpacity = !anyMainHover || isHovered ? 1 : 0.3

            return (
              <g
                key={node.key}
                className="trends-scatter-pt"
                tabIndex={0}
                role="button"
                aria-label={
                  isCluster
                    ? `${fa(node.items.length)} شریک هم‌پوشان؛ کلیک برای باز کردن و مشاهده تکی`
                    : `${node.items[0].nameFa}: سهم ${formatShare(node.items[0].sharePct)}`
                }
                onMouseEnter={() => {
                  if (cluster) return
                  if (isCluster) {
                    setHoverClusterKey(node.key)
                    onHoverPartner(null)
                  } else {
                    setHoverClusterKey(null)
                    onHoverPartner(node.items[0].iso3)
                  }
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (isCluster) {
                    setHoverClusterKey(null)
                    onHoverPartner(null)
                    setClusterHoverIso(null)
                    setCluster((cur) =>
                      cur?.key === node.key
                        ? null
                        : { key: node.key, items: node.items, anchorX: node.cx, anchorY: node.cy, anchorR: node.r },
                    )
                  } else {
                    closeCluster()
                    onSelectCountry(node.items[0].iso3)
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    if (isCluster) {
                      setHoverClusterKey(null)
                      onHoverPartner(null)
                      setClusterHoverIso(null)
                      setCluster((cur) =>
                        cur?.key === node.key
                          ? null
                          : { key: node.key, items: node.items, anchorX: node.cx, anchorY: node.cy, anchorR: node.r },
                      )
                    } else {
                      closeCluster()
                      onSelectCountry(node.items[0].iso3)
                    }
                  }
                }}
              >
                {isHovered && <circle cx={node.cx} cy={node.cy} r={r + 4} fill={haloColor} opacity={0.18} />}
                {isCluster && (
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r={r + 3.2}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={1.1}
                    strokeDasharray="2.5 2"
                    opacity={ptOpacity * 0.65}
                  />
                )}
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r={r}
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={isHovered ? 2.2 : isCluster ? 1.8 : 1.4}
                  opacity={ptOpacity}
                />
                {isCluster && (
                  <text
                    x={node.cx}
                    y={node.cy + 3.5}
                    className="trends-scatter-count"
                    fill={strokeColor}
                    textAnchor="middle"
                    opacity={ptOpacity}
                  >
                    {fa(node.items.length)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>

        {!cluster && hoveredClusterNode && (() => {
          const rect = wrapRef.current?.getBoundingClientRect()
          if (!rect) return null
          const vpX = rect.left + hoveredClusterNode.cx
          const vpY = rect.top + hoveredClusterNode.cy
          return (
            <CursorTooltipPortal x={vpX} y={vpY} offsetX={12} offsetY={-120} className="trends-page">
              <div className="trends-chart-tip chart-tip" role="tooltip">
                <p className="chart-tip__label">{fa(hoveredClusterNode.items.length)} شریک هم‌پوشان</p>
                <ul className="chart-tip__list">
                  {hoveredClusterNode.items.map((item) => {
                    const up = item.marketGrowthPct >= 0
                    return (
                      <li key={item.iso3}>
                        <span
                          className="chart-tip__ind chart-tip__ind--dot"
                          style={{ background: up ? 'var(--raw-emerald-600)' : 'var(--raw-red-600)' }}
                          aria-hidden="true"
                        />
                        <span className="chart-tip__name">{item.nameFa}</span>
                        <span className="chart-tip__value">{formatShare(item.sharePct)}</span>
                      </li>
                    )
                  })}
                </ul>
                <p className="chart-tip__foot">
                  <MousePointerClick size={13} aria-hidden="true" /> کلیک برای تفکیک و مشاهده تکی
                </p>
              </div>
            </CursorTooltipPortal>
          )
        })()}

        {!cluster && !hoveredClusterNode && hoveredSinglePartner && (() => {
          const rect = wrapRef.current?.getBoundingClientRect()
          if (!rect) return null
          const bilateralUsd = formatUsd((country.totalValueUsd * hoveredSinglePartner.sharePct) / 100)
          const cx = sx(hoveredSinglePartner.sharePct)
          const cy = sy(hoveredSinglePartner.marketGrowthPct)
          const isGrowing = hoveredSinglePartner.marketGrowthPct >= 0
          return (
            <CursorTooltipPortal x={rect.left + cx} y={rect.top + cy} offsetX={12} offsetY={-120} className="trends-page">
              <div className="trends-chart-tip chart-tip" role="tooltip">
                <p className="chart-tip__label">{hoveredSinglePartner.nameFa}</p>
                <ul className="chart-tip__list">
                  <li>
                    <span className="chart-tip__name">سهم شریک</span>
                    <span className="chart-tip__value">{formatShare(hoveredSinglePartner.sharePct)}</span>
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
                      {hoveredSinglePartner.marketGrowthPct > 0 ? '+' : ''}
                      {hoveredSinglePartner.marketGrowthPct.toLocaleString('fa-IR')}٪
                    </span>
                  </li>
                </ul>
                <p className="chart-tip__foot">
                  <MousePointerClick size={13} aria-hidden="true" /> کلیک برای انتخاب کشور
                </p>
              </div>
            </CursorTooltipPortal>
          )
        })()}

        {cluster && (() => {
          const rect = wrapRef.current?.getBoundingClientRect()
          if (!rect) return null
          const popW = Math.min(254, Math.max(210, Math.round(w * 0.72)))
          const openBelow = cluster.anchorY < h * 0.44
          const svgW = popW - 20
          return (
            <CursorTooltipPortal
              x={rect.left + cluster.anchorX}
              y={rect.top + cluster.anchorY}
              offsetX={-Math.round(popW / 2)}
              offsetY={openBelow ? Math.round(cluster.anchorR + 8) : -196}
              interactive
              className="trends-page"
            >
              <div
                className="trends-scatter-cluster"
                dir="rtl"
                role="dialog"
                aria-label={`شرکای هم‌پوشان (${fa(cluster.items.length)})`}
                style={{ width: `${popW}px` }}
              >
                <div className="trends-scatter-cluster__head">
                  <b>شرکای هم‌پوشان ({fa(cluster.items.length)})</b>
                  <button type="button" className="trends-scatter-cluster__close" aria-label="بستن" onClick={closeCluster}>
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>

                <ClusterZoomSvg
                  countryTotalUsd={country.totalValueUsd}
                  items={cluster.items}
                  width={svgW}
                  hoverIso={clusterHoverIso}
                  onHover={(iso) => {
                    setClusterHoverIso(iso)
                    onHoverPartner(iso)
                  }}
                  onSelect={(iso) => {
                    closeCluster()
                    onSelectCountry(iso)
                  }}
                />
              </div>
            </CursorTooltipPortal>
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
  horizon = '12m',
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
  horizon?: TradeTimeHorizon
  commodityLabel: string
  monthlySeries: MonthlyPoint[]
  highlightMonthIndex?: number | null
  growthCompareLabel?: string
  showAllPartners: boolean
  onSelectCountry: (iso3: string, switchFlow?: boolean) => void
}) {
  const [donutHover, setDonutHover] = useState<string | null>(null)
  const [scatterHover, setScatterHover] = useState<string | null>(null)
  const [mapHover, setMapHover] = useState<string | null>(null)
  const donutMaskId = useId()
  const flowLabel = flow === 'import' ? 'واردات' : 'صادرات'
  const usd = formatUsd(country.totalValueUsd)
  const wt = formatWeight(country.totalWeightTonnes)
  const yoy = country.yoyGrowthPct

  const visiblePartners = useMemo(
    () => (showAllPartners ? country.partners : country.partners.slice(0, 8)),
    [country.partners, showAllPartners],
  )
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
      <div className="trends-sidecard__head trends-sidecard__head--country">
        <div className="trends-sidecard__identity">
          <h3 className="trends-country-title">{country.nameFa}</h3>
          <span className="trends-rank-tag">رتبه {fa(country.rank)}</span>
        </div>
      </div>

      <div className="trends-share-row">
        <span className="trends-share-row__label">
          <PieChart size={14} aria-hidden="true" />
          <span>سهم از {flowLabel}</span>
        </span>
        <strong className="trends-share-row__val">{formatShare(country.sharePct)}</strong>
      </div>

      <div className="trends-kpi-trio">
        <div className="trends-kpi-tile">
          <span className="trends-kpi-tile__label">ارزش</span>
          <strong className="trends-kpi-tile__val">
            {usd.value} <span className="trends-kpi-tile__unit">{usd.unit}</span>
          </strong>
        </div>
        <div className="trends-kpi-tile">
          <span className="trends-kpi-tile__label">وزن</span>
          <strong className="trends-kpi-tile__val">
            {wt.value} <span className="trends-kpi-tile__unit">{wt.unit}</span>
          </strong>
        </div>
        <div
          className="trends-kpi-tile"
          title={`تغییر ${growthCompareLabel}`}
          aria-label={
            yoy !== null
              ? `تغییر ${growthCompareLabel} ${yoy >= 0 ? 'افزایش' : 'کاهش'} ${Math.abs(yoy).toLocaleString('fa-IR')} درصد`
              : `تغییر ${growthCompareLabel} نامشخص`
          }
        >
          <span className="trends-kpi-tile__label">
            تغییر
            <InfoGuideTip text={`تغییر ${growthCompareLabel}`} iconSize={12} portalClassName="trends-page" />
          </span>
          {yoy !== null ? (
            <strong className={`trends-kpi-tile__val trends-kpi-tile__val--delta ${yoy >= 0 ? 'is-up' : 'is-down'}`} dir="ltr">
              {yoy >= 0 ? <ArrowUp size={13} strokeWidth={2.4} aria-hidden="true" /> : <ArrowDown size={13} strokeWidth={2.4} aria-hidden="true" />}
              {Math.abs(yoy).toLocaleString('fa-IR')}٪
            </strong>
          ) : (
            <strong className="trends-kpi-tile__val">—</strong>
          )}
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
      horizon={horizon}
      country={country}
      byIso={byIso}
      visiblePartners={visiblePartners}
      hoverPartner={mapHoverPartner}
      onHoverPartner={setMapHover}
      onSelectCountry={onSelectCountry}
      side={sideCard}
      trendCard={
        <MonthlyTrendCard
          series={monthlySeries}
          basis="value"
          flow={flow}
          horizon={horizon}
          commodityLabel={commodityLabel}
          scopeLabel={country.nameFa}
          highlightMonthIndex={highlightMonthIndex}
        />
      }
      scatterCard={
        <PartnerScatterCard
          country={country}
          partners={visiblePartners}
          hoverPartner={scatterHover}
          onHoverPartner={setScatterHover}
          onSelectCountry={onSelectCountry}
        />
      }
    />
  )
}
