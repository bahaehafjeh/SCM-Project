import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode, WheelEvent as ReactWheelEvent } from 'react'
import { LocateFixed, Minus, Plus } from '../../components/ui/icons'
import { KNOWLEDGE_GRAPH_EDGES, KNOWLEDGE_GRAPH_NODES } from '../../data/dataStatus'
import type { GraphEdgeDef, GraphNodeDef, GraphZoneId } from '../../data/dataStatus'
import { CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { formatNumber } from '../../lib/format'
import { useIsDarkTheme } from '../../lib/useIsDarkTheme'

interface Point {
  x: number
  y: number
}

interface Camera {
  zoom: number
  panX: number
  panY: number
}

const WORLD_W = 1600
const WORLD_H = 960
const CENTER: Point = { x: 800, y: 482 }

const R_ROOT = 24
const R_HUB = 96
const R_ENTITY = 228

const MIN_ZOOM = 0.6
const MAX_ZOOM = 2.2

interface SectorMeta {
  id: GraphZoneId
  title: string
  hubAngleDeg: number
}

const SECTORS: Record<GraphZoneId, SectorMeta> = {
  analytics: {
    id: 'analytics',
    title: 'تجارت و تحلیل',
    hubAngleDeg: -50,
  },
  base: {
    id: 'base',
    title: 'داده‌های پایه',
    hubAngleDeg: -140,
  },
  transport: {
    id: 'transport',
    title: 'حمل‌ونقل',
    hubAngleDeg: 98,
  },
}

const SECTOR_ORDER: GraphZoneId[] = ['analytics', 'base', 'transport']

// Carefully balanced angles matching the organic sunburst composition (no vertical crowding)
const ENTITY_ANGLES_DEG: Record<string, number> = {
  // Top-right sector (analytics): 4 entities
  GlobalTradeFlow: -78,
  TradeFlow: -55,
  TradeRoute: -32,
  RouteScenario: -9,

  // Top-left sector (base): 3 entities
  CommodityGroup: -112,
  Commodity: -138,
  Country: -165,

  // Bottom sector (transport): 5 entities
  Port: 22,
  Route: 52,
  Chokepoint: 84,
  RouteZone: 122,
  TransportMode: 156,
}

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val))
const degToRad = (deg: number) => (deg * Math.PI) / 180

function polar(deg: number, r: number): Point {
  const rad = degToRad(deg)
  return {
    x: CENTER.x + Math.cos(rad) * r,
    y: CENTER.y + Math.sin(rad) * r,
  }
}

function offsetPointAlong(from: Point, toward: Point, dist: number): Point {
  const dx = toward.x - from.x
  const dy = toward.y - from.y
  const len = Math.hypot(dx, dy) || 1
  return { x: from.x + (dx / len) * dist, y: from.y + (dy / len) * dist }
}

function normAngleDeg(deg: number): number {
  let d = deg % 360
  if (d > 180) d -= 360
  if (d <= -180) d += 360
  return d
}

// Keep every radial text label strictly upright across both hemispheres
function radialTextTransform(deg: number): { rot: number; isRight: boolean } {
  const a = normAngleDeg(deg)
  if (a > -90 && a <= 90) {
    return { rot: a, isRight: true }
  }
  return { rot: a + 180, isRight: false }
}

function makeTrunkPath(hubDeg: number): string {
  const p0 = polar(hubDeg, R_ROOT + 1)
  const p3 = polar(hubDeg, R_HUB)
  const curveShift = hubDeg > 0 ? -18 : hubDeg < -90 ? -14 : 14
  const c1 = polar(hubDeg + curveShift * 0.65, R_ROOT + 24)
  const c2 = polar(hubDeg + curveShift * 0.25, R_HUB - 28)
  return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`
}

// Botanical S-curve flowing naturally from each hub dot outward to its entity dot
function makeOrganicBranch(hubDeg: number, entityDeg: number): string {
  const p0 = polar(hubDeg, R_HUB)
  const p3 = polar(entityDeg, R_ENTITY)
  const c1 = polar(hubDeg, R_HUB + (R_ENTITY - R_HUB) * 0.42)
  const c2 = polar(entityDeg, R_HUB + (R_ENTITY - R_HUB) * 0.54)
  return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`
}

