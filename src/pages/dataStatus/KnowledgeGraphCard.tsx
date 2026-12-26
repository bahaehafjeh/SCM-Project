import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  GitFork,
  List,
  LocateFixed,
  Minus,
  Network,
  Orbit,
  Plus,
  Search,
  X,
} from '../../components/ui/icons'
import { KNOWLEDGE_GRAPH_EDGES, KNOWLEDGE_GRAPH_NODES } from '../../data/dataStatus'
import type { GraphEdgeDef, GraphNodeDef, GraphZoneId } from '../../data/dataStatus'
import { routeById } from '../../config/routes'
import { PageHeader } from '../../components/PageHeader'
import { AnchoredPopoverPortal, CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { TablePager } from '../../components/ui/TablePager'
import type { PageSize } from '../../components/ui/TablePager'
import { formatNumber } from '../../lib/format'
import { useIsDarkTheme } from '../../lib/useIsDarkTheme'
import { RadialKnowledgeGraph } from './RadialKnowledgeGraph'
import { SunburstKnowledgeGraph } from './SunburstKnowledgeGraph'
import '../routes/RoutesPage.css'
import './DataStatusPage.css'

interface Point {
  x: number
  y: number
}

interface Camera {
  zoom: number
  panX: number
  panY: number
}

interface ViewBoxFrame {
  x: number
  y: number
  w: number
  h: number
}

interface ZoneConfig {
  id: GraphZoneId
  title: string
  x: number
  y: number
  w: number
  h: number
  fill: string
  stroke: string
  labelColor: string
  dotColor: string
}

const WORLD_WIDTH = 960
const WORLD_HEIGHT = 500
const MIN_ZOOM = 0.65
const MAX_ZOOM = 1.85

// On desktop, frame the 3-zone graph cleanly in the open canvas area beside the right floating card.
const DESKTOP_BASE_FRAME: ViewBoxFrame = { x: -56, y: -44, w: 1430, h: 575 }
const COMPACT_BASE_FRAME: ViewBoxFrame = { x: -16, y: -28, w: 992, h: 548 }

const ZONES: ZoneConfig[] = [
  {
    id: 'base',
    title: 'داده‌های پایه',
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
    x: 318,
    y: 22,
    w: 294,
    h: 422,
    fill: '#f3f7fe',
    stroke: '#dce7fb',
    labelColor: '#6b7e9d',
    dotColor: '#416dff',
  },
  {
    id: 'transport',
    title: 'حمل‌ونقل',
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

const ZONES_DARK_STYLE: Record<GraphZoneId, { fill: string; stroke: string; labelColor: string }> = {
  base: {
    fill: '#171324',
    stroke: '#2e274a',
    labelColor: '#c4b5fd',
  },
  analytics: {
    fill: '#111827',
    stroke: '#24365c',
    labelColor: '#93c5fd',
  },
  transport: {
    fill: '#0e1d1c',
    stroke: '#1e423e',
    labelColor: '#5eead4',
  },
}

const ZONE_MAP = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<GraphZoneId, ZoneConfig>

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

const norm = (s: string) =>
  s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').replace(/\s+/g, ' ').toLowerCase()
const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val))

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
  isSourceSelected: boolean,
  isTargetSelected: boolean,
): ComputedEdge {
  if (edge.from === edge.to) {
    const cx = p1.x
    const cy = p1.y - (isSourceSelected ? 19 : 13)
    const d = `M ${cx - 8} ${cy} C ${cx - 26} ${cy - 40}, ${cx + 26} ${cy - 40}, ${cx + 9} ${cy}`
    return { edge, d, mid: { x: cx, y: cy - 33 }, isSelf: true }
  }

  const dx = p2.x - p1.x
  const dy = p2.y - p1.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist

  const rStart = isSourceSelected ? 20 : 13.5
  const rEnd = isTargetSelected ? 22.5 : 16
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

type KgViewMode = 'graph' | 'radial' | 'sunburst' | 'list'

const VIEW_MODES: KgViewMode[] = ['graph', 'radial', 'sunburst', 'list']

function ViewModeSwitch({
  viewMode,
  onChange,
}: {
  viewMode: KgViewMode
  onChange: (mode: KgViewMode) => void
}) {
  const btnRefs = useRef<Record<KgViewMode, HTMLButtonElement | null>>({
    graph: null,
    radial: null,
    sunburst: null,
    list: null,
  })

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const idx = VIEW_MODES.indexOf(viewMode)
    const dir = e.key === 'ArrowLeft' ? 1 : -1
    const next = VIEW_MODES[(idx + dir + VIEW_MODES.length) % VIEW_MODES.length]
    onChange(next)
    btnRefs.current[next]?.focus()
  }

  return (
    <div className="kg-seg" role="radiogroup" aria-label="حالت نمایش گراف" onKeyDown={onKeyDown}>
      <button
        ref={(el) => {
          btnRefs.current.graph = el
        }}
        type="button"
        role="radio"
        aria-checked={viewMode === 'graph'}
        tabIndex={viewMode === 'graph' ? 0 : -1}
        className="kg-seg__item"
        onClick={() => onChange('graph')}
      >
        <Network size={14} aria-hidden="true" />
        <span>نمای گراف</span>
      </button>
      <button
        ref={(el) => {
          btnRefs.current.radial = el
        }}
        type="button"
        role="radio"
        aria-checked={viewMode === 'radial'}
        tabIndex={viewMode === 'radial' ? 0 : -1}
        className="kg-seg__item"
        onClick={() => onChange('radial')}
      >
        <GitFork size={14} aria-hidden="true" />
        <span>نمای شعاعی</span>
      </button>
      <button
        ref={(el) => {
          btnRefs.current.sunburst = el
        }}
        type="button"
        role="radio"
        aria-checked={viewMode === 'sunburst'}
        tabIndex={viewMode === 'sunburst' ? 0 : -1}
        className="kg-seg__item"
        onClick={() => onChange('sunburst')}
      >
        <Orbit size={14} aria-hidden="true" />
        <span>نمای تابشی</span>
      </button>
      <button
        ref={(el) => {
          btnRefs.current.list = el
        }}
        type="button"
        role="radio"
        aria-checked={viewMode === 'list'}
        tabIndex={viewMode === 'list' ? 0 : -1}
        className="kg-seg__item"
        onClick={() => onChange('list')}
      >
        <List size={14} aria-hidden="true" />
        <span>فهرست روابط</span>
      </button>
    </div>
  )
}

