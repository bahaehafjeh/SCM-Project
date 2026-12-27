import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  List,
  Network,
  Orbit,
  Search,
  X,
} from '../../components/ui/icons'
import { KNOWLEDGE_GRAPH_EDGES, KNOWLEDGE_GRAPH_NODES } from '../../data/dataStatus'
import type { GraphEdgeDef, GraphNodeDef, GraphZoneId } from '../../data/dataStatus'
import { routeById } from '../../config/routes'
import { PageHeader } from '../../components/PageHeader'
import { AnchoredPopoverPortal } from '../../components/ui/FloatingPortal'
import { TablePager } from '../../components/ui/TablePager'
import type { PageSize } from '../../components/ui/TablePager'
import { formatNumber } from '../../lib/format'
import { SunburstKnowledgeGraph } from './SunburstKnowledgeGraph'
import '../routes/RoutesPage.css'
import './DataStatusPage.css'

interface ZoneConfig {
  id: GraphZoneId
  title: string
  dotColor: string
}

const ZONES: ZoneConfig[] = [
  {
    id: 'base',
    title: 'داده‌های پایه',
    dotColor: '#6d56c1',
  },
  {
    id: 'analytics',
    title: 'تجارت و تحلیل',
    dotColor: '#416dff',
  },
  {
    id: 'transport',
    title: 'حمل‌ونقل',
    dotColor: '#0d9488',
  },
]

const ZONE_MAP = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<GraphZoneId, ZoneConfig>

const norm = (s: string) =>
  s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').replace(/\s+/g, ' ').toLowerCase()

type KgViewMode = 'sunburst' | 'list'

const VIEW_MODES: KgViewMode[] = ['sunburst', 'list']

function ViewModeSwitch({
  viewMode,
  onChange,
}: {
  viewMode: KgViewMode
  onChange: (mode: KgViewMode) => void
}) {
  const btnRefs = useRef<Record<KgViewMode, HTMLButtonElement | null>>({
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
  const [selectedId, setSelectedId] = useState<string | null>('TradeRoute')
  const [query, setQuery] = useState('')
  const [viewMode, setViewMode] = useState<KgViewMode>('sunburst')
  const [listZoneFilter, setListZoneFilter] = useState<'all' | GraphZoneId>('all')
  const [listPage, setListPage] = useState(0)
  const [listPageSize, setListPageSize] = useState<PageSize>(10)
  const [inspectorOpen, setInspectorOpen] = useState(false)

  const [compactLayout, setCompactLayout] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 1023px)').matches : false,
  )

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)')
    const onChange = () => setCompactLayout(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const nodeMap = useMemo(
    () => Object.fromEntries(KNOWLEDGE_GRAPH_NODES.map((n) => [n.id, n])) as Record<string, GraphNodeDef>,
    [],
  )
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

  const selectNode = useCallback((nodeId: string | null) => {
    setSelectedId(nodeId)
    if (nodeId) setInspectorOpen(true)
  }, [])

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
                          onClick={() => selectNode(e.to)}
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
                          onClick={() => selectNode(e.from)}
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
              <button key={n.id} type="button" className="kg-quick-btn" onClick={() => selectNode(n.id)}>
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
    <div className="kg-float-side">{inspectorCard}</div>
  ) : null

  const sideReopenNode = !compactLayout && !inspectorOpen ? (
    <div className="kg-float-side-toggle">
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

  const viewSwitchNode = <ViewModeSwitch viewMode={viewMode} onChange={setViewMode} />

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
              onChange={(v) => selectNode(v)}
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

      {viewMode === 'sunburst' ? (
        <SunburstKnowledgeGraph
          selectedId={selectedId}
          onSelectNode={(id) => selectNode(id)}
          matchedIds={matchedIds}
          matchedEdgeIds={matchedEdgeIds}
          viewSwitch={viewSwitchNode}
          sideInspector={compactLayout ? inspectorCard : sideInspectorNode}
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
                            selectNode(e.from)
                            setViewMode('sunburst')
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
                            selectNode(e.to)
                            setViewMode('sunburst')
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