function makeCrossLink(edge: GraphEdgeDef, pA: Point, pB: Point, idx: number): { d: string; mid: Point } {
  if (edge.from === edge.to) {
    const deg = ENTITY_ANGLES_DEG[edge.from] ?? 0
    const sPt = polar(deg - 3, R_ENTITY - 6)
    const ePt = polar(deg + 3, R_ENTITY - 8.5)
    const c1 = polar(deg - 11, R_ENTITY - 56)
    const c2 = polar(deg + 11, R_ENTITY - 56)
    const mid = polar(deg, R_ENTITY - 44)
    return {
      d: `M ${sPt.x.toFixed(1)} ${sPt.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${ePt.x.toFixed(1)} ${ePt.y.toFixed(1)}`,
      mid,
    }
  }
  const mx = (pA.x + pB.x) / 2
  const my = (pA.y + pB.y) / 2
  const pull = 0.62 + ((idx % 5) - 2) * 0.06
  const ctrl: Point = {
    x: mx + (CENTER.x - mx) * pull,
    y: my + (CENTER.y - my) * pull,
  }
  // Offset slightly outside dot radius so directional arrowheads sit cleanly at dot edge
  const sPt = offsetPointAlong(pA, ctrl, 7.5)
  const ePt = offsetPointAlong(pB, ctrl, 9.5)
  const mid: Point = {
    x: 0.25 * sPt.x + 0.5 * ctrl.x + 0.25 * ePt.x,
    y: 0.25 * sPt.y + 0.5 * ctrl.y + 0.25 * ePt.y,
  }
  return {
    d: `M ${sPt.x.toFixed(1)} ${sPt.y.toFixed(1)} Q ${ctrl.x.toFixed(1)} ${ctrl.y.toFixed(1)} ${ePt.x.toFixed(1)} ${ePt.y.toFixed(1)}`,
    mid,
  }
}

