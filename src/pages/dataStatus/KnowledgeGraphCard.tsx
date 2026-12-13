import { useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  List,
  Maximize,
  Minus,
  Network,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { KNOWLEDGE_GRAPH_EDGES, KNOWLEDGE_GRAPH_NODES } from '../../data/dataStatus'
import type { GraphEdgeDef, GraphNodeDef, GraphZoneId } from '../../data/dataStatus'
import { routeById } from '../../config/routes'
import { PageHeader } from '../../components/PageHeader'
import { Select } from '../../components/ui/Select'
import { CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { formatNumber } from '../../lib/format'
import './DataStatusPage.css'

interface Point {
  x: number
  y: number
}

interface ZoneConfig {
  id: GraphZoneId
  title: string
  legendTitle: string
  x: number
  y: number
  w: number
  h: number
  fill: string
  stroke: string
  labelColor: string
  dotColor: string
}

const DEFAULT_WIDTH = 960
const DEFAULT_HEIGHT = 500
const MIN_ZOOM = 0.65
const MAX_ZOOM = 1.65

const ZONES: ZoneConfig[] = [
  {
    id: 'base',
    title: 'داده‌های پایه',
    legendTitle: 'موجودیت‌های پایه',
    x: 24,
    y: 22,
    w: 274,
    h: 382,
    fill: '#f6f3fd',
    stroke: '#e7dff8',
    labelColor: '#766b96',
    dotColor: '#6d56c1',
  },
  {
    id: 'analytics',
    title: 'تجارت و تحلیل',
    legendTitle: 'تجارت و تحلیل',
    x: 318,
    y: 22,
    w: 294,
    h: 422,
    fill: '#f3f7fe',
    stroke: '#dce7fb',
    labelColor: '#6b7e9d',
    dotColor: '#2563eb',
  },
  {
    id: 'transport',
    title: 'حمل‌ونقل',
    legendTitle: 'حمل‌ونقل و مسیرها',
    x: 632,
    y: 22,
    w: 304,
    h: 448,
    fill: '#eef8f5',
    stroke: '#d3ece5',
    labelColor: '#5c8379',
    dotColor: '#0d9488',
  },
]

const ZONE_MAP = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<GraphZoneId, ZoneConfig>

// Reverse visual order for RTL legend: transport (right), analytics (center), base (left)
const LEGEND_ZONES: ZoneConfig[] = [ZONES[2], ZONES[1], ZONES[0]]

const INITIAL_NODE_POSITIONS: Record<string, Point> = {
  Country: { x: 144, y: 88 },
  Commodity: { x: 232, y: 194 },
  CommodityGroup: { x: 96, y: 318 },
  TradeFlow: { x: 458, y: 76 },
  GlobalTradeFlow: { x: 376, y: 226 },
  TradeRoute: { x: 540, y: 220 },
  RouteScenario: { x: 465, y: 374 },
  Port: { x: 778, y: 70 },
  Route: { x: 874, y: 168 },
  Chokepoint: { x: 760, y: 256 },
  RouteZone: { x: 886, y: 344 },
  TransportMode: { x: 702, y: 404 },
}

function cloneInitialPositions(): Record<string, Point> {
  const out: Record<string, Point> = {}
  for (const [k, pt] of Object.entries(INITIAL_NODE_POSITIONS)) {
    out[k] = { ...pt }
  }
  return out
}

const norm = (s: string) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase()

interface ComputedEdge {
  edge: GraphEdgeDef
  d: string
  mid: Point
  isSelf: boolean
}

function buildEdgeGeometry(
  edge: GraphEdgeDef,
  p1: Point,
  p2: Point,
  isTargetSelected: boolean,
): ComputedEdge {
  if (edge.from === edge.to) {
    const cx = p1.x
    const cy = p1.y - 13
    const d = `M ${cx - 8} ${cy} C ${cx - 24} ${cy - 36}, ${cx + 24} ${cy - 36}, ${cx + 8} ${cy}`
    return { edge, d, mid: { x: cx, y: cy - 30 }, isSelf: true }
  }

  const dx = p2.x - p1.x
  const dy = p2.y - p1.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist

  const rStart = 13.5
  const rEnd = isTargetSelected ? 21 : 15
  const sx = p1.x + ux * rStart
  const sy = p1.y + uy * rStart
  const ex = p2.x - ux * rEnd
  const ey = p2.y - uy * rEnd

  const offset = edge.curveOffset ?? 0
  const nx = -uy
  const ny = ux
  const cx = (sx + ex) / 2 + nx * offset
  const cy = (sy + ey) / 2 + ny * offset

  const d =
    offset === 0
      ? `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`
      : `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`

  // Quadratic Bezier point at t = 0.5: 0.25*P0 + 0.5*C + 0.25*P2
  const mid = {
    x: 0.25 * sx + 0.5 * cx + 0.25 * ex,
    y: 0.25 * sy + 0.5 * cy + 0.25 * ey,
  }

  return { edge, d, mid, isSelf: false }
}

export function KnowledgeGraphCard({
  onClose,
}: {
  standalone?: boolean
  onClose?: () => void
}) {
  const [positions, setPositions] = useState<Record<string, Point>>(cloneInitialPositions)
  const [selectedId, setSelectedId] = useState<string | null>('TradeRoute')
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [hoverEdge, setHoverEdge] = useState<{ id: string; x: number; y: number } | null>(null)
  const [activeZone, setActiveZone] = useState<GraphZoneId | null>(null)
  const [query, setQuery] = useState('')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [viewMode, setViewMode] = useState<'graph' | 'list'>('graph')
  const [listZoneFilter, setListZoneFilter] = useState<'all' | GraphZoneId>('all')

  const svgRef = useRef<SVGSVGElement>(null)
  const nodeDragRef = useRef<{
    id: string
    startX: number
    startY: number
    origX: number
    origY: number
    moved: boolean
  } | null>(null)

  const panDragRef = useRef<{
    startX: number
    startY: number
    origPanX: number
    origPanY: number
    moved: boolean
  } | null>(null)

  const suppressClickRef = useRef(false)

  const nodeMap = useMemo(
    () => Object.fromEntries(KNOWLEDGE_GRAPH_NODES.map((n) => [n.id, n])) as Record<string, GraphNodeDef>,
    [],
  )

  const focusNodeId = hoverId ?? selectedId
  const trimmedQuery = norm(query.trim())

  const matchedIds = useMemo(() => {
    if (!trimmedQuery) return null
    return new Set(
      KNOWLEDGE_GRAPH_NODES.filter(
        (n) =>
          norm(n.labelFa).includes(trimmedQuery) ||
          norm(n.labelEn).includes(trimmedQuery) ||
          norm(n.description).includes(trimmedQuery),
      ).map((n) => n.id),
    )
  }, [trimmedQuery])

  const connectedMap = useMemo(() => {
    const map = new Map<string, Set<string>>()
    KNOWLEDGE_GRAPH_NODES.forEach((n) => map.set(n.id, new Set([n.id])))
    KNOWLEDGE_GRAPH_EDGES.forEach((e) => {
      map.get(e.from)?.add(e.to)
      map.get(e.to)?.add(e.from)
    })
    return map
  }, [])

  const activeNode: GraphNodeDef | null = selectedId ? (nodeMap[selectedId] ?? null) : null

  const { outgoingEdges, incomingEdges } = useMemo(() => {
    if (!selectedId) return { outgoingEdges: [], incomingEdges: [] }
    const out: GraphEdgeDef[] = []
    const inc: GraphEdgeDef[] = []
    KNOWLEDGE_GRAPH_EDGES.forEach((e) => {
      if (e.from === selectedId) out.push(e)
      if (e.to === selectedId && e.from !== selectedId) inc.push(e)
    })
    return { outgoingEdges: out, incomingEdges: inc }
  }, [selectedId])

  const selectOptions = useMemo(
    () => [
      { value: 'all', label: 'همه گره‌ها (نمای کامل)' },
      ...KNOWLEDGE_GRAPH_NODES.map((n) => ({ value: n.id, label: `${n.labelFa} (${n.labelEn})` })),
    ],
    [],
  )

  const filteredListEdges = useMemo(() => {
    return KNOWLEDGE_GRAPH_EDGES.filter((e) => {
      const fromNode = nodeMap[e.from]
      const toNode = nodeMap[e.to]
      if (listZoneFilter !== 'all') {
        if (fromNode?.zone !== listZoneFilter && toNode?.zone !== listZoneFilter) return false
      }
      if (trimmedQuery) {
        const hay = norm(
          `${fromNode?.labelFa ?? ''} ${fromNode?.labelEn ?? ''} ${toNode?.labelFa ?? ''} ${toNode?.labelEn ?? ''} ${e.labelFa} ${e.label}`,
        )
        if (!hay.includes(trimmedQuery)) return false
      }
      return true
    })
  }, [listZoneFilter, nodeMap, trimmedQuery])

  const handleNodePointerDown = (nodeId: string, e: ReactPointerEvent<SVGGElement>) => {
    e.stopPropagation()
    const pt = positions[nodeId]
    if (!pt) return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    nodeDragRef.current = {
      id: nodeId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pt.x,
      origY: pt.y,
      moved: false,
    }
  }

  const handleCanvasPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
      moved: false,
    }
    setIsPanning(true)
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const scaleX = DEFAULT_WIDTH / zoom / Math.max(rect.width, 1)
    const scaleY = DEFAULT_HEIGHT / zoom / Math.max(rect.height, 1)

    const nd = nodeDragRef.current
    if (nd) {
      const dx = (e.clientX - nd.startX) * scaleX
      const dy = (e.clientY - nd.startY) * scaleY
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) nd.moved = true
      setPositions((prev) => ({
        ...prev,
        [nd.id]: {
          x: Math.max(36, Math.min(DEFAULT_WIDTH - 36, Math.round(nd.origX + dx))),
          y: Math.max(34, Math.min(DEFAULT_HEIGHT - 44, Math.round(nd.origY + dy))),
        },
      }))
      return
    }

    const pd = panDragRef.current
    if (pd) {
      const dx = (e.clientX - pd.startX) * scaleX
      const dy = (e.clientY - pd.startY) * scaleY
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) pd.moved = true
      setPan({
        x: Math.max(-240, Math.min(240, pd.origPanX + dx)),
        y: Math.max(-160, Math.min(160, pd.origPanY + dy)),
      })
    }
  }

  const handlePointerUp = (nodeId?: string) => {
    const nd = nodeDragRef.current
    nodeDragRef.current = null
    if (nd) {
      if (!nd.moved && nodeId) {
        setSelectedId((prev) => (prev === nodeId ? null : nodeId))
      }
      suppressClickRef.current = true
      return
    }

    const pd = panDragRef.current
    panDragRef.current = null
    setIsPanning(false)
    if (pd?.moved) {
      suppressClickRef.current = true
    }
  }

  const handleWheel = (e: ReactWheelEvent<SVGSVGElement>) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.1 : -0.1
    setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, +(z + delta).toFixed(2))))
  }

  const resetLayout = () => {
    setPositions(cloneInitialPositions())
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setActiveZone(null)
    setSelectedId('TradeRoute')
    setHoverEdge(null)
    setQuery('')
  }

  const vbW = DEFAULT_WIDTH / zoom
  const vbH = DEFAULT_HEIGHT / zoom
  const vbX = (DEFAULT_WIDTH - vbW) / 2 - pan.x
  const vbY = (DEFAULT_HEIGHT - vbH) / 2 - pan.y

  const hoveredEdgeObj = hoverEdge
    ? (KNOWLEDGE_GRAPH_EDGES.find((e) => e.id === hoverEdge.id) ?? null)
    : null

  const computedEdges = useMemo(() => {
    return KNOWLEDGE_GRAPH_EDGES.map((edge) => {
      const p1 = positions[edge.from]
      const p2 = positions[edge.to]
      if (!p1 || !p2) return null
      return buildEdgeGeometry(edge, p1, p2, focusNodeId === edge.to)
    }).filter((item): item is ComputedEdge => item !== null)
  }, [positions, focusNodeId])

  const activeEdgeColor = '#3b6ef5'

  return (
    <section className="ds-panel kg-card" aria-label="گراف دانش زنجیره تأمین">
      <header className="kg-card__head">
        <div className="kg-card__titles">
          <div className="kg-card__title-row">
            <Network size={18} className="kg-card__icon" aria-hidden="true" />
            <h2>معماری گراف دانش زنجیره تأمین</h2>
            <span className="ds-meta-inline num">
              {formatNumber(KNOWLEDGE_GRAPH_NODES.length)} موجودیت · {formatNumber(KNOWLEDGE_GRAPH_EDGES.length)} رابطه ·{' '}
              {formatNumber(ZONES.length)} حوزه
            </span>
          </div>
          <p className="kg-card__sub">
            نگاشت موجودیت‌های پایه، تراکنش‌های تجاری و شبکه حمل‌ونقل دریایی؛ با کلیک روی هر گره یا حوزه، پیوندهای مرتبط برجسته می‌شوند.
          </p>
        </div>

        <div className="kg-card__controls">
          <div className="ds-searchbox kg-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی موجودیت یا رابطه..."
              aria-label="جستجوی گره یا رابطه در گراف دانش"
            />
            {query && (
              <button
                type="button"
                className="ds-searchbox__clear"
                onClick={() => setQuery('')}
                aria-label="پاک کردن جستجو"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          <Select
            label="تمرکز"
            value={selectedId ?? 'all'}
            options={selectOptions}
            searchable={false}
            onChange={(v) => setSelectedId(v === 'all' ? null : v)}
          />

          <div className="ds-seg-mini" role="group" aria-label="حالت نمایش گراف">
            <button type="button" aria-pressed={viewMode === 'graph'} onClick={() => setViewMode('graph')}>
              <Network size={14} aria-hidden="true" />
              نمای گراف
            </button>
            <button type="button" aria-pressed={viewMode === 'list'} onClick={() => setViewMode('list')}>
              <List size={14} aria-hidden="true" />
              فهرست روابط
            </button>
          </div>

          {onClose && (
            <button type="button" className="ds-btn ds-btn--ghost" onClick={onClose}>
              بستن
            </button>
          )}
        </div>
      </header>

      {viewMode === 'graph' ? (
        <div className="kg-stage-wrap">
          <div className="kg-canvas-col">
            <div className="kg-canvas">
              <svg
                ref={svgRef}
                viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
                className={`kg-svg ${isPanning ? 'is-panning' : ''}`}
                role="img"
                aria-label="نمودار سه حوزه‌ای گراف دانش زنجیره تأمین با ۱۲ موجودیت و ۲۵ رابطه"
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={() => handlePointerUp()}
                onPointerLeave={() => {
                  if (panDragRef.current) {
                    panDragRef.current = null
                    setIsPanning(false)
                  }
                }}
                onWheel={handleWheel}
                onClick={() => {
                  if (suppressClickRef.current) {
                    suppressClickRef.current = false
                    return
                  }
                  setSelectedId(null)
                }}
              >
                <defs>
                  <marker
                    id="kg-arrow-active"
                    viewBox="0 0 10 10"
                    refX="7.5"
                    refY="5"
                    markerWidth="4.6"
                    markerHeight="4.6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 1 2 L 8.5 5 L 1 8 z" fill={activeEdgeColor} />
                  </marker>
                </defs>

                {/* 3 Architectural Domain Zones */}
                <g className="kg-zones">
                  {ZONES.map((zone) => {
                    const zoneDim = activeZone !== null && activeZone !== zone.id
                    return (
                      <g key={zone.id} className={zoneDim ? 'kg-zone is-dim' : 'kg-zone'}>
                        <rect
                          x={zone.x}
                          y={zone.y}
                          width={zone.w}
                          height={zone.h}
                          rx={16}
                          fill={zone.fill}
                          stroke={zone.stroke}
                          strokeWidth={1.1}
                        />
                        <text
                          x={zone.x + zone.w - 16}
                          y={zone.y + 22}
                          textAnchor="end"
                          fill={zone.labelColor}
                          className="kg-zone__label"
                        >
                          {zone.title}
                        </text>
                      </g>
                    )
                  })}
                </g>

                {/* Inactive Edges First */}
                <g className="kg-edges-base">
                  {computedEdges.map(({ edge, d }) => {
                    const isHoverThisEdge = hoverEdge?.id === edge.id
                    const isNodeEdge =
                      focusNodeId !== null && (edge.from === focusNodeId || edge.to === focusNodeId)
                    if (isHoverThisEdge || isNodeEdge) return null

                    const fromZone = nodeMap[edge.from]?.zone
                    const toZone = nodeMap[edge.to]?.zone
                    const zoneMatch =
                      activeZone === null || fromZone === activeZone || toZone === activeZone
                    const isDim = (focusNodeId !== null || activeZone !== null) && !zoneMatch

                    return (
                      <g
                        key={edge.id}
                        className="kg-edge-group"
                        onMouseEnter={(ev) => setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })}
                        onMouseMove={(ev) => setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })}
                        onMouseLeave={() => setHoverEdge(null)}
                        onClick={(ev) => {
                          ev.stopPropagation()
                          setSelectedId(edge.from)
                        }}
                      >
                        <path
                          d={d}
                          fill="none"
                          className={`kg-edge ${isDim ? 'is-dim' : ''}`}
                        />
                        <path d={d} fill="none" stroke="transparent" strokeWidth={13} />
                      </g>
                    )
                  })}
                </g>

                {/* Active / Hovered Edges Layer (On Top) */}
                <g className="kg-edges-active">
                  {computedEdges.map(({ edge, d, mid }) => {
                    const isHoverThisEdge = hoverEdge?.id === edge.id
                    const isNodeEdge =
                      focusNodeId !== null && (edge.from === focusNodeId || edge.to === focusNodeId)
                    if (!isHoverThisEdge && !isNodeEdge) return null

                    return (
                      <g
                        key={`${edge.id}-active`}
                        className="kg-edge-group is-active"
                        onMouseEnter={(ev) => setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })}
                        onMouseMove={(ev) => setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })}
                        onMouseLeave={() => setHoverEdge(null)}
                        onClick={(ev) => {
                          ev.stopPropagation()
                          setSelectedId(edge.from)
                        }}
                      >
                        <path
                          d={d}
                          fill="none"
                          className={`kg-edge is-active ${isHoverThisEdge ? 'is-hovered' : ''}`}
                          markerEnd="url(#kg-arrow-active)"
                        />
                        <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                        {isHoverThisEdge && (
                          <text
                            x={mid.x}
                            y={mid.y - 5}
                            textAnchor="middle"
                            className="kg-edge-label"
                          >
                            {edge.labelFa}
                          </text>
                        )}
                      </g>
                    )
                  })}
                </g>

                {/* Nodes Layer */}
                <g className="kg-nodes">
                  {KNOWLEDGE_GRAPH_NODES.map((node) => {
                    const pt = positions[node.id]
                    if (!pt) return null

                    const isSelected = selectedId === node.id
                    const isHovered = hoverId === node.id
                    const isFocused = isSelected || isHovered
                    const isConnected = focusNodeId ? connectedMap.get(focusNodeId)?.has(node.id) : true
                    const isSearchMatch = matchedIds ? matchedIds.has(node.id) : true
                    const isZoneMatch = activeZone ? node.zone === activeZone : true

                    const isDimmed =
                      (focusNodeId !== null && !isConnected) ||
                      (matchedIds !== null && !isSearchMatch) ||
                      (activeZone !== null && !isZoneMatch && !isSelected)

                    const hoveredEdgeTouchesNode =
                      hoveredEdgeObj !== null &&
                      (hoveredEdgeObj.from === node.id || hoveredEdgeObj.to === node.id)

                    return (
                      <g
                        key={node.id}
                        transform={`translate(${pt.x}, ${pt.y})`}
                        className={`kg-node ${isSelected ? 'is-selected' : ''} ${
                          isHovered ? 'is-hovered' : ''
                        } ${isDimmed && !hoveredEdgeTouchesNode ? 'is-dim' : ''}`}
                        onPointerDown={(e) => handleNodePointerDown(node.id, e)}
                        onPointerUp={() => handlePointerUp(node.id)}
                        onMouseEnter={() => setHoverId(node.id)}
                        onMouseLeave={() => setHoverId(null)}
                        onClick={(e) => e.stopPropagation()}
                        role="button"
                        tabIndex={0}
                        aria-label={`${node.labelFa} (${node.labelEn})`}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setSelectedId((prev) => (prev === node.id ? null : node.id))
                          }
                        }}
                      >
                        {isFocused && (
                          <circle
                            r="18"
                            fill="none"
                            stroke={node.color}
                            strokeWidth="2"
                            opacity={isSelected ? '0.52' : '0.32'}
                          />
                        )}
                        <circle
                          r={isSelected ? 12.5 : 10}
                          fill={node.color}
                          stroke="#ffffff"
                          strokeWidth={isSelected ? 2.5 : 2}
                        />
                        <text
                          y={isSelected ? 32 : 26}
                          textAnchor="middle"
                          className={`kg-node__fa ${isSelected ? 'is-selected' : ''}`}
                          style={isSelected ? { fill: node.color } : undefined}
                        >
                          {node.labelFa}
                        </text>
                      </g>
                    )
                  })}
                </g>
              </svg>

              {/* Floating Bottom Overlay Bar (Zoom readout left + Controls right) */}
              <div className="kg-canvas-bar" dir="ltr" aria-label="ابزار کنترل نمای گراف">
                <div className="kg-zoom-readout num" aria-live="polite">
                  {formatNumber(Math.round(zoom * 100))}٪
                </div>

                <div className="kg-toolbar" dir="rtl">
                  <button
                    type="button"
                    className="kg-tool-btn kg-tool-btn--icon"
                    title="بزرگ‌نمایی"
                    aria-label="بزرگ‌نمایی گراف"
                    onClick={() => setZoom((z) => Math.min(MAX_ZOOM, +(z + 0.15).toFixed(2)))}
                  >
                    <Plus size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="kg-tool-btn kg-tool-btn--icon"
                    title="کوچک‌نمایی"
                    aria-label="کوچک‌نمایی گراف"
                    onClick={() => setZoom((z) => Math.max(MIN_ZOOM, +(z - 0.15).toFixed(2)))}
                  >
                    <Minus size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="kg-tool-btn kg-tool-btn--fit"
                    onClick={resetLayout}
                    title="تنظیم نما و بازنشانی چیدمان"
                  >
                    <Maximize size={13} aria-hidden="true" />
                    <span>تنظیم نما</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive 3-Domain Bottom Legend */}
            <div className="kg-domain-legend" role="group" aria-label="حوزه‌های گراف دانش">
              {LEGEND_ZONES.map((z) => {
                const isActive = activeZone === z.id
                return (
                  <button
                    key={z.id}
                    type="button"
                    className={`kg-legend-btn ${isActive ? 'is-active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => setActiveZone((prev) => (prev === z.id ? null : z.id))}
                  >
                    <span className="kg-legend-swatch" style={{ background: z.dotColor }} aria-hidden="true" />
                    <span>{z.legendTitle}</span>
                  </button>
                )
              })}
              {activeZone && (
                <button
                  type="button"
                  className="kg-legend-reset"
                  onClick={() => setActiveZone(null)}
                >
                  نمایش همه حوزه‌ها
                </button>
              )}
            </div>
          </div>

          <aside className="kg-inspector" aria-label="جزئیات موجودیت انتخاب‌شده">
            {activeNode ? (
              <div className="kg-inspector__content">
                <div className="kg-inspector__head">
                  <span className="kg-dot" style={{ background: activeNode.color }} aria-hidden="true" />
                  <div className="kg-inspector__title-col">
                    <h3>{activeNode.labelFa}</h3>
                    <div className="kg-inspector__subrow">
                      <span className="latin kg-inspector__en">{activeNode.labelEn}</span>
                      <span className="kg-inspector__sep">·</span>
                      <span className="kg-inspector__zone">{ZONE_MAP[activeNode.zone].title}</span>
                    </div>
                  </div>
                </div>

                <p className="kg-inspector__desc">{activeNode.description}</p>

                <div className="kg-inspector__stat">
                  <span className="kg-inspector__stat-label">حجم متناظر در داده</span>
                  <strong className="kg-inspector__stat-val num">{activeNode.recordsHint}</strong>
                </div>

                <div className="kg-inspector__rels">
                  {outgoingEdges.length > 0 && (
                    <div className="kg-rel-group">
                      <h4>
                        روابط خروجی <span className="num">({formatNumber(outgoingEdges.length)})</span>
                      </h4>
                      <ul>
                        {outgoingEdges.map((e) => {
                          const target = nodeMap[e.to]
                          return (
                            <li key={e.id}>
                              <button
                                type="button"
                                onClick={() => setSelectedId(e.to)}
                                onMouseEnter={() => setHoverEdge({ id: e.id, x: 0, y: 0 })}
                                onMouseLeave={() => setHoverEdge(null)}
                              >
                                <ArrowUpRight size={13} className="kg-rel-icon" aria-hidden="true" />
                                <span className="kg-dot kg-dot--sm" style={{ background: target?.color }} aria-hidden="true" />
                                <strong>{target?.labelFa ?? e.to}</strong>
                                <span className="kg-rel-label">{e.labelFa}</span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}

                  {incomingEdges.length > 0 && (
                    <div className="kg-rel-group">
                      <h4>
                        روابط ورودی <span className="num">({formatNumber(incomingEdges.length)})</span>
                      </h4>
                      <ul>
                        {incomingEdges.map((e) => {
                          const source = nodeMap[e.from]
                          return (
                            <li key={e.id}>
                              <button
                                type="button"
                                onClick={() => setSelectedId(e.from)}
                                onMouseEnter={() => setHoverEdge({ id: e.id, x: 0, y: 0 })}
                                onMouseLeave={() => setHoverEdge(null)}
                              >
                                <ArrowDownLeft size={13} className="kg-rel-icon" aria-hidden="true" />
                                <span className="kg-dot kg-dot--sm" style={{ background: source?.color }} aria-hidden="true" />
                                <strong>{source?.labelFa ?? e.from}</strong>
                                <span className="kg-rel-label">{e.labelFa}</span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="kg-inspector__empty">
                <h3>انتخاب موجودیت برای بررسی روابط</h3>
                <p>
                  روی هر یک از ۱۲ موجودیت موجود در سه حوزه داده‌های پایه، تجارت و حمل‌ونقل کلیک کنید تا تعریف، حجم داده و روابط ورودی و خروجی آن را ببینید.
                </p>
                <div className="kg-quick-nodes">
                  {KNOWLEDGE_GRAPH_NODES.map((n) => (
                    <button key={n.id} type="button" className="kg-quick-btn" onClick={() => setSelectedId(n.id)}>
                      <span className="kg-dot kg-dot--sm" style={{ background: n.color }} aria-hidden="true" />
                      {n.labelFa}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="kg-list-section">
          <div className="kg-list-filters" role="group" aria-label="فیلتر حوزه در فهرست روابط">
            <button
              type="button"
              className={listZoneFilter === 'all' ? 'is-active' : ''}
              onClick={() => setListZoneFilter('all')}
            >
              همه روابط <span className="num">({formatNumber(KNOWLEDGE_GRAPH_EDGES.length)})</span>
            </button>
            {ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                className={listZoneFilter === z.id ? 'is-active' : ''}
                onClick={() => setListZoneFilter(z.id)}
              >
                <span className="kg-legend-swatch" style={{ background: z.dotColor }} aria-hidden="true" />
                {z.title}
              </button>
            ))}
          </div>

          <div className="kg-list-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>مبدأ رابطه</th>
                  <th>نوع ارتباط</th>
                  <th>مقصد رابطه</th>
                  <th>شناسه فنی</th>
                </tr>
              </thead>
              <tbody>
                {filteredListEdges.map((e) => {
                  const fromNode = nodeMap[e.from]
                  const toNode = nodeMap[e.to]
                  return (
                    <tr key={e.id}>
                      <td>
                        <button
                          type="button"
                          className="kg-table-node"
                          onClick={() => {
                            setSelectedId(e.from)
                            setViewMode('graph')
                          }}
                        >
                          <span className="kg-dot kg-dot--sm" style={{ background: fromNode?.color }} aria-hidden="true" />
                          {fromNode?.labelFa}
                        </button>
                      </td>
                      <td>{e.labelFa}</td>
                      <td>
                        <button
                          type="button"
                          className="kg-table-node"
                          onClick={() => {
                            setSelectedId(e.to)
                            setViewMode('graph')
                          }}
                        >
                          <span className="kg-dot kg-dot--sm" style={{ background: toNode?.color }} aria-hidden="true" />
                          {toNode?.labelFa}
                        </button>
                      </td>
                      <td className="latin">{e.label}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
    </section>
  )
}

export function KnowledgeBasePage() {
  const route = routeById('knowledge-base')
  return (
    <div className="ds-page">
      <PageHeader title={route.label} description={route.description} />
      <KnowledgeGraphCard standalone />
    </div>
  )
}

export const KnowledgeGraphPage = KnowledgeBasePage
