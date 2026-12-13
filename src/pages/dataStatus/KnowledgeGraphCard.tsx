import { useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { List, Maximize2, Minimize2, Network, Plus, Minus, RotateCcw, Search, X } from 'lucide-react'
import { KNOWLEDGE_GRAPH_EDGES, KNOWLEDGE_GRAPH_NODES } from '../../data/dataStatus'
import type { GraphNodeDef } from '../../data/dataStatus'
import { routeById } from '../../config/routes'
import { PageHeader } from '../../components/PageHeader'
import { Select } from '../../components/ui/Select'
import { formatNumber } from '../../lib/format'
import './DataStatusPage.css'

interface Point {
  x: number
  y: number
}

const DEFAULT_WIDTH = 920
const DEFAULT_HEIGHT = 480

function initialNodePositions(): Record<string, Point> {
  const cx = DEFAULT_WIDTH / 2
  const cy = DEFAULT_HEIGHT / 2 + 4
  const rx = 280
  const ry = 186
  const pos: Record<string, Point> = {}
  KNOWLEDGE_GRAPH_NODES.forEach((node, idx) => {
    // Place Country at top-center (-90 deg) and distribute clockwise like the reference schema
    const angle = -Math.PI / 2 + (idx / KNOWLEDGE_GRAPH_NODES.length) * Math.PI * 2
    pos[node.id] = {
      x: Math.round(cx + Math.cos(angle) * rx),
      y: Math.round(cy + Math.sin(angle) * ry),
    }
  })
  return pos
}

const norm = (s: string) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase()

export function KnowledgeGraphCard({
  standalone = false,
  onClose,
}: {
  standalone?: boolean
  onClose?: () => void
}) {
  const [positions, setPositions] = useState<Record<string, Point>>(initialNodePositions)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [zoom, setZoom] = useState(1)
  const [expanded, setExpanded] = useState(standalone)
  const [viewMode, setViewMode] = useState<'graph' | 'list'>('graph')

  const svgRef = useRef<SVGSVGElement>(null)
  const dragState = useRef<{
    id: string
    startX: number
    startY: number
    origX: number
    origY: number
    moved: boolean
  } | null>(null)

  const focusNodeId = hoverId ?? selectedId
  const trimmedQuery = norm(query.trim())

  const matchedIds = useMemo(() => {
    if (!trimmedQuery) return null
    return new Set(
      KNOWLEDGE_GRAPH_NODES.filter(
        (n) => norm(n.labelFa).includes(trimmedQuery) || norm(n.labelEn).includes(trimmedQuery),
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

  const activeNode: GraphNodeDef | null = selectedId
    ? (KNOWLEDGE_GRAPH_NODES.find((n) => n.id === selectedId) ?? null)
    : null

  const activeNodeEdges = useMemo(() => {
    if (!selectedId) return []
    return KNOWLEDGE_GRAPH_EDGES.filter((e) => e.from === selectedId || e.to === selectedId)
  }, [selectedId])

  const selectOptions = useMemo(
    () => [
      { value: 'all', label: 'همه گره‌ها (نمای کامل)' },
      ...KNOWLEDGE_GRAPH_NODES.map((n) => ({ value: n.id, label: `${n.labelFa} (${n.labelEn})` })),
    ],
    [],
  )

  const handlePointerDown = (nodeId: string, e: ReactPointerEvent<SVGGElement>) => {
    e.stopPropagation()
    const pt = positions[nodeId]
    if (!pt) return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    dragState.current = {
      id: nodeId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pt.x,
      origY: pt.y,
      moved: false,
    }
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = dragState.current
    if (!d || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const scaleX = DEFAULT_WIDTH / zoom / Math.max(rect.width, 1)
    const scaleY = DEFAULT_HEIGHT / zoom / Math.max(rect.height, 1)
    const dx = (e.clientX - d.startX) * scaleX
    const dy = (e.clientY - d.startY) * scaleY
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) d.moved = true
    setPositions((prev) => ({
      ...prev,
      [d.id]: {
        x: Math.max(54, Math.min(DEFAULT_WIDTH - 54, Math.round(d.origX + dx))),
        y: Math.max(44, Math.min(DEFAULT_HEIGHT - 56, Math.round(d.origY + dy))),
      },
    }))
  }

  const handlePointerUp = (nodeId?: string) => {
    const d = dragState.current
    dragState.current = null
    if (d && !d.moved && nodeId) {
      setSelectedId((prev) => (prev === nodeId ? null : nodeId))
    }
  }

  const resetLayout = () => {
    setPositions(initialNodePositions())
    setZoom(1)
    setSelectedId(null)
    setQuery('')
  }

  const vbW = DEFAULT_WIDTH / zoom
  const vbH = DEFAULT_HEIGHT / zoom
  const vbX = (DEFAULT_WIDTH - vbW) / 2
  const vbY = (DEFAULT_HEIGHT - vbH) / 2

  return (
    <section
      className={`ds-panel kg-card ${expanded ? 'is-expanded' : ''}`}
      aria-label="گراف دانش زنجیره تأمین"
    >
      <header className="kg-card__head">
        <div className="kg-card__titles">
          <div className="kg-card__title-row">
            <Network size={18} className="kg-card__icon" aria-hidden="true" />
            <h2>گراف دانش زنجیره تأمین</h2>
            <span className="ds-meta-inline num">
              {formatNumber(KNOWLEDGE_GRAPH_NODES.length)} نوع گره · {formatNumber(KNOWLEDGE_GRAPH_EDGES.length)} رابطه
            </span>
          </div>
          <p className="kg-card__sub">
            نمای ساختار تعریف‌شده داده‌ها و ارتباط میان موجودیت‌های زنجیره تأمین (نه رکوردهای زنده پایگاه داده)
          </p>
        </div>

        <div className="kg-card__controls">
          <div className="ds-searchbox kg-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی گره..."
              aria-label="جستجوی گره در گراف دانش"
            />
            {query && (
              <button type="button" className="ds-searchbox__clear" onClick={() => setQuery('')} aria-label="پاک کردن جستجو">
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
            <button
              type="button"
              aria-pressed={viewMode === 'graph'}
              onClick={() => setViewMode('graph')}
            >
              <Network size={14} aria-hidden="true" />
              گراف
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
            >
              <List size={14} aria-hidden="true" />
              فهرست روابط
            </button>
          </div>

          {onClose && (
            <button type="button" className="ds-btn ds-btn--ghost" onClick={onClose}>
              بستن گراف
            </button>
          )}
        </div>
      </header>

      {viewMode === 'graph' ? (
        <div className="kg-stage-wrap">
          <div className="kg-canvas">
            <svg
              ref={svgRef}
              viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
              className="kg-svg"
              role="img"
              aria-label="نمودار ارتباطی ۱۲ نوع گره گراف دانش زنجیره تأمین"
              onPointerMove={handlePointerMove}
              onPointerUp={() => handlePointerUp()}
              onClick={() => {
                if (!dragState.current) setSelectedId(null)
              }}
            >
              <defs>
                <marker
                  id="kg-arrow"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="currentColor" />
                </marker>
              </defs>

              {KNOWLEDGE_GRAPH_EDGES.map((edge) => {
                const p1 = positions[edge.from]
                const p2 = positions[edge.to]
                if (!p1 || !p2) return null

                const isHighlighted =
                  focusNodeId !== null && (edge.from === focusNodeId || edge.to === focusNodeId)
                const isDimmed = focusNodeId !== null && !isHighlighted

                if (edge.from === edge.to) {
                  const cx = p1.x
                  const cy = p1.y - 16
                  return (
                    <path
                      key={edge.id}
                      d={`M ${cx - 10} ${cy} C ${cx - 26} ${cy - 38}, ${cx + 26} ${cy - 38}, ${cx + 10} ${cy}`}
                      fill="none"
                      className={`kg-edge ${isHighlighted ? 'is-active' : ''} ${isDimmed ? 'is-dim' : ''}`}
                      markerEnd="url(#kg-arrow)"
                    />
                  )
                }

                const dx = p2.x - p1.x
                const dy = p2.y - p1.y
                const dist = Math.hypot(dx, dy) || 1
                const ux = dx / dist
                const uy = dy / dist
                const rStart = 18
                const rEnd = 20
                const sx = p1.x + ux * rStart
                const sy = p1.y + uy * rStart
                const ex = p2.x - ux * rEnd
                const ey = p2.y - uy * rEnd

                const offset = edge.curveOffset ?? 0
                const nx = -uy
                const ny = ux
                const mx = (sx + ex) / 2 + nx * offset
                const my = (sy + ey) / 2 + ny * offset

                const d =
                  offset === 0
                    ? `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`
                    : `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`

                return (
                  <path
                    key={edge.id}
                    d={d}
                    fill="none"
                    className={`kg-edge ${isHighlighted ? 'is-active' : ''} ${isDimmed ? 'is-dim' : ''}`}
                    markerEnd="url(#kg-arrow)"
                  />
                )
              })}

              {KNOWLEDGE_GRAPH_NODES.map((node) => {
                const pt = positions[node.id]
                if (!pt) return null
                const isSelected = selectedId === node.id
                const isConnected = focusNodeId ? connectedMap.get(focusNodeId)?.has(node.id) : true
                const isSearchMatch = matchedIds ? matchedIds.has(node.id) : true
                const isDimmed = (focusNodeId !== null && !isConnected) || (matchedIds !== null && !isSearchMatch)

                return (
                  <g
                    key={node.id}
                    transform={`translate(${pt.x}, ${pt.y})`}
                    className={`kg-node ${isSelected ? 'is-selected' : ''} ${isDimmed ? 'is-dim' : ''}`}
                    onPointerDown={(e) => handlePointerDown(node.id, e)}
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
                    {isSelected && <circle r="21" fill="none" stroke={node.color} strokeWidth="2.5" opacity="0.35" />}
                    <circle r="13.5" fill={node.color} stroke="var(--color-card)" strokeWidth="2.5" />
                    <text y="26" textAnchor="middle" className="kg-node__fa">
                      {node.labelFa}
                    </text>
                    <text y="39" textAnchor="middle" className="kg-node__en latin">
                      {node.labelEn}
                    </text>
                  </g>
                )
              })}
            </svg>

            <div className="kg-toolbar" aria-label="ابزار کنترل نمای گراف">
              <button
                type="button"
                className="kg-tool-btn"
                title="بزرگ‌نمایی"
                aria-label="بزرگ‌نمایی گراف"
                onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.15).toFixed(2)))}
              >
                <Plus size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="kg-tool-btn"
                title="کوچک‌نمایی"
                aria-label="کوچک‌نمایی گراف"
                onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
              >
                <Minus size={15} aria-hidden="true" />
              </button>
              {!standalone && (
                <button
                  type="button"
                  className="kg-tool-btn"
                  title={expanded ? 'نمای عادی' : 'گسترش ارتفاع'}
                  aria-label={expanded ? 'بازگشت به ارتفاع عادی' : 'گسترش ارتفاع گراف'}
                  onClick={() => setExpanded((v) => !v)}
                >
                  {expanded ? <Minimize2 size={14} aria-hidden="true" /> : <Maximize2 size={14} aria-hidden="true" />}
                </button>
              )}
              <button type="button" className="kg-tool-btn kg-tool-btn--text" onClick={resetLayout}>
                <RotateCcw size={14} aria-hidden="true" />
                بازنشانی چیدمان
              </button>
            </div>
          </div>

          <aside className="kg-inspector" aria-label="جزئیات گره انتخاب‌شده">
            {activeNode ? (
              <div className="kg-inspector__content">
                <div className="kg-inspector__head">
                  <span className="kg-dot" style={{ background: activeNode.color }} aria-hidden="true" />
                  <div>
                    <h3>{activeNode.labelFa}</h3>
                    <span className="latin kg-inspector__en">{activeNode.labelEn}</span>
                  </div>
                </div>
                <p className="kg-inspector__desc">{activeNode.description}</p>
                <p className="kg-inspector__meta">حجم متناظر در داده: {activeNode.recordsHint}</p>

                <div className="kg-inspector__rels">
                  <h4>روابط مرتبط ({formatNumber(activeNodeEdges.length)})</h4>
                  <ul>
                    {activeNodeEdges.map((e) => {
                      const otherId = e.from === activeNode.id ? e.to : e.from
                      const other = KNOWLEDGE_GRAPH_NODES.find((n) => n.id === otherId)
                      const dir = e.from === activeNode.id ? 'خروجی به' : 'ورودی از'
                      return (
                        <li key={e.id}>
                          <button type="button" onClick={() => setSelectedId(otherId)}>
                            <span className="kg-rel-dir">{dir}</span>
                            <strong>{other?.labelFa ?? otherId}</strong>
                            <span className="kg-rel-label">{e.labelFa}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="kg-inspector__empty">
                <h3>انتخاب گره برای بررسی روابط</h3>
                <p>
                  روی هر یک از ۱۲ گره موجود در گراف کلیک کنید تا تعریف موجودیت، حجم رکوردها و روابط ورودی و خروجی آن را ببینید.
                  گره‌ها را می‌توانید برای تنظیم چیدمان بکشید.
                </p>
                <div className="kg-quick-nodes">
                  {KNOWLEDGE_GRAPH_NODES.slice(0, 6).map((n) => (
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
              {KNOWLEDGE_GRAPH_EDGES.map((e) => {
                const fromNode = KNOWLEDGE_GRAPH_NODES.find((n) => n.id === e.from)
                const toNode = KNOWLEDGE_GRAPH_NODES.find((n) => n.id === e.to)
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
      )}
    </section>
  )
}

export function KnowledgeGraphPage() {
  const route = routeById('data-graph')
  return (
    <div className="ds-page">
      <PageHeader title={route.label} description={route.description} />
      <KnowledgeGraphCard standalone />
    </div>
  )
}
