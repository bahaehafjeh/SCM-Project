import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode, WheelEvent as ReactWheelEvent } from 'react'
import { Eye, EyeOff, LocateFixed, Minus, Plus } from '../../components/ui/icons'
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

const WORLD_W = 1600
const WORLD_H = 960
const CENTER: Point = { x: 800, y: 482 }

const R_ROOT = 24
const R_HUB = 96
const R_ENTITY = 228
const R_OUTER_DOT = 368

const MIN_ZOOM = 0.6
const MAX_ZOOM = 2.2

interface SectorMeta {
  id: GraphZoneId
  title: string
  color: string
  hubAngleDeg: number
}

const SECTORS: Record<GraphZoneId, SectorMeta> = {
  analytics: {
    id: 'analytics',
    title: 'تجارت و تحلیل',
    color: '#3730a3',
    hubAngleDeg: -50,
  },
  base: {
    id: 'base',
    title: 'داده‌های پایه',
    color: '#c2510c',
    hubAngleDeg: -140,
  },
  transport: {
    id: 'transport',
    title: 'حمل‌ونقل',
    color: '#0f766e',
    hubAngleDeg: 98,
  },
}

const SECTOR_ORDER: GraphZoneId[] = ['analytics', 'base', 'transport']

// Carefully balanced angles matching the organic sunburst composition (no vertical crowding)
const ENTITY_ANGLES_DEG: Record<string, number> = {
  // Top-right indigo sector (analytics): 4 entities
  GlobalTradeFlow: -78,
  TradeFlow: -55,
  TradeRoute: -32,
  RouteScenario: -9,

  // Top-left burnt-orange sector (base): 3 entities
  CommodityGroup: -112,
  Commodity: -138,
  Country: -165,

  // Bottom deep-teal sector (transport): 5 entities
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

function makeCrossLink(edge: GraphEdgeDef, pA: Point, pB: Point, idx: number): string {
  if (edge.from === edge.to) {
    const deg = ENTITY_ANGLES_DEG[edge.from] ?? 0
    const c1 = polar(deg - 10, R_ENTITY - 52)
    const c2 = polar(deg + 10, R_ENTITY - 52)
    return `M ${pA.x.toFixed(1)} ${pA.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`
  }
  const mx = (pA.x + pB.x) / 2
  const my = (pA.y + pB.y) / 2
  const pull = 0.62 + ((idx % 5) - 2) * 0.06
  const cx = mx + (CENTER.x - mx) * pull
  const cy = my + (CENTER.y - my) * pull
  return `M ${pA.x.toFixed(1)} ${pA.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`
}

interface OuterRelItem {
  id: string
  nodeId: string
  edgeId: string
  label: string
  direction: 'out' | 'in'
  angleDeg: number
  pos: Point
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
  const [showOuterLayer, setShowOuterLayer] = useState(true)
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

  const connectedMap = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const n of KNOWLEDGE_GRAPH_NODES) map.set(n.id, new Set([n.id]))
    for (const e of KNOWLEDGE_GRAPH_EDGES) {
      map.get(e.from)?.add(e.to)
      map.get(e.to)?.add(e.from)
    }
    return map
  }, [])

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

  // Real connected edges fanned softly on the outer ghost ring around each entity
  const outerItems = useMemo(() => {
    const list: OuterRelItem[] = []
    for (const node of KNOWLEDGE_GRAPH_NODES) {
      const baseDeg = ENTITY_ANGLES_DEG[node.id] ?? 0
      const rels: { edge: GraphEdgeDef; direction: 'out' | 'in' }[] = []
      for (const e of KNOWLEDGE_GRAPH_EDGES) {
        if (e.from === node.id) rels.push({ edge: e, direction: 'out' })
        else if (e.to === node.id) rels.push({ edge: e, direction: 'in' })
      }
      const shown = rels.slice(0, 6)
      const step = shown.length > 1 ? Math.min(3.7, 17 / (shown.length - 1)) : 0
      const startDeg = baseDeg - ((shown.length - 1) * step) / 2
      shown.forEach((rel, idx) => {
        const a = startDeg + idx * step
        list.push({
          id: `${node.id}-${rel.edge.id}-${idx}`,
          nodeId: node.id,
          edgeId: rel.edge.id,
          label: rel.edge.labelFa,
          direction: rel.direction,
          angleDeg: a,
          pos: polar(a, R_OUTER_DOT),
        })
      })
    }
    return list
  }, [])

  const crossLinks = useMemo(() => {
    return KNOWLEDGE_GRAPH_EDGES.map((edge, idx) => {
      const pA = entityPosMap[edge.from]
      const pB = entityPosMap[edge.to]
      if (!pA || !pB) return null
      return { edge, d: makeCrossLink(edge, pA, pB, idx) }
    }).filter((x): x is { edge: GraphEdgeDef; d: string } => x !== null)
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

  const focusNodeId = hoverNodeId ?? selectedId
  const hoveredEdgeObj = hoverEdge
    ? (KNOWLEDGE_GRAPH_EDGES.find((e) => e.id === hoverEdge.id) ?? null)
    : null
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
          {/* Toggleable Outer Ghost Relation Ring */}
          <g
            className={`kg-sb-outer ${showOuterLayer ? 'is-shown' : 'is-hidden'}`}
            aria-hidden={!showOuterLayer}
          >
            {outerItems.map((item) => {
              const parentNode = nodeMap[item.nodeId]
              const sectorColor = parentNode ? SECTORS[parentNode.zone].color : '#64748b'
              const isParentFocus =
                focusNodeId === item.nodeId ||
                hoverEdge?.id === item.edgeId ||
                (hoverZoneId !== null && parentNode?.zone === hoverZoneId) ||
                (matchedEdgeIds !== null && matchedEdgeIds.has(item.edgeId))
              const { rot, isRight } = radialTextTransform(item.angleDeg)
              const dx = isRight ? 8 : -8
              return (
                <g
                  key={item.id}
                  transform={`translate(${item.pos.x.toFixed(1)} ${item.pos.y.toFixed(1)}) rotate(${rot.toFixed(1)})`}
                  className={`kg-sb-outer-item ${isParentFocus ? 'is-focus' : ''} ${
                    isAnyFocus && !isParentFocus ? 'is-quiet' : ''
                  }`}
                >
                  <circle
                    r={2.8}
                    fill={item.direction === 'out' ? '#fafbfd' : sectorColor}
                    fillOpacity={item.direction === 'out' ? 1 : isParentFocus ? 0.85 : 0.32}
                    stroke={sectorColor}
                    strokeWidth={isParentFocus ? 1.3 : 1}
                    strokeOpacity={isParentFocus ? 0.85 : 0.28}
                  />
                  <text
                    x={dx}
                    y={3.4}
                    textAnchor={isRight ? 'start' : 'end'}
                    className={`kg-sb-outer-label ${isParentFocus ? 'is-focus' : ''}`}
                    style={isParentFocus ? { fill: sectorColor } : undefined}
                  >
                    {item.label}
                  </text>
                </g>
              )
            })}
          </g>

          {/* Soft Dashed Coral Cross-Entity Links */}
          <g className="kg-sb-cross-layer">
            {crossLinks.map(({ edge, d }) => {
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
                    className={`kg-sb-cross ${isActive ? 'is-active' : ''} ${
                      isActive ? (isIncoming ? 'is-in' : 'is-out') : ''
                    } ${isDim ? 'is-dim' : ''}`}
                  />
                  <path d={d} fill="none" stroke="transparent" strokeWidth={10} />
                </g>
              )
            })}
          </g>

          {/* Primary Trunk Curves: Center Root → 3 Domain Hubs */}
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
                  stroke={sector.color}
                  strokeWidth={isZoneActive ? 2.4 : 1.75}
                  strokeLinecap="round"
                  className={`kg-sb-branch ${isDim ? 'is-dim' : ''}`}
                />
              )
            })}
          </g>

          {/* Organic Sweeping Branches: Hub → Entity Dots */}
          <g className="kg-sb-branches">
            {entityItems.map(({ node, sector, branchD }) => {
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
                  stroke={sector.color}
                  strokeWidth={isSelected || isHovered ? 2.25 : 1.3}
                  strokeOpacity={isSelected || isHovered ? 1 : 0.78}
                  strokeLinecap="round"
                  className={`kg-sb-branch ${isDim ? 'is-dim' : ''}`}
                />
              )
            })}
          </g>

          {/* 3 Solid Domain Hub Nodes */}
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
                  className={`kg-sb-hub ${isDim ? 'is-dim' : ''}`}
                  onMouseEnter={() => setHoverZoneId(sector.id)}
                  onMouseLeave={() => setHoverZoneId(null)}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    const first = firstNodeByZone[sector.id]
                    if (first) onSelectNode(first)
                  }}
                >
                  <circle r={15} fill="transparent" />
                  <circle r={isZoneActive ? 9 : 7.2} fill={sector.color} />
                  <text y={-12} textAnchor="middle" className="kg-sb-hub__label">
                    {sector.title}
                  </text>
                </g>
              )
            })}
          </g>

          {/* 12 Entity Dots + Radially Aligned Upright Labels */}
          <g className="kg-sb-entities">
            {entityItems.map(({ node, sector, pos, rot, isRight }) => {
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

              const dotR = isSelected ? 7.2 : isHovered ? 6.5 : 5.4
              const labelX = isRight ? 12 : -12

              return (
                <g
                  key={node.id}
                  transform={`translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`}
                  className={`kg-sb-entity ${isSelected ? 'is-selected' : ''} ${isDim ? 'is-dim' : ''}`}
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
                  {(isSelected || isHovered) && (
                    <circle r={dotR + 5.5} fill={sector.color} opacity={isSelected ? 0.16 : 0.1} />
                  )}
                  <circle r={dotR} fill={sector.color} />
                  <g transform={`rotate(${rot.toFixed(1)})`}>
                    <text
                      x={labelX}
                      y={4.2}
                      textAnchor={isRight ? 'start' : 'end'}
                      className={`kg-sb-entity__label ${isSelected ? 'is-selected' : ''}`}
                      style={isSelected ? { fill: sector.color } : undefined}
                    >
                      {node.labelFa}
                    </text>
                  </g>
                </g>
              )
            })}
          </g>

          {/* Dark Solid Central Root Node */}
          <g className="kg-sb-root" pointerEvents="none">
            <circle cx={CENTER.x} cy={CENTER.y} r={R_ROOT} fill="#131b2e" />
            <text x={CENTER.x} y={CENTER.y - R_ROOT - 9} textAnchor="middle" className="kg-sb-root__label">
              گراف دانش
            </text>
          </g>
        </svg>

        {/* Top-left (RTL end): View Switcher + Layer Toggle + Vertical Zoom Controls */}
        <div
          className="kg-float-left-stack"
          onMouseEnter={() => {
            setHoverEdge(null)
            setHoverNodeId(null)
            setHoverZoneId(null)
          }}
        >
          {viewSwitch}
          <button
            type="button"
            className={`kg-sb-layer-btn ${showOuterLayer ? 'is-on' : ''}`}
            aria-pressed={showOuterLayer}
            onClick={() => setShowOuterLayer((v) => !v)}
          >
            {showOuterLayer ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
            <span>{showOuterLayer ? 'بستن لایه روابط' : 'نمایش لایه روابط'}</span>
          </button>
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

        {/* Minimal Bottom Legend Bar (matching reference layout) */}
        <div className="kg-sb-legend" aria-label="راهنمای رنگ حوزه‌ها">
          {SECTOR_ORDER.map((zId) => {
            const sector = SECTORS[zId]
            return (
              <span key={zId} className="kg-sb-legend__item">
                <span className="kg-sb-legend__dot" style={{ background: sector.color }} aria-hidden="true" />
                <span>{sector.title}</span>
              </span>
            )
          })}
          <span className="kg-sb-legend__item">
            <span className="kg-sb-legend__dash" aria-hidden="true" />
            <span>پیوند داده‌ای میان موجودیت‌ها ({formatNumber(KNOWLEDGE_GRAPH_EDGES.length)})</span>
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