export function SunburstKnowledgeGraph({
  selectedId,
  onSelectNode,
  matchedIds,
  matchedEdgeIds,
  viewSwitch,
  sideInspector,
  sideReopen,
  compactLayout,
}: {
  selectedId: string | null
  onSelectNode: (id: string | null) => void
  matchedIds: Set<string> | null
  matchedEdgeIds: Set<string> | null
  viewSwitch: ReactNode
  sideInspector: ReactNode
  sideReopen: ReactNode
  compactLayout: boolean
}) {
  const isDark = useIsDarkTheme()
  const outgoingEdgeColor = isDark ? '#60a5fa' : '#416dff'
  const incomingEdgeColor = isDark ? '#fb923c' : '#ea580c'

  const [hoverNodeId, setHoverNodeId] = useState<string | null>(null)
  const [hoverZoneId, setHoverZoneId] = useState<GraphZoneId | null>(null)
  const [hoverEdge, setHoverEdge] = useState<{ id: string; x: number; y: number } | null>(null)
  const [camera, setCamera] = useState<Camera>({ zoom: 1, panX: 0, panY: 0 })
  const [isPanning, setIsPanning] = useState(false)

  const svgRef = useRef<SVGSVGElement>(null)
  const targetCamRef = useRef<Camera>({ zoom: 1, panX: 0, panY: 0 })
  const displayCamRef = useRef<Camera>({ zoom: 1, panX: 0, panY: 0 })
  const rafRef = useRef<number | null>(null)
  const lastFrameRef = useRef<number>(0)
  const panRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null)
  const suppressClickRef = useRef(false)

  const focusNodeId = hoverNodeId ?? selectedId

  const nodeMap = useMemo(
    () => Object.fromEntries(KNOWLEDGE_GRAPH_NODES.map((n) => [n.id, n])) as Record<string, GraphNodeDef>,
    [],
  )

  const connectedMap = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const n of KNOWLEDGE_GRAPH_NODES) map.set(n.id, new Set([n.id]))
    for (const e of KNOWLEDGE_GRAPH_EDGES) {
      map.get(e.from)?.add(e.to)
      map.get(e.to)?.add(e.from)
    }
    return map
  }, [])

  const focusNodeDirMap = useMemo(() => {
    const map = new Map<string, 'in' | 'out' | 'both'>()
    if (!focusNodeId) return map
    for (const e of KNOWLEDGE_GRAPH_EDGES) {
      if (e.from === focusNodeId && e.to !== focusNodeId) {
        map.set(e.to, map.get(e.to) === 'in' ? 'both' : 'out')
      } else if (e.to === focusNodeId && e.from !== focusNodeId) {
        map.set(e.from, map.get(e.from) === 'out' ? 'both' : 'in')
      }
    }
    return map
  }, [focusNodeId])

  const firstNodeByZone = useMemo(() => {
    const out: Partial<Record<GraphZoneId, string>> = {}
    for (const n of KNOWLEDGE_GRAPH_NODES) {
      if (!out[n.zone]) out[n.zone] = n.id
    }
    return out
  }, [])

  const entityItems = useMemo(() => {
    return KNOWLEDGE_GRAPH_NODES.map((node) => {
      const deg = ENTITY_ANGLES_DEG[node.id] ?? 0
      const sector = SECTORS[node.zone]
      const pos = polar(deg, R_ENTITY)
      const branchD = makeOrganicBranch(sector.hubAngleDeg, deg)
      const { rot, isRight } = radialTextTransform(deg)
      return { node, sector, deg, pos, branchD, rot, isRight }
    })
  }, [])

  const entityPosMap = useMemo(
    () => Object.fromEntries(entityItems.map((item) => [item.node.id, item.pos])) as Record<string, Point>,
    [entityItems],
  )

  const crossLinks = useMemo(() => {
    return KNOWLEDGE_GRAPH_EDGES.map((edge, idx) => {
      const pA = entityPosMap[edge.from]
      const pB = entityPosMap[edge.to]
      if (!pA || !pB) return null
      const { d, mid } = makeCrossLink(edge, pA, pB, idx)
      return { edge, d, mid }
    }).filter((x): x is { edge: GraphEdgeDef; d: string; mid: Point } => x !== null)
  }, [entityPosMap])

  const trunks = useMemo(
    () =>
      SECTOR_ORDER.map((zId) => {
        const sector = SECTORS[zId]
        return { sector, pos: polar(sector.hubAngleDeg, R_HUB), d: makeTrunkPath(sector.hubAngleDeg) }
      }),
    [],
  )

  const animateCamera = useCallback((patch: Partial<Camera>, immediate = false) => {
    const prev = targetCamRef.current
    const next: Camera = {
      zoom: clamp(patch.zoom ?? prev.zoom, MIN_ZOOM, MAX_ZOOM),
      panX: clamp(patch.panX ?? prev.panX, -520, 520),
      panY: clamp(patch.panY ?? prev.panY, -340, 340),
    }
    targetCamRef.current = next
    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (immediate || reduced) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      displayCamRef.current = next
      setCamera(next)
      return
    }
    if (rafRef.current !== null) return
    lastFrameRef.current = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastFrameRef.current) / 1000))
      lastFrameRef.current = now
      const a = 1 - Math.exp(-dt * 12)
      const cur = displayCamRef.current
      const tgt = targetCamRef.current
      const done =
        Math.abs(tgt.zoom - cur.zoom) < 0.0008 &&
        Math.abs(tgt.panX - cur.panX) < 0.15 &&
        Math.abs(tgt.panY - cur.panY) < 0.15
      if (done) {
        displayCamRef.current = tgt
        setCamera(tgt)
        rafRef.current = null
        return
      }
      const upd = {
        zoom: cur.zoom + (tgt.zoom - cur.zoom) * a,
        panX: cur.panX + (tgt.panX - cur.panX) * a,
        panY: cur.panY + (tgt.panY - cur.panY) * a,
      }
      displayCamRef.current = upd
      setCamera(upd)
      rafRef.current = requestAnimationFrame(step)
    }
    rafRef.current = requestAnimationFrame(step)
  }, [])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    setHoverEdge(null)
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: targetCamRef.current.panX,
      origY: targetCamRef.current.panY,
      moved: false,
    }
    setIsPanning(true)
  }

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = panRef.current
    if (!p || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const scale = Math.max(
      WORLD_W / displayCamRef.current.zoom / Math.max(rect.width, 1),
      WORLD_H / displayCamRef.current.zoom / Math.max(rect.height, 1),
    )
    const dx = (e.clientX - p.startX) * scale
    const dy = (e.clientY - p.startY) * scale
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) p.moved = true
    animateCamera({ panX: p.origX + dx, panY: p.origY + dy }, true)
  }

  const onPointerUp = () => {
    if (panRef.current?.moved) suppressClickRef.current = true
    panRef.current = null
    setIsPanning(false)
  }

  const onWheel = (e: ReactWheelEvent<SVGSVGElement>) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    animateCamera({ zoom: targetCamRef.current.zoom + (e.deltaY < 0 ? 0.16 : -0.16) })
  }

  const hoveredEdgeObj = hoverEdge
    ? (KNOWLEDGE_GRAPH_EDGES.find((e) => e.id === hoverEdge.id) ?? null)
    : null
  const hoveredEdgeIsIncoming =
    hoveredEdgeObj !== null &&
    matchedEdgeIds === null &&
    focusNodeId !== null &&
    hoveredEdgeObj.to === focusNodeId &&
    hoveredEdgeObj.from !== focusNodeId
  const hoveredEdgeIsOutgoing =
    hoveredEdgeObj !== null &&
    matchedEdgeIds === null &&
    focusNodeId !== null &&
    hoveredEdgeObj.from === focusNodeId
  const isAnyFocus = matchedIds !== null || focusNodeId !== null || hoverZoneId !== null

  const vbW = WORLD_W / camera.zoom
  const vbH = WORLD_H / camera.zoom
  const vbX = (WORLD_W - vbW) / 2 - camera.panX
  const vbY = (WORLD_H - vbH) / 2 - camera.panY

  return (
    <div className="kg-stage-shell">
      <div className="kg-canvas kg-sunburst-canvas">
        <svg
          ref={svgRef}
          viewBox={`${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`}
          className={`kg-svg kg-sunburst-svg ${isPanning ? 'is-panning' : ''}`}
          role="img"
          aria-label="نمای تابشی گراف دانش زنجیره تأمین با ۳ حوزه، ۱۲ موجودیت و ۲۵ رابطه"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={() => {
            setHoverEdge(null)
            setHoverNodeId(null)
            setHoverZoneId(null)
            if (panRef.current) onPointerUp()
          }}
          onWheel={onWheel}
          onClick={() => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false
              return
            }
            onSelectNode(null)
          }}
        >
          <defs>
            <marker
              id="kg-sb-arrow-out"
              viewBox="0 0 10 10"
              refX="8.2"
              refY="5"
              markerWidth="6.2"
              markerHeight="6.2"
              orient="auto-start-reverse"
            >
              <path d="M 0.5 1.5 L 9.2 5 L 0.5 8.5 L 2.2 5 z" fill={outgoingEdgeColor} />
            </marker>
            <marker
              id="kg-sb-arrow-in"
              viewBox="0 0 10 10"
              refX="8.2"
              refY="5"
              markerWidth="6.2"
              markerHeight="6.2"
              orient="auto-start-reverse"
            >
              <path d="M 0.5 1.5 L 9.2 5 L 0.5 8.5 L 2.2 5 z" fill={incomingEdgeColor} />
            </marker>
          </defs>

          {/* Inactive Cross-Entity Links (Neutral) */}
          <g className="kg-sb-cross-layer kg-sb-cross-base">
            {crossLinks.map(({ edge, d }) => {
              const isHoverEdge = hoverEdge?.id === edge.id
              const isSearchMatch = matchedEdgeIds !== null && matchedEdgeIds.has(edge.id)
              const isNodeMatch =
                matchedEdgeIds === null &&
                focusNodeId !== null &&
                (edge.from === focusNodeId || edge.to === focusNodeId)
              if (isHoverEdge || isSearchMatch || isNodeMatch) return null

              const isDim = isAnyFocus && hoverZoneId === null

              return (
                <g
                  key={edge.id}
                  className="kg-sb-cross-group"
                  onMouseEnter={(ev) => {
                    if (!panRef.current) setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })
                  }}
                  onMouseMove={(ev) => {
                    if (!panRef.current) setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })
                  }}
                  onMouseLeave={() => setHoverEdge(null)}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onSelectNode(edge.from)
                  }}
                >
                  <path
                    d={d}
                    fill="none"
                    className={`kg-sb-cross ${isDim ? 'is-dim' : ''}`}
                  />
                  <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
                </g>
              )
            })}
          </g>

          {/* Primary Trunk Curves: Center Root → 3 Domain Hubs (Neutral) */}
          <g className="kg-sb-trunks">
            {trunks.map(({ sector, d }) => {
              const isZoneActive =
                hoverZoneId === sector.id ||
                (focusNodeId !== null && nodeMap[focusNodeId]?.zone === sector.id)
              const isDim = isAnyFocus && !isZoneActive && matchedIds === null
              return (
                <path
                  key={`trunk-${sector.id}`}
                  d={d}
                  fill="none"
                  strokeWidth={isZoneActive ? 2.2 : 1.6}
                  strokeLinecap="round"
                  className={`kg-sb-branch kg-sb-trunk ${isZoneActive ? 'is-active' : ''} ${isDim ? 'is-dim' : ''}`}
                />
              )
            })}
          </g>

          {/* Organic Sweeping Branches: Hub → Entity Dots (Neutral) */}
          <g className="kg-sb-branches">
            {entityItems.map(({ node, branchD }) => {
              const isSelected = selectedId === node.id
              const isHovered = hoverNodeId === node.id
              const isConnected = focusNodeId ? connectedMap.get(focusNodeId)?.has(node.id) : false
              const isZoneHover = hoverZoneId === node.zone
              const isSearchMatch = matchedIds ? matchedIds.has(node.id) : false
              const isActive = isSelected || isHovered || isConnected || isZoneHover || isSearchMatch
              const isDim = isAnyFocus && !isActive
              return (
                <path
                  key={`br-${node.id}`}
                  d={branchD}
                  fill="none"
                  strokeWidth={isSelected || isHovered ? 2 : 1.25}
                  strokeLinecap="round"
                  className={`kg-sb-branch ${isActive ? 'is-active' : ''} ${isDim ? 'is-dim' : ''}`}
                />
              )
            })}
          </g>

          {/* Active / Directional Cross-Entity Links Layer (On Top of Trunks & Branches) */}
          <g className="kg-sb-cross-layer kg-sb-cross-active">
            {crossLinks.map(({ edge, d }) => {
              const isHoverEdge = hoverEdge?.id === edge.id
              const isSearchMatch = matchedEdgeIds !== null && matchedEdgeIds.has(edge.id)
              const isNodeMatch =
                matchedEdgeIds === null &&
                focusNodeId !== null &&
                (edge.from === focusNodeId || edge.to === focusNodeId)
              if (!isHoverEdge && !isSearchMatch && !isNodeMatch) return null

              const isIncoming =
                matchedEdgeIds === null &&
                focusNodeId !== null &&
                edge.to === focusNodeId &&
                edge.from !== focusNodeId
              const dirClass = isIncoming ? 'is-in' : 'is-out'

              return (
                <g
                  key={`${edge.id}-active`}
                  className={`kg-sb-cross-group is-active ${dirClass}`}
                  onMouseEnter={(ev) => {
                    if (!panRef.current) setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })
                  }}
                  onMouseMove={(ev) => {
                    if (!panRef.current) setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })
                  }}
                  onMouseLeave={() => setHoverEdge(null)}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onSelectNode(edge.from)
                  }}
                >
                  <path
                    d={d}
                    fill="none"
                    className={`kg-sb-cross is-active ${dirClass} ${isHoverEdge ? 'is-hovered' : ''}`}
                    markerEnd={isIncoming ? 'url(#kg-sb-arrow-in)' : 'url(#kg-sb-arrow-out)'}
                  />
                  <path d={d} fill="none" stroke="transparent" strokeWidth={13} />
                </g>
              )
            })}
          </g>

          {/* 3 Solid Domain Hub Nodes (Neutral) */}
          <g className="kg-sb-hubs">
            {trunks.map(({ sector, pos }) => {
              const isZoneActive =
                hoverZoneId === sector.id ||
                (focusNodeId !== null && nodeMap[focusNodeId]?.zone === sector.id)
              const isDim = isAnyFocus && !isZoneActive && matchedIds === null
              return (
                <g
                  key={`hub-${sector.id}`}
                  transform={`translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`}
                  className={`kg-sb-hub ${isZoneActive ? 'is-active' : ''} ${isDim ? 'is-dim' : ''}`}
                  onMouseEnter={() => setHoverZoneId(sector.id)}
                  onMouseLeave={() => setHoverZoneId(null)}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    const first = firstNodeByZone[sector.id]
                    if (first) onSelectNode(first)
                  }}
                >
                  <circle r={15} fill="transparent" />
                  <circle r={isZoneActive ? 8.2 : 6.6} className="kg-sb-hub__dot" />
                  <text y={-12} textAnchor="middle" className="kg-sb-hub__label">
                    {sector.title}
                  </text>
                </g>
              )
            })}
          </g>

          {/* 12 Entity Dots + Radially Aligned Upright Labels */}
          <g className="kg-sb-entities">
            {entityItems.map(({ node, pos, rot, isRight }) => {
              const isSelected = selectedId === node.id
              const isHovered = hoverNodeId === node.id
              const isConnected = focusNodeId ? connectedMap.get(focusNodeId)?.has(node.id) : true
              const isSearchMatch = matchedIds ? matchedIds.has(node.id) : true
              const hoveredEdgeTouches =
                hoveredEdgeObj !== null &&
                (hoveredEdgeObj.from === node.id || hoveredEdgeObj.to === node.id)
              const isDim =
                matchedIds !== null
                  ? !isSearchMatch && !isHovered
                  : hoverZoneId !== null
                    ? node.zone !== hoverZoneId && !isHovered
                    : focusNodeId !== null && !isConnected && !hoveredEdgeTouches

              const relDir =
                matchedEdgeIds === null && focusNodeId !== null && node.id !== focusNodeId
                  ? focusNodeDirMap.get(node.id)
                  : undefined
              const dirDotColor =
                relDir === 'in'
                  ? incomingEdgeColor
                  : relDir === 'out'
                    ? outgoingEdgeColor
                    : undefined

              const dotR = isSelected ? 7.2 : isHovered ? 6.5 : relDir ? 6.0 : 5.4
              const labelX = isRight ? 12 : -12

              return (
                <g
                  key={node.id}
                  transform={`translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`}
                  className={`kg-sb-entity ${isSelected ? 'is-selected' : ''} ${
                    relDir === 'in' ? 'is-in' : relDir === 'out' ? 'is-out' : ''
                  } ${isDim ? 'is-dim' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.labelFa} (${node.labelEn})`}
                  onMouseEnter={() => {
                    setHoverEdge(null)
                    if (!panRef.current) setHoverNodeId(node.id)
                  }}
                  onMouseLeave={() => setHoverNodeId(null)}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onSelectNode(selectedId === node.id ? null : node.id)
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault()
                      onSelectNode(selectedId === node.id ? null : node.id)
                    }
                  }}
                >
                  <circle r={15} fill="transparent" />
                  {(isSelected || isHovered || dirDotColor) && (
                    <circle
                      r={dotR + 5}
                      className="kg-sb-entity__halo"
                      style={dirDotColor ? { fill: dirDotColor, opacity: 0.16 } : undefined}
                    />
                  )}
                  <circle
                    r={dotR}
                    className="kg-sb-entity__dot"
                    style={dirDotColor ? { fill: dirDotColor } : undefined}
                  />
                  <g transform={`rotate(${rot.toFixed(1)})`}>
                    <text
                      x={labelX}
                      y={4.2}
                      textAnchor={isRight ? 'start' : 'end'}
                      className={`kg-sb-entity__label ${isSelected ? 'is-selected' : ''}`}
                    >
                      {node.labelFa}
                    </text>
                  </g>
                </g>
              )
            })}
          </g>

          {/* Central Root Node (Neutral) */}
          <g className="kg-sb-root" pointerEvents="none">
            <circle cx={CENTER.x} cy={CENTER.y} r={R_ROOT} className="kg-sb-root__dot" />
            <text x={CENTER.x} y={CENTER.y - R_ROOT - 9} textAnchor="middle" className="kg-sb-root__label">
              گراف دانش
            </text>
          </g>

          {/* Hovered Active Edge Label (mirrors simple graph view) */}
          {hoveredEdgeObj && (() => {
            const found = crossLinks.find((item) => item.edge.id === hoveredEdgeObj.id)
            if (!found) return null
            const dirClass = hoveredEdgeIsIncoming ? 'is-in' : 'is-out'
            return (
              <text
                x={found.mid.x}
                y={found.mid.y - 7}
                textAnchor="middle"
                className={`kg-edge-label ${dirClass}`}
              >
                {hoveredEdgeObj.labelFa}
              </text>
            )
          })()}
        </svg>

        {/* Top-left (RTL end): View Switcher + Vertical Zoom Controls */}
        <div
          className="kg-float-left-stack"
          onMouseEnter={() => {
            setHoverEdge(null)
            setHoverNodeId(null)
            setHoverZoneId(null)
          }}
        >
          {viewSwitch}
          <div className="kg-zoom-vertical" role="group" aria-label="بزرگ‌نمایی">
            <button
              type="button"
              className="kg-glass-btn"
              aria-label="بزرگ‌نمایی"
              title="بزرگ‌نمایی"
              onClick={() => animateCamera({ zoom: targetCamRef.current.zoom + 0.18 })}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="kg-glass-btn"
              aria-label="کوچک‌نمایی"
              title="کوچک‌نمایی"
              onClick={() => animateCamera({ zoom: targetCamRef.current.zoom - 0.18 })}
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="kg-glass-btn"
              aria-label="بازگشت به نمای کامل"
              title="بازگشت به نمای کامل"
              onClick={() => animateCamera({ zoom: 1, panX: 0, panY: 0 })}
            >
              <LocateFixed size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Bottom Legend Bar: Incoming & Outgoing only */}
        <div className="kg-sb-legend" aria-label="راهنمای روابط ورودی و خروجی">
          <span className="kg-sb-legend__item">
            <svg width="26" height="10" viewBox="0 0 26 10" className="kg-sb-legend__arrow" aria-hidden="true">
              <line x1="2" y1="5" x2="20" y2="5" stroke={outgoingEdgeColor} strokeWidth="2.2" strokeLinecap="round" />
              <path d="M 16.5 1.5 L 24.5 5 L 16.5 8.5 L 18.4 5 z" fill={outgoingEdgeColor} />
            </svg>
            <span>خروجی</span>
          </span>
          <span className="kg-sb-legend__item">
            <svg width="26" height="10" viewBox="0 0 26 10" className="kg-sb-legend__arrow" aria-hidden="true">
              <line x1="2" y1="5" x2="20" y2="5" stroke={incomingEdgeColor} strokeWidth="2.2" strokeLinecap="round" />
              <path d="M 16.5 1.5 L 24.5 5 L 16.5 8.5 L 18.4 5 z" fill={incomingEdgeColor} />
            </svg>
            <span>ورودی</span>
          </span>
          <span className="kg-sb-legend__item">
            <span className="kg-sb-legend__dash" aria-hidden="true" />
            <span>پیوندهای موجود ({formatNumber(KNOWLEDGE_GRAPH_EDGES.length)})</span>
          </span>
        </div>

        {!compactLayout && (sideInspector || sideReopen)}
      </div>

      {compactLayout && <div className="kg-compact-side">{sideInspector}</div>}

      {hoveredEdgeObj && hoverEdge && hoverEdge.x > 0 && (
        <CursorTooltipPortal x={hoverEdge.x} y={hoverEdge.y}>
          <div className="kg-edge-tooltip">
            <div className="kg-edge-tooltip__title">
              <span>{hoveredEdgeObj.labelFa}</span>
              {(hoveredEdgeIsIncoming || hoveredEdgeIsOutgoing) && (
                <span
                  className={`kg-edge-tooltip__dir ${hoveredEdgeIsIncoming ? 'is-in' : 'is-out'}`}
                  style={{ color: hoveredEdgeIsIncoming ? incomingEdgeColor : outgoingEdgeColor }}
                >
                  {hoveredEdgeIsIncoming ? 'ورودی' : 'خروجی'}
                </span>
              )}
            </div>
            <div className="kg-edge-tooltip__path">
              <span>{nodeMap[hoveredEdgeObj.from]?.labelFa}</span>
              <span className="kg-edge-tooltip__arrow" aria-hidden="true">
                ←
              </span>
              <span>{nodeMap[hoveredEdgeObj.to]?.labelFa}</span>
            </div>
            <div className="kg-edge-tooltip__code latin">{hoveredEdgeObj.label}</div>
          </div>
        </CursorTooltipPortal>
      )}
    </div>
  )
}