function FocusField({
  nodes,
  value,
  onChange,
}: {
  nodes: GraphNodeDef[]
  value: string | null
  onChange: (id: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const activeNode = value ? (nodes.find((n) => n.id === value) ?? null) : null
  const active = activeNode !== null

  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => {
      const target = e.target as Node
      if (!root.current?.contains(target) && !popRef.current?.contains(target)) setOpen(false)
    }
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const trimmed = norm(q.trim())
  const shown = trimmed
    ? nodes.filter((n) => norm(n.labelFa).includes(trimmed) || norm(n.labelEn).includes(trimmed))
    : nodes

  const showAllOpt = !trimmed || norm('همه').includes(trimmed)

  const pickNode = (nodeId: string | null) => {
    onChange(nodeId === null || value === nodeId ? null : nodeId)
    setOpen(false)
    setQ('')
  }

  return (
    <div className={`rfield ${active ? 'is-active' : ''} ${open ? 'is-open' : ''}`} ref={root}>
      <button
        type="button"
        className="rfield__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="rfield__label">تمرکز روی موجودیت</span>
        <span className="rfield__value">{activeNode ? activeNode.labelFa : 'همه'}</span>
        <ChevronDown size={14} className="rfield__chev" aria-hidden="true" />
      </button>
      <AnchoredPopoverPortal
        anchorEl={root.current}
        open={open}
        prefer="bottom"
        align="start"
        offset={4}
        matchWidth
        popRef={popRef}
        className="routes-page routes-page--glass"
        interactive
      >
        <div className="rfield__pop" id={id}>
          <label className="rfield__search">
            <Search size={14} aria-hidden="true" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="جستجوی موجودیت..."
              aria-label="جستجوی موجودیت"
            />
          </label>
          <ul role="listbox" aria-label="تمرکز روی موجودیت">
            {showAllOpt && (
              <li role="option" aria-selected={!active}>
                <button type="button" onClick={() => pickNode(null)}>
                  <span className="rfield__opt-label">همه</span>
                  {!active && <Check size={14} className="rfield__opt-check" aria-hidden="true" />}
                </button>
              </li>
            )}
            {shown.map((n) => {
              const selected = value === n.id
              return (
                <li key={n.id} role="option" aria-selected={selected}>
                  <button type="button" onClick={() => pickNode(n.id)}>
                    <span className="rfield__opt-label">{n.labelFa}</span>
                    {selected && <Check size={14} className="rfield__opt-check" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
            {!showAllOpt && !shown.length && <li className="rfield__none">موجودیتی پیدا نشد.</li>}
          </ul>
        </div>
      </AnchoredPopoverPortal>
    </div>
  )
}

export function KnowledgeGraphCard({
  onClose,
}: {
  standalone?: boolean
  onClose?: () => void
}) {
  const isDark = useIsDarkTheme()
  const [positions, setPositions] = useState<Record<string, Point>>(cloneInitialPositions)
  const [selectedId, setSelectedId] = useState<string | null>('TradeRoute')
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [hoverEdge, setHoverEdge] = useState<{ id: string; x: number; y: number } | null>(null)
  const [query, setQuery] = useState('')
  const [camera, setCamera] = useState<Camera>({ zoom: 1, panX: 0, panY: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<KgViewMode>('graph')
  const [listZoneFilter, setListZoneFilter] = useState<'all' | GraphZoneId>('all')
  const [listPage, setListPage] = useState(0)
  const [listPageSize, setListPageSize] = useState<PageSize>(10)
  const [inspectorOpen, setInspectorOpen] = useState(true)

  const handleViewModeChange = useCallback((next: KgViewMode) => {
    setViewMode(next)
    if (next === 'radial' || next === 'sunburst') {
      // Let the symmetric radial & sunburst diagrams breathe unobstructed until a node is clicked
      setInspectorOpen(false)
      setSelectedId(null)
    }
  }, [])
  const [compactLayout, setCompactLayout] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 1023px)').matches : false,
  )
  const initialFrame = compactLayout || !inspectorOpen ? COMPACT_BASE_FRAME : DESKTOP_BASE_FRAME
  const [displayFrame, setDisplayFrame] = useState<ViewBoxFrame>(initialFrame)

  const svgRef = useRef<SVGSVGElement>(null)
  const positionsRef = useRef<Record<string, Point>>(positions)
  const targetCamRef = useRef<Camera>({ zoom: 1, panX: 0, panY: 0 })
  const displayCamRef = useRef<Camera>({ zoom: 1, panX: 0, panY: 0 })
  const targetFrameRef = useRef<ViewBoxFrame>(initialFrame)
  const displayFrameRef = useRef<ViewBoxFrame>(initialFrame)
  const rafRef = useRef<number | null>(null)
  const nodeAnimRafRef = useRef<number | null>(null)
  const lastFrameRef = useRef<number>(0)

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
    lastClientX: number
    lastClientY: number
    lastTime: number
    vx: number
    vy: number
    moved: boolean
  } | null>(null)

  const suppressClickRef = useRef(false)

  useEffect(() => {
    positionsRef.current = positions
  }, [positions])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)')
    const onChange = () => setCompactLayout(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (viewMode !== 'graph') {
      setHoverEdge(null)
      setHoverId(null)
    }
  }, [viewMode])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      if (nodeAnimRafRef.current !== null) cancelAnimationFrame(nodeAnimRafRef.current)
    }
  }, [])

  const targetBaseFrame = useMemo(() => {
    if (compactLayout || !inspectorOpen) return COMPACT_BASE_FRAME
    return DESKTOP_BASE_FRAME
  }, [compactLayout, inspectorOpen])

  const animateCamera = useCallback((patch: Partial<Camera>, immediate = false) => {
    const prevTarget = targetCamRef.current
    const nextTarget: Camera = {
      zoom: clamp(patch.zoom ?? prevTarget.zoom, MIN_ZOOM, MAX_ZOOM),
      panX: clamp(patch.panX ?? prevTarget.panX, -420, 420),
      panY: clamp(patch.panY ?? prevTarget.panY, -260, 260),
    }
    targetCamRef.current = nextTarget

    const reducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (immediate || reducedMotion) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      displayCamRef.current = nextTarget
      setCamera(nextTarget)
      if (reducedMotion) {
        displayFrameRef.current = targetFrameRef.current
        setDisplayFrame(targetFrameRef.current)
      }
      return
    }

    if (rafRef.current !== null) return
    lastFrameRef.current = performance.now()

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastFrameRef.current) / 1000))
      lastFrameRef.current = now

      const alpha = 1 - Math.exp(-dt * 12.5)
      const cur = displayCamRef.current
      const tgt = targetCamRef.current
      const curF = displayFrameRef.current
      const tgtF = targetFrameRef.current

      const dz = tgt.zoom - cur.zoom
      const dx = tgt.panX - cur.panX
      const dy = tgt.panY - cur.panY
      const dfx = tgtF.x - curF.x
      const dfy = tgtF.y - curF.y
      const dfw = tgtF.w - curF.w
      const dfh = tgtF.h - curF.h

      const camDone = Math.abs(dz) < 0.0006 && Math.abs(dx) < 0.12 && Math.abs(dy) < 0.12
      const frameDone =
        Math.abs(dfx) < 0.15 && Math.abs(dfy) < 0.15 && Math.abs(dfw) < 0.25 && Math.abs(dfh) < 0.25

      if (camDone && frameDone) {
        displayCamRef.current = tgt
        displayFrameRef.current = tgtF
        setCamera(tgt)
        setDisplayFrame(tgtF)
        rafRef.current = null
        return
      }

      const nextDisplay: Camera = {
        zoom: camDone ? tgt.zoom : cur.zoom + dz * alpha,
        panX: camDone ? tgt.panX : cur.panX + dx * alpha,
        panY: camDone ? tgt.panY : cur.panY + dy * alpha,
      }
      const nextFrame: ViewBoxFrame = frameDone
        ? tgtF
        : {
            x: curF.x + dfx * alpha,
            y: curF.y + dfy * alpha,
            w: curF.w + dfw * alpha,
            h: curF.h + dfh * alpha,
          }

      displayCamRef.current = nextDisplay
      displayFrameRef.current = nextFrame
      setCamera(nextDisplay)
      setDisplayFrame(nextFrame)
      rafRef.current = requestAnimationFrame(step)
    }

    rafRef.current = requestAnimationFrame(step)
  }, [])

  useEffect(() => {
    targetFrameRef.current = targetBaseFrame
    animateCamera({})
  }, [animateCamera, targetBaseFrame])

  const nodeMap = useMemo(
    () => Object.fromEntries(KNOWLEDGE_GRAPH_NODES.map((n) => [n.id, n])) as Record<string, GraphNodeDef>,
    [],
  )

  const focusNodeId = hoverId ?? selectedId
  const trimmedQuery = norm(query.trim())

  const { matchedIds, matchedEdgeIds } = useMemo(() => {
    if (!trimmedQuery) return { matchedIds: null, matchedEdgeIds: null }
    const directNodes = new Set(
      KNOWLEDGE_GRAPH_NODES.filter(
        (n) =>
          norm(n.labelFa).includes(trimmedQuery) ||
          norm(n.labelEn).includes(trimmedQuery) ||
          norm(n.description).includes(trimmedQuery),
      ).map((n) => n.id),
    )
    const edges = new Set<string>()
    const nodes = new Set<string>(directNodes)
    KNOWLEDGE_GRAPH_EDGES.forEach((e) => {
      const edgeTextMatches =
        norm(e.labelFa).includes(trimmedQuery) || norm(e.label).includes(trimmedQuery)
      if (edgeTextMatches) {
        edges.add(e.id)
        nodes.add(e.from)
        nodes.add(e.to)
      } else if (directNodes.has(e.from) || directNodes.has(e.to)) {
        edges.add(e.id)
      }
    })
    return { matchedIds: nodes, matchedEdgeIds: edges }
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

  const anyFilter = Boolean(query.trim()) || selectedId !== null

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

  const totalListPages = Math.max(1, Math.ceil(filteredListEdges.length / listPageSize))
  const safeListPage = Math.min(listPage, totalListPages - 1)
  const pagedListEdges = useMemo(
    () => filteredListEdges.slice(safeListPage * listPageSize, (safeListPage + 1) * listPageSize),
    [filteredListEdges, listPageSize, safeListPage],
  )

  const selectNode = useCallback(
    (nodeId: string | null, panIntoView = false) => {
      setSelectedId(nodeId)
      if (nodeId) setInspectorOpen(true)
      if (nodeId && panIntoView && targetCamRef.current.zoom > 1.08) {
        const pt = positionsRef.current[nodeId]
        const tgtF = targetFrameRef.current
        if (pt) {
          const cx = tgtF.x + tgtF.w / 2
          const cy = tgtF.y + tgtF.h / 2
          animateCamera({
            panX: cx - pt.x,
            panY: cy - pt.y,
          })
        }
      }
    },
    [animateCamera],
  )

  const handleNodePointerDown = (nodeId: string, e: ReactPointerEvent<SVGGElement>) => {
    e.stopPropagation()
    const pt = positions[nodeId]
    if (!pt) return
    if (nodeAnimRafRef.current !== null) {
      cancelAnimationFrame(nodeAnimRafRef.current)
      nodeAnimRafRef.current = null
    }
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    setHoverEdge(null)
    setDraggingNodeId(nodeId)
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
    setHoverEdge(null)
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origPanX: targetCamRef.current.panX,
      origPanY: targetCamRef.current.panY,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      lastTime: performance.now(),
      vx: 0,
      vy: 0,
      moved: false,
    }
    setIsPanning(true)
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const curZoom = displayCamRef.current.zoom
    const curF = displayFrameRef.current
    const vbW = curF.w / curZoom
    const vbH = curF.h / curZoom
    const svgScale = Math.max(vbW / Math.max(rect.width, 1), vbH / Math.max(rect.height, 1))

    const nd = nodeDragRef.current
    if (nd) {
      const dx = (e.clientX - nd.startX) * svgScale
      const dy = (e.clientY - nd.startY) * svgScale
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) nd.moved = true
      setPositions((prev) => ({
        ...prev,
        [nd.id]: {
          x: clamp(nd.origX + dx, 36, WORLD_WIDTH - 36),
          y: clamp(nd.origY + dy, 46, WORLD_HEIGHT - 36),
        },
      }))
      return
    }

    const pd = panDragRef.current
    if (pd) {
      const now = performance.now()
      const dt = Math.max(4, now - pd.lastTime)
      const stepVx = ((e.clientX - pd.lastClientX) * svgScale) / dt
      const stepVy = ((e.clientY - pd.lastClientY) * svgScale) / dt
      pd.vx = pd.vx * 0.55 + clamp(stepVx, -2.5, 2.5) * 0.45
      pd.vy = pd.vy * 0.55 + clamp(stepVy, -2.5, 2.5) * 0.45
      pd.lastClientX = e.clientX
      pd.lastClientY = e.clientY
      pd.lastTime = now

      const dx = (e.clientX - pd.startX) * svgScale
      const dy = (e.clientY - pd.startY) * svgScale
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) pd.moved = true
      animateCamera(
        {
          panX: pd.origPanX + dx,
          panY: pd.origPanY + dy,
        },
        true,
      )
    }
  }

  const handlePointerUp = (nodeId?: string) => {
    const nd = nodeDragRef.current
    nodeDragRef.current = null
    setDraggingNodeId(null)
    if (nd) {
      if (!nd.moved && nodeId) {
        if (selectedId === nodeId) {
          setSelectedId(null)
        } else {
          selectNode(nodeId, false)
        }
      }
      suppressClickRef.current = true
      return
    }

    const pd = panDragRef.current
    panDragRef.current = null
    setIsPanning(false)
    if (pd?.moved) {
      suppressClickRef.current = true
      const recent = performance.now() - pd.lastTime < 80
      const speed = Math.hypot(pd.vx, pd.vy)
      if (recent && speed > 0.08) {
        animateCamera({
          panX: targetCamRef.current.panX + clamp(pd.vx * 115, -140, 140),
          panY: targetCamRef.current.panY + clamp(pd.vy * 115, -95, 95),
        })
      }
    }
  }

  const handleWheel = (e: ReactWheelEvent<SVGSVGElement>) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    if (!svgRef.current) return

    const rect = svgRef.current.getBoundingClientRect()
    const prev = targetCamRef.current
    const tgtF = targetFrameRef.current
    const step = e.deltaY < 0 ? 0.14 : -0.14
    const nextZoom = clamp(+(prev.zoom + step).toFixed(2), MIN_ZOOM, MAX_ZOOM)
    if (nextZoom === prev.zoom) return

    // Anchor zoom smoothly toward the cursor position
    const normX = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5
    const normY = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5
    const spanDeltaW = tgtF.w / prev.zoom - tgtF.w / nextZoom
    const spanDeltaH = tgtF.h / prev.zoom - tgtF.h / nextZoom

    animateCamera({
      zoom: nextZoom,
      panX: prev.panX - normX * spanDeltaW,
      panY: prev.panY - normY * spanDeltaH,
    })
  }

  const resetLayout = () => {
    setHoverEdge(null)
    animateCamera({ zoom: 1, panX: 0, panY: 0 })

    const reducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reducedMotion) {
      if (nodeAnimRafRef.current !== null) {
        cancelAnimationFrame(nodeAnimRafRef.current)
        nodeAnimRafRef.current = null
      }
      setPositions(cloneInitialPositions())
      return
    }

    if (nodeAnimRafRef.current !== null) cancelAnimationFrame(nodeAnimRafRef.current)
    let lastTime = performance.now()

    const stepNodes = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000))
      lastTime = now
      const alpha = 1 - Math.exp(-dt * 13)

      let allSettled = true
      const next: Record<string, Point> = {}
      const curPos = positionsRef.current

      for (const [id, target] of Object.entries(INITIAL_NODE_POSITIONS)) {
        const cur = curPos[id] ?? target
        const dx = target.x - cur.x
        const dy = target.y - cur.y
        if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) {
          next[id] = { ...target }
        } else {
          allSettled = false
          next[id] = {
            x: cur.x + dx * alpha,
            y: cur.y + dy * alpha,
          }
        }
      }

      positionsRef.current = next
      setPositions(next)

      if (allSettled) {
        nodeAnimRafRef.current = null
      } else {
        nodeAnimRafRef.current = requestAnimationFrame(stepNodes)
      }
    }

    nodeAnimRafRef.current = requestAnimationFrame(stepNodes)
  }

  const vbW = displayFrame.w / camera.zoom
  const vbH = displayFrame.h / camera.zoom
  const vbX = displayFrame.x + (displayFrame.w - vbW) / 2 - camera.panX
  const vbY = displayFrame.y + (displayFrame.h - vbH) / 2 - camera.panY

  const hoveredEdgeObj = hoverEdge
    ? (KNOWLEDGE_GRAPH_EDGES.find((e) => e.id === hoverEdge.id) ?? null)
    : null

  const computedEdges = useMemo(() => {
    return KNOWLEDGE_GRAPH_EDGES.map((edge) => {
      const p1 = positions[edge.from]
      const p2 = positions[edge.to]
      if (!p1 || !p2) return null
      return buildEdgeGeometry(edge, p1, p2, focusNodeId === edge.from, focusNodeId === edge.to)
    }).filter((item): item is ComputedEdge => item !== null)
  }, [positions, focusNodeId])

  const outgoingEdgeColor = isDark ? '#60a5fa' : '#416dff'
  const incomingEdgeColor = isDark ? '#fb923c' : '#ea580c'

  const inspectorCard = (
    <aside className="kg-inspector kg-glass-card" aria-label="جزئیات موجودیت انتخاب‌شده">
      {activeNode ? (
        <div key={activeNode.id} className="kg-inspector__content">
          <div className="kg-inspector__head">
            <div className="kg-inspector__title-col">
              <div className="kg-inspector__title-row">
                <span className="kg-dot kg-dot--head" style={{ background: activeNode.color }} aria-hidden="true" />
                <h3>{activeNode.labelFa}</h3>
              </div>
              <div className="kg-inspector__subrow">
                <span className="latin kg-inspector__en">{activeNode.labelEn}</span>
                <span className="kg-inspector__sep">·</span>
                <span className="kg-inspector__zone">{ZONE_MAP[activeNode.zone].title}</span>
              </div>
            </div>
            {!compactLayout && (
              <button
                type="button"
                className="kg-inspector__close"
                aria-label="بستن پنل جزئیات"
                title="بستن پنل جزئیات"
                onClick={() => setInspectorOpen(false)}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <p className="kg-inspector__desc">{activeNode.description}</p>

          <div className="kg-inspector__stat">
            <span className="kg-inspector__stat-label">حجم متناظر در داده</span>
            <strong className="kg-inspector__stat-val num">{activeNode.recordsHint}</strong>
          </div>

          <div className="kg-inspector__rels">
            <div className="kg-rel-group kg-rel-group--out">
              <h4>
                <ArrowUpRight size={13} className="kg-rel-icon" aria-hidden="true" />
                روابط خروجی <span className="num">({formatNumber(outgoingEdges.length)})</span>
              </h4>
              {outgoingEdges.length > 0 ? (
                <ul>
                  {outgoingEdges.map((e) => {
                    const target = nodeMap[e.to]
                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          onClick={() => selectNode(e.to, true)}
                          onMouseEnter={() => setHoverEdge({ id: e.id, x: 0, y: 0 })}
                          onMouseLeave={() => setHoverEdge(null)}
                        >
                          <span className="kg-rel-top">
                            <span
                              className="kg-dot kg-dot--sm"
                              style={{ background: target?.color }}
                              aria-hidden="true"
                            />
                            <strong>{target?.labelFa ?? e.to}</strong>
                          </span>
                          <span className="kg-rel-label">{e.labelFa}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="kg-rel-empty">رابطه خروجی ثبت نشده است</p>
              )}
            </div>

            <div className="kg-rel-group kg-rel-group--in">
              <h4>
                <ArrowDownLeft size={13} className="kg-rel-icon" aria-hidden="true" />
                روابط ورودی <span className="num">({formatNumber(incomingEdges.length)})</span>
              </h4>
              {incomingEdges.length > 0 ? (
                <ul>
                  {incomingEdges.map((e) => {
                    const source = nodeMap[e.from]
                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          onClick={() => selectNode(e.from, true)}
                          onMouseEnter={() => setHoverEdge({ id: e.id, x: 0, y: 0 })}
                          onMouseLeave={() => setHoverEdge(null)}
                        >
                          <span className="kg-rel-top">
                            <span
                              className="kg-dot kg-dot--sm"
                              style={{ background: source?.color }}
                              aria-hidden="true"
                            />
                            <strong>{source?.labelFa ?? e.from}</strong>
                          </span>
                          <span className="kg-rel-label">{e.labelFa}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="kg-rel-empty">رابطه ورودی ثبت نشده است</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="kg-inspector__empty">
          <div className="kg-inspector__head">
            <div className="kg-inspector__title-col">
              <h3>انتخاب موجودیت برای بررسی روابط</h3>
            </div>
            {!compactLayout && (
              <button
                type="button"
                className="kg-inspector__close"
                aria-label="بستن پنل جزئیات"
                title="بستن پنل جزئیات"
                onClick={() => setInspectorOpen(false)}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <p>
            روی هر یک از ۱۲ موجودیت موجود در سه حوزه داده‌های پایه، تجارت و حمل‌ونقل کلیک کنید تا تعریف، حجم داده و روابط ورودی و خروجی آن را ببینید.
          </p>
          <div className="kg-quick-nodes">
            {KNOWLEDGE_GRAPH_NODES.map((n) => (
              <button key={n.id} type="button" className="kg-quick-btn" onClick={() => selectNode(n.id, true)}>
                <span className="kg-dot kg-dot--sm" style={{ background: n.color }} aria-hidden="true" />
                {n.labelFa}
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  )

  const sideInspectorNode = !compactLayout && inspectorOpen ? (
    <div
      className="kg-float-side"
      onMouseEnter={() => {
        setHoverEdge(null)
        setHoverId(null)
      }}
    >
      {inspectorCard}
    </div>
  ) : null

  const sideReopenNode = !compactLayout && !inspectorOpen ? (
    <div
      className="kg-float-side-toggle"
      onMouseEnter={() => {
        setHoverEdge(null)
        setHoverId(null)
      }}
    >
      <button
        type="button"
        className="kg-reopen-btn kg-glass-card"
        aria-label="باز کردن پنل جزئیات موجودیت"
        title="باز کردن پنل جزئیات موجودیت"
        onClick={() => setInspectorOpen(true)}
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
    </div>
  ) : null

  const viewSwitchNode = <ViewModeSwitch viewMode={viewMode} onChange={handleViewModeChange} />

  return (
    <section className="kg-workspace" aria-label="گراف دانش زنجیره تأمین">
      <section className="rfilters kg-filters" aria-label="فیلترهای گراف دانش">
        <div className="kg-filter-row">
          <h2 className="kg-filter-title">
            <Filter size={15} aria-hidden="true" />
            فیلترها
          </h2>

          <label className="rfield kg-rsearch">
            <Search size={14} className="kg-rsearch__icon" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setListPage(0)
              }}
              placeholder="جستجوی موجودیت یا رابطه..."
              aria-label="جستجوی گره یا رابطه در گراف دانش"
            />
            {query && (
              <button
                type="button"
                className="rfield__clear"
                onClick={() => {
                  setQuery('')
                  setListPage(0)
                }}
                aria-label="پاک کردن جستجو"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </label>

          <div className="kg-filter-focus">
            <FocusField
              nodes={KNOWLEDGE_GRAPH_NODES}
              value={selectedId}
              onChange={(v) => selectNode(v, true)}
            />
          </div>

          <div className="kg-filter-clear">
            <button
              type="button"
              className={`rfilters__clear ${anyFilter ? 'is-on' : ''}`}
              disabled={!anyFilter}
              onClick={() => {
                setQuery('')
                setSelectedId(null)
                setListPage(0)
              }}
            >
              پاک کردن فیلترها
            </button>
            {onClose && (
              <button type="button" className="ds-btn ds-btn--ghost" onClick={onClose}>
                بستن
              </button>
            )}
          </div>
        </div>
      </section>

      {viewMode === 'graph' ? (
        <div className="kg-stage-shell">
          <div className="kg-canvas">
            <svg
              ref={svgRef}
              viewBox={`${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`}
              className={`kg-svg ${isPanning ? 'is-panning' : ''}`}
              role="img"
              aria-label="نمودار سه حوزه‌ای گراف دانش زنجیره تأمین با ۱۲ موجودیت و ۲۵ رابطه"
              onPointerDown={(e) => {
                setHoverEdge(null)
                handleCanvasPointerDown(e)
              }}
              onPointerMove={handlePointerMove}
              onMouseMove={(e) => {
                if (hoverEdge && !(e.target as Element | null)?.closest?.('.kg-edge-group')) {
                  setHoverEdge(null)
                }
              }}
              onPointerUp={() => handlePointerUp()}
              onPointerCancel={() => handlePointerUp()}
              onPointerLeave={() => {
                setHoverEdge(null)
                setHoverId(null)
                if (panDragRef.current) {
                  handlePointerUp()
                }
              }}
              onMouseLeave={() => {
                setHoverEdge(null)
                setHoverId(null)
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
                  id="kg-arrow-out"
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
                  id="kg-arrow-in"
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

              {/* 3 Architectural Domain Zones */}
              <g className="kg-zones">
                {ZONES.map((zone) => {
                  const darkZone = isDark ? ZONES_DARK_STYLE[zone.id] : null
                  return (
                    <g key={zone.id} className="kg-zone">
                      <rect
                        x={zone.x}
                        y={zone.y}
                        width={zone.w}
                        height={zone.h}
                        rx={16}
                        fill={darkZone ? darkZone.fill : zone.fill}
                        stroke={darkZone ? darkZone.stroke : 'none'}
                        strokeWidth={darkZone ? 1 : 0}
                      />
                      <text
                        x={zone.x + zone.w - 16}
                        y={zone.y + 22}
                        textAnchor="end"
                        fill={darkZone ? darkZone.labelColor : zone.labelColor}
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
                  const isSearchEdge = matchedEdgeIds !== null && matchedEdgeIds.has(edge.id)
                  const isNodeEdge =
                    matchedEdgeIds === null &&
                    focusNodeId !== null &&
                    (edge.from === focusNodeId || edge.to === focusNodeId)
                  if (isHoverThisEdge || isSearchEdge || isNodeEdge) return null

                  const isDim = matchedEdgeIds !== null || focusNodeId !== null

                  return (
                    <g
                      key={edge.id}
                      className="kg-edge-group"
                      onMouseEnter={(ev) => {
                        if (!nodeDragRef.current && !panDragRef.current) {
                          setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })
                        }
                      }}
                      onMouseMove={(ev) => {
                        if (!nodeDragRef.current && !panDragRef.current) {
                          setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })
                        }
                      }}
                      onMouseLeave={() => setHoverEdge(null)}
                      onClick={(ev) => {
                        ev.stopPropagation()
                        selectNode(edge.from, false)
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
                  const isSearchEdge = matchedEdgeIds !== null && matchedEdgeIds.has(edge.id)
                  const isNodeEdge =
                    matchedEdgeIds === null &&
                    focusNodeId !== null &&
                    (edge.from === focusNodeId || edge.to === focusNodeId)
                  if (!isHoverThisEdge && !isSearchEdge && !isNodeEdge) return null

                  const isIncoming =
                    matchedEdgeIds === null &&
                    focusNodeId !== null &&
                    edge.to === focusNodeId &&
                    edge.from !== focusNodeId
                  const dirClass = isIncoming ? 'is-in' : 'is-out'

                  return (
                    <g
                      key={`${edge.id}-active`}
                      className={`kg-edge-group is-active ${dirClass}`}
                      onMouseEnter={(ev) => {
                        if (!nodeDragRef.current && !panDragRef.current) {
                          setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })
                        }
                      }}
                      onMouseMove={(ev) => {
                        if (!nodeDragRef.current && !panDragRef.current) {
                          setHoverEdge({ id: edge.id, x: ev.clientX, y: ev.clientY })
                        }
                      }}
                      onMouseLeave={() => setHoverEdge(null)}
                      onClick={(ev) => {
                        ev.stopPropagation()
                        selectNode(edge.from, false)
                      }}
                    >
                      <path
                        d={d}
                        fill="none"
                        className={`kg-edge is-active ${dirClass} ${isHoverThisEdge ? 'is-hovered' : ''}`}
                        markerEnd={isIncoming ? 'url(#kg-arrow-in)' : 'url(#kg-arrow-out)'}
                      />
                      <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                      {isHoverThisEdge && (
                        <text
                          x={mid.x}
                          y={mid.y - 5}
                          textAnchor="middle"
                          className={`kg-edge-label ${dirClass}`}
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
                  const isConnected = focusNodeId ? connectedMap.get(focusNodeId)?.has(node.id) : true
                  const isSearchMatch = matchedIds ? matchedIds.has(node.id) : true
                  const isDragging = draggingNodeId === node.id

                  const isDimmed =
                    matchedIds !== null
                      ? !isSearchMatch && !isHovered
                      : focusNodeId !== null && !isConnected

                  const hoveredEdgeTouchesNode =
                    hoveredEdgeObj !== null &&
                    (hoveredEdgeObj.from === node.id || hoveredEdgeObj.to === node.id)

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${pt.x}, ${pt.y})`}
                      className={`kg-node ${isSelected ? 'is-selected' : ''} ${
                        isHovered ? 'is-hovered' : ''
                      } ${isDragging ? 'is-dragging' : ''} ${
                        isDimmed && !hoveredEdgeTouchesNode ? 'is-dim' : ''
                      }`}
                      onPointerDown={(e) => handleNodePointerDown(node.id, e)}
                      onPointerUp={() => handlePointerUp(node.id)}
                      onPointerCancel={() => handlePointerUp(node.id)}
                      onMouseEnter={() => {
                        setHoverEdge(null)
                        if (!nodeDragRef.current && !panDragRef.current) setHoverId(node.id)
                      }}
                      onMouseLeave={() => setHoverId(null)}
                      onClick={(e) => e.stopPropagation()}
                      role="button"
                      tabIndex={0}
                      aria-label={`${node.labelFa} (${node.labelEn})`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          if (selectedId === node.id) {
                            setSelectedId(null)
                          } else {
                            selectNode(node.id, true)
                          }
                        }
                      }}
                    >
                      <circle r={23} fill="transparent" className="kg-node__hit" />
                      <circle
                        r={16}
                        fill="none"
                        stroke={node.color}
                        strokeWidth={2}
                        className="kg-node__ring"
                      />
                      <circle
                        r={10.5}
                        fill={node.color}
                        stroke={isDark ? '#18181b' : 'var(--color-card)'}
                        strokeWidth={2}
                        className="kg-node__core"
                      />
                      <text
                        y={26}
                        textAnchor="middle"
                        className={`kg-node__fa ${isSelected ? 'is-selected' : ''}`}
                        style={isSelected ? { fill: isDark ? '#ffffff' : node.color } : undefined}
                      >
                        {node.labelFa}
                      </text>
                    </g>
                  )
                })}
              </g>
            </svg>

            {/* Top-left (RTL end): View Switcher + Vertical Zoom Controls (matching RoutesPage) */}
            <div
              className="kg-float-left-stack"
              onMouseEnter={() => {
                setHoverEdge(null)
                setHoverId(null)
              }}
            >
              {viewSwitchNode}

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
                  onClick={resetLayout}
                >
                  <LocateFixed size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Desktop Floating Right Inspector Card / Same-corner Reopen Button */}
            {sideInspectorNode || sideReopenNode}
          </div>

          {/* Mobile / Tablet Stacked Inspector Card */}
          {compactLayout && <div className="kg-compact-side">{inspectorCard}</div>}
        </div>
      ) : viewMode === 'radial' ? (
        <RadialKnowledgeGraph
          selectedId={selectedId}
          onSelectNode={(id) => selectNode(id, false)}
          matchedIds={matchedIds}
          matchedEdgeIds={matchedEdgeIds}
          viewSwitch={viewSwitchNode}
          sideInspector={sideInspectorNode}
          sideReopen={sideReopenNode}
          compactLayout={compactLayout}
        />
      ) : viewMode === 'sunburst' ? (
        <SunburstKnowledgeGraph
          selectedId={selectedId}
          onSelectNode={(id) => selectNode(id, false)}
          matchedIds={matchedIds}
          matchedEdgeIds={matchedEdgeIds}
          viewSwitch={viewSwitchNode}
          sideInspector={sideInspectorNode}
          sideReopen={sideReopenNode}
          compactLayout={compactLayout}
        />
      ) : (
        <div className="kg-list-shell">
          <div className="kg-list-head">
            <div className="kg-list-filters" role="group" aria-label="فیلتر حوزه در فهرست روابط">
              <button
                type="button"
                className={listZoneFilter === 'all' ? 'is-active' : ''}
                onClick={() => {
                  setListZoneFilter('all')
                  setListPage(0)
                }}
              >
                همه روابط <span className="num">({formatNumber(KNOWLEDGE_GRAPH_EDGES.length)})</span>
              </button>
              {ZONES.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  className={listZoneFilter === z.id ? 'is-active' : ''}
                  onClick={() => {
                    setListZoneFilter(z.id)
                    setListPage(0)
                  }}
                >
                  <span className="kg-legend-swatch" style={{ background: z.dotColor }} aria-hidden="true" />
                  {z.title}
                </button>
              ))}
            </div>

            {viewSwitchNode}
          </div>

          <div className="kg-list-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>مبدأ رابطه</th>
                  <th>نوع ارتباط</th>
                  <th>مقصد رابطه</th>
                  <th className="kg-col-code">شناسه فنی</th>
                </tr>
              </thead>
              <tbody>
                {pagedListEdges.map((e) => {
                  const fromNode = nodeMap[e.from]
                  const toNode = nodeMap[e.to]
                  return (
                    <tr key={e.id}>
                      <td>
                        <button
                          type="button"
                          className="kg-table-node"
                          onClick={() => {
                            selectNode(e.from, false)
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
                            selectNode(e.to, false)
                            setViewMode('graph')
                          }}
                        >
                          <span className="kg-dot kg-dot--sm" style={{ background: toNode?.color }} aria-hidden="true" />
                          {toNode?.labelFa}
                        </button>
                      </td>
                      <td className="latin kg-col-code">{e.label}</td>
                    </tr>
                  )
                })}
                {filteredListEdges.length === 0 && (
                  <tr>
                    <td colSpan={4} className="kg-list-empty">
                      رابطه‌ای مطابق جستجو یا فیلتر حوزه پیدا نشد.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <TablePager
            page={safeListPage + 1}
            pages={totalListPages}
            size={listPageSize}
            unitLabel="رابطه / صفحه"
            disabled={filteredListEdges.length === 0}
            onPage={(p) => setListPage(p - 1)}
            onSize={(n) => {
              setListPageSize(n)
              setListPage(0)
            }}
          />
        </div>
      )}

      {viewMode === 'graph' && hoveredEdgeObj && hoverEdge && hoverEdge.x > 0 && (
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
  const route = routeById('data-graph')
  return (
    <div className="ds-page routes-page kg-page">
      <PageHeader
        title={route.label}
        description={route.description}
        crumbs={[{ label: 'پایگاه دانش' }]}
        meta={
          <div className="rhead">
            <span className="rhead__data">
              <Network size={14} aria-hidden="true" />
              {formatNumber(KNOWLEDGE_GRAPH_NODES.length)} موجودیت · {formatNumber(KNOWLEDGE_GRAPH_EDGES.length)} رابطه ·{' '}
              {formatNumber(ZONES.length)} حوزه
            </span>
          </div>
        }
      />
      <KnowledgeGraphCard standalone />
    </div>
  )
}

export const KnowledgeGraphPage = KnowledgeBasePage
