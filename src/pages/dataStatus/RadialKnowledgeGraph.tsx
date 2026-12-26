import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode, WheelEvent as ReactWheelEvent } from 'react'
import { LocateFixed, Minus, Plus } from '../../components/ui/icons'
import { KNOWLEDGE_GRAPH_EDGES, KNOWLEDGE_GRAPH_NODES } from '../../data/dataStatus'
import type { GraphEdgeDef, GraphNodeDef, GraphZoneId } from '../../data/dataStatus'
import { CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { formatNumber } from '../../lib/format'

interface Point {
  x: number
  y: number
}

interface Camera {
  zoom: number
  panX: number
  panY: number
}

interface CubicCurve {
  p0: Point
  p1: Point
  p2: Point
  p3: Point
  d: string
}

const WORLD_W = 1480
const WORLD_H = 740
const MIN_ZOOM = 0.65
const MAX_ZOOM = 2.1

const ROOT_CENTER: Point = { x: 740, y: 422 }
const ROOT_RADIUS = 46

interface RadialZoneMeta {
  id: GraphZoneId
  title: string
  ringColor: string
  hub: Point
  hubRadius: number
}

const RADIAL_ZONES: Record<GraphZoneId, RadialZoneMeta> = {
  analytics: {
    id: 'analytics',
    title: 'تجارت و تحلیل',
    ringColor: '#3730a3',
    hub: { x: 740, y: 210 },
    hubRadius: 24,
  },
  base: {
    id: 'base',
    title: 'داده‌های پایه',
    ringColor: '#0f766e',
    hub: { x: 545, y: 462 },
    hubRadius: 24,
  },
  transport: {
    id: 'transport',
    title: 'حمل‌ونقل',
    ringColor: '#b45309',
    hub: { x: 935, y: 462 },
    hubRadius: 24,
  },
}

const ZONE_ORDER: GraphZoneId[] = ['analytics', 'base', 'transport']

interface NodePlacement {
  pos: Point
  side: 'left' | 'right'
}

const LEAF_PLACEMENTS: Record<string, NodePlacement> = {
  // Top hub (analytics): symmetric 2 left, 2 right
  GlobalTradeFlow: { pos: { x: 396, y: 84 }, side: 'left' },
  RouteScenario: { pos: { x: 360, y: 184 }, side: 'left' },
  TradeFlow: { pos: { x: 1084, y: 84 }, side: 'right' },
  TradeRoute: { pos: { x: 1120, y: 184 }, side: 'right' },

  // Bottom-left hub (base): 3 entities fanning left
  Country: { pos: { x: 264, y: 356 }, side: 'left' },
  Commodity: { pos: { x: 238, y: 468 }, side: 'left' },
  CommodityGroup: { pos: { x: 264, y: 580 }, side: 'left' },

  // Bottom-right hub (transport): 5 entities fanning right
  Port: { pos: { x: 1204, y: 318 }, side: 'right' },
  Route: { pos: { x: 1234, y: 392 }, side: 'right' },
  Chokepoint: { pos: { x: 1244, y: 468 }, side: 'right' },
  RouteZone: { pos: { x: 1228, y: 544 }, side: 'right' },
  TransportMode: { pos: { x: 1196, y: 620 }, side: 'right' },
}

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val))

function cubicAt(c: CubicCurve, t: number): Point {
  const mt = 1 - t
  return {
    x: mt * mt * mt * c.p0.x + 3 * mt * mt * t * c.p1.x + 3 * mt * t * t * c.p2.x + t * t * t * c.p3.x,
    y: mt * mt * mt * c.p0.y + 3 * mt * mt * t * c.p1.y + 3 * mt * t * t * c.p2.y + t * t * t * c.p3.y,
  }
}

function cubicTangentDeg(c: CubicCurve, t: number): number {
  const mt = 1 - t
  const dx =
    3 * mt * mt * (c.p1.x - c.p0.x) +
    6 * mt * t * (c.p2.x - c.p1.x) +
    3 * t * t * (c.p3.x - c.p2.x)
  const dy =
    3 * mt * mt * (c.p1.y - c.p0.y) +
    6 * mt * t * (c.p2.y - c.p1.y) +
    3 * t * t * (c.p3.y - c.p2.y)
  return (Math.atan2(dy, dx) * 180) / Math.PI
}

function uprightDeg(deg: number): number {
  if (deg > 90) return deg - 180
  if (deg < -90) return deg + 180
  return deg
}

function makeTrunkCurve(zone: RadialZoneMeta): CubicCurve {
  const dx = zone.hub.x - ROOT_CENTER.x
  const dy = zone.hub.y - ROOT_CENTER.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  const p0 = { x: ROOT_CENTER.x + ux * (ROOT_RADIUS + 4), y: ROOT_CENTER.y + uy * (ROOT_RADIUS + 4) }
  const p3 = { x: zone.hub.x - ux * (zone.hubRadius + 4), y: zone.hub.y - uy * (zone.hubRadius + 4) }
  const midX = (p0.x + p3.x) / 2
  const midY = (p0.y + p3.y) / 2
  // Slight gentle arch matching reference trunk geometry
  const p1 =
    zone.id === 'analytics'
      ? { x: p0.x, y: p0.y - 60 }
      : { x: midX - ux * 20, y: midY - 12 }
  const p2 =
    zone.id === 'analytics'
      ? { x: p3.x, y: p3.y + 60 }
      : { x: midX + ux * 20, y: midY + 4 }
  return {
    p0,
    p1,
    p2,
    p3,
    d: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
  }
}

function makeLeafCurve(hub: Point, hubR: number, leaf: Point, leafR: number, side: 'left' | 'right'): CubicCurve {
  const dir = side === 'right' ? 1 : -1
  const p0 = { x: hub.x + dir * (hubR + 3), y: hub.y + (leaf.y - hub.y) * 0.06 }
  const p3 = { x: leaf.x - dir * (leafR + 4), y: leaf.y }
  const span = Math.abs(p3.x - p0.x)
  const p1 = { x: p0.x + dir * span * 0.48, y: p0.y + (p3.y - p0.y) * 0.08 }
  const p2 = { x: p3.x - dir * span * 0.42, y: p3.y }
  return {
    p0,
    p1,
    p2,
    p3,
    d: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
  }
}

function makeCrossArc(edge: GraphEdgeDef, pA: Point, pB: Point, idx: number): { d: string; mid: Point } {
  if (edge.from === edge.to) {
    const cx = pA.x
    const cy = pA.y - 18
    return {
      d: `M ${cx - 8} ${cy} C ${cx - 32} ${cy - 44}, ${cx + 32} ${cy - 44}, ${cx + 9} ${cy}`,
      mid: { x: cx, y: cy - 38 },
    }
  }
  // Gently bend arcs toward the central root orbit so they echo the reference's soft sweeping curves
  const mx = (pA.x + pB.x) / 2
  const my = (pA.y + pB.y) / 2
  const pull = 0.56 + ((idx % 5) - 2) * 0.065
  const cx = mx + (ROOT_CENTER.x - mx) * pull
  const cy = my + (ROOT_CENTER.y - my) * pull + ((idx % 3) - 1) * 18
  return {
    d: `M ${pA.x.toFixed(1)} ${pA.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`,
    mid: {
      x: 0.25 * pA.x + 0.5 * cx + 0.25 * pB.x,
      y: 0.25 * pA.y + 0.5 * cy + 0.25 * pB.y,
    },
  }
}

function Chevron({ curve, t, color, opacity = 0.9 }: { curve: CubicCurve; t: number; color: string; opacity?: number }) {
  const pt = cubicAt(curve, t)
  const ang = cubicTangentDeg(curve, t)
  return (
    <g transform={`translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)}) rotate(${ang.toFixed(1)})`} opacity={opacity} pointerEvents="none">
      <path d="M -3.4 -3.1 L 3.8 0 L -3.4 3.1 L -1.6 0 Z" fill={color} />
    </g>
  )
}

export function RadialKnowledgeGraph({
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

  const nodeMap = useMemo(
    () => Object.fromEntries(KNOWLEDGE_GRAPH_NODES.map((n) => [n.id, n])) as Record<string, GraphNodeDef>,
    [],
  )

  const degreeMap = useMemo(() => {
    const deg: Record<string, number> = {}
    for (const n of KNOWLEDGE_GRAPH_NODES) deg[n.id] = 0
    for (const e of KNOWLEDGE_GRAPH_EDGES) {
      deg[e.from] = (deg[e.from] ?? 0) + 1
      if (e.to !== e.from) deg[e.to] = (deg[e.to] ?? 0) + 1
    }
    return deg
  }, [])

  const zoneStats = useMemo(() => {
    const out: Record<GraphZoneId, { nodes: GraphNodeDef[]; edgesCount: number }> = {
      analytics: { nodes: [], edgesCount: 0 },
      base: { nodes: [], edgesCount: 0 },
      transport: { nodes: [], edgesCount: 0 },
    }
    for (const n of KNOWLEDGE_GRAPH_NODES) out[n.zone].nodes.push(n)
    for (const e of KNOWLEDGE_GRAPH_EDGES) {
      const z = nodeMap[e.from]?.zone
      if (z) out[z].edgesCount += 1
    }
    return out
  }, [nodeMap])

  const connectedMap = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const n of KNOWLEDGE_GRAPH_NODES) map.set(n.id, new Set([n.id]))
    for (const e of KNOWLEDGE_GRAPH_EDGES) {
      map.get(e.from)?.add(e.to)
      map.get(e.to)?.add(e.from)
    }
    return map
  }, [])

  const animateCamera = useCallback((patch: Partial<Camera>, immediate = false) => {
    const prev = targetCamRef.current
    const next: Camera = {
      zoom: clamp(patch.zoom ?? prev.zoom, MIN_ZOOM, MAX_ZOOM),
      panX: clamp(patch.panX ?? prev.panX, -520, 520),
      panY: clamp(patch.panY ?? prev.panY, -300, 300),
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
    const step = e.deltaY < 0 ? 0.16 : -0.16
    animateCamera({ zoom: targetCamRef.current.zoom + step })
  }

  const leafRadius = (id: string) => {
    const deg = degreeMap[id] ?? 1
    return clamp(10.5 + deg * 0.65, 11.5, 16.5)
  }

  const focusNodeId = hoverNodeId ?? selectedId
  const hoveredEdgeObj = hoverEdge
    ? (KNOWLEDGE_GRAPH_EDGES.find((e) => e.id === hoverEdge.id) ?? null)
    : null

  const trunks = useMemo(
    () =>
      ZONE_ORDER.map((zId) => {
        const meta = RADIAL_ZONES[zId]
        const curve = makeTrunkCurve(meta)
        const mid = cubicAt(curve, 0.5)
        const angle = uprightDeg(cubicTangentDeg(curve, 0.5))
        return { meta, curve, mid, angle }
      }),
    [],
  )

  const leafCurves = useMemo(
    () =>
      KNOWLEDGE_GRAPH_NODES.map((node) => {
        const zone = RADIAL_ZONES[node.zone]
        const placement = LEAF_PLACEMENTS[node.id]
        const r = leafRadius(node.id)
        const curve = makeLeafCurve(zone.hub, zone.hubRadius, placement.pos, r, placement.side)
        const mid = cubicAt(curve, 0.53)
        const angle = uprightDeg(cubicTangentDeg(curve, 0.53))
        const deg = degreeMap[node.id] ?? 0
        return { node, zone, placement, r, curve, mid, angle, deg }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [degreeMap],
  )

  const crossArcs = useMemo(
    () =>
      KNOWLEDGE_GRAPH_EDGES.map((edge, idx) => {
        const pA = LEAF_PLACEMENTS[edge.from]?.pos
        const pB = LEAF_PLACEMENTS[edge.to]?.pos
        if (!pA || !pB) return null
        const arc = makeCrossArc(edge, pA, pB, idx)
        return { edge, ...arc }
      }).filter((x): x is { edge: GraphEdgeDef; d: string; mid: Point } => x !== null),
    [],
  )

  const vbW = WORLD_W / camera.zoom
  const vbH = WORLD_H / camera.zoom
  const vbX = (WORLD_W - vbW) / 2 - camera.panX
  const vbY = (WORLD_H - vbH) / 2 - camera.panY

  const isAnyFocus = matchedIds !== null || focusNodeId !== null || hoverZoneId !== null

  return (
    <div className="kg-stage-shell">
      <div className="kg-canvas kg-radial-canvas">
        <svg
          ref={svgRef}
          viewBox={`${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`}
          className={`kg-svg kg-radial-svg ${isPanning ? 'is-panning' : ''}`}
          role="img"
          aria-label="نمای شعاعی گراف دانش زنجیره تأمین با ۳ حوزه، ۱۲ موجودیت و ۲۵ رابطه"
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
          {/* Soft Dashed Sweeping Cross-Entity Relation Arcs (drawn behind hubs/branches) */}
          <g className="kg-radial-cross-arcs">
            {crossArcs.map(({ edge, d }) => {
              const isHoverEdge = hoverEdge?.id === edge.id
              const isSearchMatch = matchedEdgeIds !== null && matchedEdgeIds.has(edge.id)
              const isNodeMatch =
                matchedEdgeIds === null &&
                focusNodeId !== null &&
                (edge.from === focusNodeId || edge.to === focusNodeId)
              const isActive = isHoverEdge || isSearchMatch || isNodeMatch
              const isIncoming =
                focusNodeId !== null && edge.to === focusNodeId && edge.from !== focusNodeId
              const isDim = isAnyFocus && !isActive && hoverZoneId === null
              return (
                <g
                  key={edge.id}
                  className="kg-radial-arc-group"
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
                    className={`kg-radial-cross ${isActive ? 'is-active' : ''} ${
                      isActive ? (isIncoming ? 'is-in' : 'is-out') : ''
                    } ${isDim ? 'is-dim' : ''}`}
                  />
                  <path d={d} fill="none" stroke="transparent" strokeWidth={10} />
                </g>
              )
            })}
          </g>

          {/* Primary Trunk Curves: Root → 3 Domain Hubs */}
          <g className="kg-radial-trunks">
            {trunks.map(({ meta, curve, mid, angle }) => {
              const stats = zoneStats[meta.id]
              const isZoneActive =
                hoverZoneId === meta.id ||
                (focusNodeId !== null && nodeMap[focusNodeId]?.zone === meta.id)
              const isDim = isAnyFocus && !isZoneActive && matchedIds === null
              return (
                <g key={meta.id} className={`kg-radial-trunk ${isDim ? 'is-dim' : ''}`}>
                  <path
                    d={curve.d}
                    fill="none"
                    stroke={isZoneActive ? meta.ringColor : '#d7dee8'}
                    strokeOpacity={isZoneActive ? 0.42 : 0.9}
                    strokeWidth={isZoneActive ? 4.4 : 3.8}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={curve.p0.x}
                    cy={curve.p0.y}
                    r={2.8}
                    fill={isZoneActive ? meta.ringColor : '#b8c3d2'}
                  />
                  <Chevron
                    curve={curve}
                    t={0.3}
                    color={isZoneActive ? meta.ringColor : '#9aa6b5'}
                    opacity={isZoneActive ? 0.85 : 0.72}
                  />
                  <Chevron
                    curve={curve}
                    t={0.73}
                    color={isZoneActive ? meta.ringColor : '#9aa6b5'}
                    opacity={isZoneActive ? 0.85 : 0.72}
                  />
                  <text
                    x={mid.x}
                    y={mid.y - 6}
                    textAnchor="middle"
                    transform={`rotate(${angle.toFixed(1)} ${mid.x.toFixed(1)} ${(mid.y - 6).toFixed(1)})`}
                    className="kg-radial-branch-label is-trunk"
                  >
                    {formatNumber(stats.nodes.length)} موجودیت · {formatNumber(stats.edgesCount)} رابطه
                  </text>
                </g>
              )
            })}
          </g>

          {/* Secondary Fanning Curves: Domain Hub → Entity Leaves */}
          <g className="kg-radial-branches">
            {leafCurves.map(({ node, zone, curve, mid, angle, deg }) => {
              const isSelected = selectedId === node.id
              const isHovered = hoverNodeId === node.id
              const isConnected = focusNodeId ? connectedMap.get(focusNodeId)?.has(node.id) : false
              const isZoneHover = hoverZoneId === node.zone
              const isSearchMatch = matchedIds ? matchedIds.has(node.id) : false
              const isActive = isSelected || isHovered || isConnected || isZoneHover || isSearchMatch
              const isDim = isAnyFocus && !isActive
              const strokeW = clamp(1.7 + deg * 0.25, 2, 3.6)

              return (
                <g key={`br-${node.id}`} className={`kg-radial-branch ${isDim ? 'is-dim' : ''}`}>
                  <path
                    d={curve.d}
                    fill="none"
                    stroke={isSelected || isHovered || isZoneHover ? zone.ringColor : '#dce3ec'}
                    strokeOpacity={isSelected || isHovered ? 0.65 : isZoneHover ? 0.45 : 0.95}
                    strokeWidth={isSelected || isHovered ? strokeW + 0.9 : strokeW}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={curve.p0.x}
                    cy={curve.p0.y}
                    r={2.1}
                    fill={isSelected || isHovered ? zone.ringColor : '#b5c1d0'}
                  />
                  <Chevron
                    curve={curve}
                    t={0.28}
                    color={isSelected || isHovered ? zone.ringColor : '#94a3b8'}
                    opacity={isDim ? 0.35 : 0.78}
                  />
                  <Chevron
                    curve={curve}
                    t={0.78}
                    color={isSelected || isHovered ? zone.ringColor : '#94a3b8'}
                    opacity={isDim ? 0.35 : 0.78}
                  />
                  <text
                    x={mid.x}
                    y={mid.y - 5}
                    textAnchor="middle"
                    transform={`rotate(${angle.toFixed(1)} ${mid.x.toFixed(1)} ${(mid.y - 5).toFixed(1)})`}
                    className="kg-radial-branch-label"
                  >
                    {formatNumber(deg)} رابطه
                  </text>
                </g>
              )
            })}
          </g>

          {/* Center Root Hub Node */}
          <g className="kg-radial-root" pointerEvents="none">
            <circle
              cx={ROOT_CENTER.x}
              cy={ROOT_CENTER.y}
              r={ROOT_RADIUS}
              fill="#ffffff"
              stroke="#0f172a"
              strokeWidth={2.6}
            />
            <circle
              cx={ROOT_CENTER.x}
              cy={ROOT_CENTER.y}
              r={ROOT_RADIUS - 7}
              fill="none"
              stroke="#cbd5e1"
              strokeWidth={1.1}
              strokeDasharray="3 4"
            />
            <text x={ROOT_CENTER.x} y={ROOT_CENTER.y + ROOT_RADIUS + 23} textAnchor="middle" className="kg-radial-root__title">
              گراف دانش زنجیره تأمین
            </text>
            <text x={ROOT_CENTER.x} y={ROOT_CENTER.y + ROOT_RADIUS + 42} textAnchor="middle" className="kg-radial-root__sub">
              {formatNumber(ZONE_ORDER.length)} حوزه · {formatNumber(KNOWLEDGE_GRAPH_NODES.length)} موجودیت ·{' '}
              {formatNumber(KNOWLEDGE_GRAPH_EDGES.length)} رابطه
            </text>
          </g>

          {/* 3 Primary Domain Hub Circles */}
          <g className="kg-radial-hubs">
            {ZONE_ORDER.map((zId) => {
              const meta = RADIAL_ZONES[zId]
              const isZoneActive =
                hoverZoneId === zId || (focusNodeId !== null && nodeMap[focusNodeId]?.zone === zId)
              const isDim = isAnyFocus && !isZoneActive && matchedIds === null
              return (
                <g
                  key={zId}
                  transform={`translate(${meta.hub.x} ${meta.hub.y})`}
                  className={`kg-radial-hub ${isDim ? 'is-dim' : ''}`}
                  onMouseEnter={() => setHoverZoneId(zId)}
                  onMouseLeave={() => setHoverZoneId(null)}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    const first = zoneStats[zId].nodes[0]
                    if (first) onSelectNode(first.id)
                  }}
                >
                  <circle r={meta.hubRadius + 6} fill="transparent" />
                  <circle
                    r={meta.hubRadius}
                    fill="#ffffff"
                    stroke={meta.ringColor}
                    strokeWidth={isZoneActive ? 2.8 : 2.2}
                  />
                  <circle r={5.4} fill={meta.ringColor} />
                  <text y={meta.hubRadius + 19} textAnchor="middle" className="kg-radial-hub__label">
                    {meta.title}
                  </text>
                </g>
              )
            })}
          </g>

          {/* 12 Entity Leaf Target-Ring Nodes */}
          <g className="kg-radial-leaves">
            {leafCurves.map(({ node, zone, placement, r }) => {
              const isSelected = selectedId === node.id
              const isHovered = hoverNodeId === node.id
              const isConnected = focusNodeId ? connectedMap.get(focusNodeId)?.has(node.id) : true
              const isSearchMatch = matchedIds ? matchedIds.has(node.id) : true
              const hoveredEdgeTouches =
                hoveredEdgeObj !== null && (hoveredEdgeObj.from === node.id || hoveredEdgeObj.to === node.id)
              const isDim =
                matchedIds !== null
                  ? !isSearchMatch && !isHovered
                  : hoverZoneId !== null
                    ? node.zone !== hoverZoneId && !isHovered
                    : focusNodeId !== null && !isConnected && !hoveredEdgeTouches

              const labelX = placement.side === 'right' ? r + 13 : -(r + 13)
              const anchor = placement.side === 'right' ? 'start' : 'end'

              return (
                <g
                  key={node.id}
                  transform={`translate(${placement.pos.x} ${placement.pos.y})`}
                  className={`kg-radial-leaf ${isSelected ? 'is-selected' : ''} ${
                    isHovered ? 'is-hovered' : ''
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
                  <circle r={r + 10} fill="transparent" />
                  {(isSelected || isHovered) && (
                    <circle r={r + 5} fill={zone.ringColor} opacity={isSelected ? 0.14 : 0.09} />
                  )}
                  <circle
                    r={r}
                    fill="#ffffff"
                    stroke={zone.ringColor}
                    strokeWidth={isSelected ? 2.8 : isHovered ? 2.5 : 2}
                  />
                  <circle r={isSelected ? 4.4 : 3.4} fill={zone.ringColor} />
                  <text
                    x={labelX}
                    y={4.5}
                    textAnchor={anchor}
                    className={`kg-radial-leaf__label ${isSelected ? 'is-selected' : ''}`}
                    style={isSelected ? { fill: zone.ringColor } : undefined}
                  >
                    {node.labelFa}
                  </text>
                </g>
              )
            })}
          </g>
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

        {/* Quiet Inline Legend at Bottom Center */}
        <div className="kg-radial-legend" aria-label="راهنمای رنگ حوزه‌ها">
          {ZONE_ORDER.map((zId) => {
            const meta = RADIAL_ZONES[zId]
            return (
              <span key={zId} className="kg-radial-legend__item">
                <span className="kg-radial-legend__dot" style={{ borderColor: meta.ringColor }} aria-hidden="true">
                  <span style={{ background: meta.ringColor }} />
                </span>
                <span>{meta.title}</span>
              </span>
            )
          })}
          <span className="kg-radial-legend__sep" aria-hidden="true">
            ·
          </span>
          <span className="kg-radial-legend__item">
            <span className="kg-radial-legend__dash" aria-hidden="true" />
            <span>پیوند بین موجودیت‌ها</span>
          </span>
        </div>

        {!compactLayout && (sideInspector || sideReopen)}
      </div>

      {compactLayout && <div className="kg-compact-side">{sideInspector}</div>}

      {hoveredEdgeObj && hoverEdge && hoverEdge.x > 0 && (
        <CursorTooltipPortal x={hoverEdge.x} y={hoverEdge.y}>
          <div className="kg-edge-tooltip">
            <div className="kg-edge-tooltip__title">{hoveredEdgeObj.labelFa}</div>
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
