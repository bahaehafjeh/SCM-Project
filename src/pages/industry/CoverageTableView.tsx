import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  Download,
  ExternalLink,
  MousePointerClick,
  Search,
  X,
} from '../../components/ui/icons'
import {
  COVERAGE_STATUSES,
  COVERAGE_STATUS_MAP,
  COVERAGE_TABLES,
} from '../../lib/industry/coverage'
import type {
  CoverageMonthCell,
  CoverageStatus,
  CoverageTableId,
  CoverageYearCell,
} from '../../lib/industry/coverage'
import { fa } from '../../lib/industry/format'
import { MONTH_NAMES, faDigits } from '../../lib/industry/months'
import { TablePager } from './TablePager'
import type { PageSize } from './TablePager'

const MATRIX_MONTH_NUMS = Array.from({ length: 12 }, (_, i) => ({
  num: i + 1,
  label: faDigits(String(i + 1).padStart(2, '0')),
  fullName: MONTH_NAMES[i],
}))
const normFa = (s: string) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase()

export interface TableViewSymbolRow {
  symbol: string
  shortName: string
  companyName: string
  isRealSymbol: boolean
  byTable: Record<CoverageTableId, CoverageYearCell[]>
  extractedCount: number
  totalMonths: number
  coveragePct: number
  issueCount: number
  statusCounts: Record<CoverageStatus, number>
}

type StatusFilter = 'all' | CoverageStatus
type TableFilter = 'all' | CoverageTableId

type DetailSelection =
  | {
      kind: 'table'
      symbol: string
      shortName: string
      tableId: CoverageTableId
      status: CoverageStatus
      reqId: number
    }
  | {
      kind: 'symbol'
      symbol: string
      shortName: string
      status: CoverageStatus
      tableIds: CoverageTableId[]
      reqId: number
    }
  | {
      kind: 'group'
      symbol: string
      shortName: string
      tableId: CoverageTableId
      status: CoverageStatus
      description: string
      reqId: number
    }

interface TableSummaryChild {
  tableId: CoverageTableId
  tableLabel: string
  counts: Record<CoverageStatus, number>
  totalMonths: number
}

interface SymbolGroupModel {
  symbol: string
  shortName: string
  companyName: string
  children: TableSummaryChild[]
  counts: Record<CoverageStatus, number>
  totalMonths: number
}

interface NonExtractedGroupItem {
  id: string
  symbol: string
  shortName: string
  tableId: CoverageTableId
  tableLabel: string
  status: CoverageStatus
  description: string
  months: CoverageMonthCell[]
  monthKeySet: Set<string>
}

interface StatusBreakdownSegment {
  status: CoverageStatus
  label: string
  color: string
  count: number
  pct: number
}

interface NonExtractedSymbolGroup {
  symbol: string
  shortName: string
  items: NonExtractedGroupItem[]
  totalMonths: number
  distinctTablesCount: number
  distinctStatusesCount: number
  singleTableLabel: string | null
  singleStatus: CoverageStatus | null
  statusBreakdown: StatusBreakdownSegment[]
}

interface MatrixCardData {
  key: string
  monthLabel: string
  monthCode: string
  statusLabel: string
  statusColor: string
  description: string | null
  codalUrl: string | null
}

interface MatrixCardPos {
  top: number
  left: number
  width: number
  placeBelow: boolean
}

interface Props {
  rows: TableViewSymbolRow[]
  visibleYears: readonly number[]
  statusFilter: StatusFilter
  rangeLabel: string
  onClearFilters: () => void
}

const TABLE_LABEL_MAP = Object.fromEntries(COVERAGE_TABLES.map((t) => [t.id, t.label])) as Record<CoverageTableId, string>
const EMPTY_COUNTS = (): Record<CoverageStatus, number> => ({
  extracted: 0,
  needs_review: 0,
  no_table: 0,
  failed: 0,
  no_report: 0,
  unprocessed: 0,
})

function statusColorTone(status: CoverageStatus): string {
  switch (status) {
    case 'extracted':
      return 'var(--raw-emerald-700)'
    case 'needs_review':
      return 'var(--raw-amber-500)'
    case 'no_table':
      return 'var(--raw-orange-500)'
    case 'failed':
      return 'var(--raw-red-600)'
    case 'unprocessed':
      return 'var(--raw-slate-700)'
    case 'no_report':
    default:
      return 'var(--color-muted-foreground)'
  }
}

function downloadSummaryCsv(groups: SymbolGroupModel[]) {
  const esc = (v: string | number) => {
    const s = String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const headers = ['نماد', 'جدول', ...COVERAGE_STATUSES.map((s) => s.label)]
  const lines = [headers.map(esc).join(',')]
  for (const g of groups) {
    for (const c of g.children) {
      lines.push([g.shortName, c.tableLabel, ...COVERAGE_STATUSES.map((s) => c.counts[s.id])].map(esc).join(','))
    }
  }
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'codal-coverage-status.csv'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function downloadDetailRecordsCsv(records: CoverageMonthCell[], filenameSlug: string) {
  const esc = (v: string | number) => {
    const s = String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const headers = ['نماد', 'جدول', 'تاریخ', 'ماه', 'وضعیت', 'نسخه گزارش', 'توضیحات']
  const lines = [
    headers.map(esc).join(','),
    ...records.map((r) =>
      [
        r.shortName,
        TABLE_LABEL_MAP[r.tableId],
        r.month,
        r.monthLabel,
        COVERAGE_STATUS_MAP[r.status].label,
        r.versionLabel,
        r.checkDetail ?? r.note ?? '—',
      ]
        .map(esc)
        .join(','),
    ),
  ]
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${filenameSlug}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function CoverageTableView({
  rows,
  visibleYears,
  statusFilter,
  rangeLabel,
  onClearFilters,
}: Props) {
  // Row expansion & pagination state
  const [expandedSymbols, setExpandedSymbols] = useState<Set<string>>(() => new Set())
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<PageSize>(10)

  // Master-Detail panel state (closed by default)
  const [detail, setDetail] = useState<DetailSelection | null>(null)
  const [hoveredCard, setHoveredCard] = useState<MatrixCardData | null>(null)
  const [pinnedCard, setPinnedCard] = useState<MatrixCardData | null>(null)
  const [cardPos, setCardPos] = useState<MatrixCardPos | null>(null)
  const requestSeqRef = useRef(0)
  const dpanelBodyRef = useRef<HTMLDivElement>(null)
  const matrixCardRef = useRef<HTMLDivElement>(null)
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const openTimerRef = useRef<number | null>(null)
  const closeTimerRef = useRef<number | null>(null)
  const pendingKeyRef = useRef<string | null>(null)
  const pointerInCardRef = useRef(false)

  const activeCard = pinnedCard ?? hoveredCard

  const clearCardTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    pendingKeyRef.current = null
  }, [])

  const resetMatrixCards = useCallback(() => {
    clearCardTimers()
    pointerInCardRef.current = false
    setHoveredCard(null)
    setPinnedCard(null)
    setCardPos(null)
  }, [clearCardTimers])

  const updateCardPosition = useCallback(() => {
    if (!activeCard) {
      setCardPos(null)
      return
    }
    const cellEl = cellRefs.current.get(activeCard.key)
    const bodyEl = dpanelBodyRef.current
    if (!cellEl || !bodyEl) return

    const cellRect = cellEl.getBoundingClientRect()
    const bodyRect = bodyEl.getBoundingClientRect()
    const cardWidth = Math.min(272, Math.max(236, Math.min(window.innerWidth - 24, bodyRect.width - 12)))
    const cardHeight = matrixCardRef.current?.offsetHeight || 164

    const minLeft = 12
    const maxLeft = Math.max(minLeft, window.innerWidth - cardWidth - 12)
    const idealLeft = cellRect.left + cellRect.width / 2 - cardWidth / 2
    const left = Math.min(Math.max(minLeft, idealLeft), maxLeft)

    const safeTopBound = window.innerWidth >= 1024 ? 76 : 12
    const safeBottomBound = window.innerHeight - 12
    const fitsAbove = cellRect.top - 8 - cardHeight >= safeTopBound
    const fitsBelow = cellRect.bottom + 8 + cardHeight <= safeBottomBound

    const placeBelow = !fitsAbove && (fitsBelow || safeBottomBound - cellRect.bottom > cellRect.top - safeTopBound)
    const top = placeBelow
      ? Math.min(safeBottomBound - cardHeight, cellRect.bottom + 8)
      : Math.max(safeTopBound + cardHeight, cellRect.top - 8)

    setCardPos({ top, left, width: cardWidth, placeBelow })
  }, [activeCard])

  useLayoutEffect(() => {
    updateCardPosition()
  }, [updateCardPosition])

  useEffect(() => {
    if (!activeCard) return
    const bodyEl = dpanelBodyRef.current
    const onScrollOrResize = () => updateCardPosition()
    bodyEl?.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true })
    window.addEventListener('resize', onScrollOrResize)
    return () => {
      bodyEl?.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('scroll', onScrollOrResize, { capture: true })
      window.removeEventListener('resize', onScrollOrResize)
    }
  }, [activeCard, updateCardPosition])

  useEffect(() => {
    if (!activeCard) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      const restoreKey = pinnedCard?.key
      resetMatrixCards()
      if (restoreKey) {
        queueMicrotask(() => cellRefs.current.get(restoreKey)?.focus({ preventScroll: true }))
      }
    }
    const onPointerDown = (e: PointerEvent) => {
      if (!pinnedCard) return
      const target = e.target as Element | null
      if (matrixCardRef.current?.contains(target) || target?.closest('.ind-cov-mxcell')) return
      resetMatrixCards()
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [activeCard, pinnedCard, resetMatrixCards])

  useEffect(() => () => clearCardTimers(), [clearCardTimers])

  useEffect(() => {
    resetMatrixCards()
  }, [detail?.reqId, resetMatrixCards])

  // Non-extracted records section («موارد استخراج‌نشده», collapsed by default)
  const [nonExtOpen, setNonExtOpen] = useState(false)
  const [nonExtExpandedSyms, setNonExtExpandedSyms] = useState<Set<string>>(() => new Set())
  const [nonExtTableFilter, setNonExtTableFilter] = useState<TableFilter>('all')
  const [nonExtTableMenuOpen, setNonExtTableMenuOpen] = useState(false)
  const nonExtTableMenuRef = useRef<HTMLDivElement>(null)
  const nonExtTableBtnRef = useRef<HTMLButtonElement>(null)
  const [nonExtQuery, setNonExtQuery] = useState('')
  const [nonExtPage, setNonExtPage] = useState(1)
  const [nonExtPageSize, setNonExtPageSize] = useState<PageSize>(10)
  const [nonExtStatusTip, setNonExtStatusTip] = useState<{ group: NonExtractedSymbolGroup; anchor: HTMLElement } | null>(null)

  const activeNonExtTableLabel = useMemo(
    () =>
      nonExtTableFilter === 'all'
        ? 'همه جدول‌ها'
        : (COVERAGE_TABLES.find((t) => t.id === nonExtTableFilter)?.label ?? 'همه جدول‌ها'),
    [nonExtTableFilter],
  )

  useEffect(() => {
    if (!nonExtTableMenuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!nonExtTableMenuRef.current?.contains(e.target as Node)) {
        setNonExtTableMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setNonExtTableMenuOpen(false)
        nonExtTableBtnRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [nonExtTableMenuOpen])

  // Build symbol parent-child table groups; parent totals always equal exact sum of displayed child tables
  const symbolGroups = useMemo<SymbolGroupModel[]>(() => {
    const out: SymbolGroupModel[] = []
    for (const r of rows) {
      const children: TableSummaryChild[] = []
      for (const t of COVERAGE_TABLES) {
        const ycs = r.byTable[t.id]
        const counts = EMPTY_COUNTS()
        let totalMonths = 0
        for (const yc of ycs) {
          totalMonths += yc.totalMonths
          for (const st of COVERAGE_STATUSES) {
            counts[st.id] += yc.statusCounts[st.id]
          }
        }
        if (statusFilter !== 'all' && counts[statusFilter] <= 0) continue
        children.push({
          tableId: t.id,
          tableLabel: t.label,
          counts,
          totalMonths,
        })
      }
      if (children.length === 0) continue
      const parentCounts = EMPTY_COUNTS()
      let parentTotalMonths = 0
      for (const c of children) {
        parentTotalMonths += c.totalMonths
        for (const st of COVERAGE_STATUSES) {
          parentCounts[st.id] += c.counts[st.id]
        }
      }
      out.push({
        symbol: r.symbol,
        shortName: r.shortName,
        companyName: r.companyName,
        children,
        counts: parentCounts,
        totalMonths: parentTotalMonths,
      })
    }
    return out
  }, [rows, statusFilter])

  // Lookup map by symbol for on-demand detail resolution
  const rowBySymbol = useMemo(() => new Map(rows.map((r) => [r.symbol, r])), [rows])

  // Paginate by symbol (never splitting 4 tables of a symbol across pages)
  const totalPages = Math.max(1, Math.ceil(symbolGroups.length / pageSize))
  const curPage = Math.min(page, totalPages)
  const pagedGroups = useMemo(
    () => symbolGroups.slice((curPage - 1) * pageSize, curPage * pageSize),
    [symbolGroups, curPage, pageSize],
  )

  const toggleSymbolExpand = (sym: string) => {
    setExpandedSymbols((cur) => {
      const next = new Set(cur)
      if (next.has(sym)) next.delete(sym)
      else next.add(sym)
      return next
    })
  }

  // Keep detail selection valid if filters/range remove the selected symbol or reduce its matching count to zero
  useEffect(() => {
    setPage(1)
    setNonExtPage(1)
  }, [rows, statusFilter, visibleYears])

  useEffect(() => {
    if (!detail) return
    if (!rowBySymbol.has(detail.symbol)) {
      setDetail(null)
      resetMatrixCards()
    }
  }, [detail, rowBySymbol, resetMatrixCards])

  // Escape key closes active matrix card first, then Detail Side Panel
  useEffect(() => {
    if (!detail) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (activeCard) return
      setDetail(null)
      resetMatrixCards()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [detail, activeCard, resetMatrixCards])

  const openTableCellDetail = (symbol: string, shortName: string, tableId: CoverageTableId, status: CoverageStatus) => {
    const reqId = ++requestSeqRef.current
    if (
      detail &&
      detail.kind === 'table' &&
      detail.symbol === symbol &&
      detail.tableId === tableId &&
      detail.status === status
    ) {
      return
    }
    resetMatrixCards()
    setDetail({ kind: 'table', symbol, shortName, tableId, status, reqId })
  }

  const openSymbolCellDetail = (
    symbol: string,
    shortName: string,
    status: CoverageStatus,
    tableIds: CoverageTableId[],
  ) => {
    const reqId = ++requestSeqRef.current
    if (detail && detail.kind === 'symbol' && detail.symbol === symbol && detail.status === status) {
      return
    }
    resetMatrixCards()
    setDetail({ kind: 'symbol', symbol, shortName, status, tableIds, reqId })
  }

  const openNonExtGroupDetail = (item: NonExtractedGroupItem) => {
    const reqId = ++requestSeqRef.current
    resetMatrixCards()
    setDetail({
      kind: 'group',
      symbol: item.symbol,
      shortName: item.shortName,
      tableId: item.tableId,
      status: item.status,
      description: item.description,
      reqId,
    })
  }

  // On-demand detail payload computation scoped strictly to the clicked cell
  const detailData = useMemo(() => {
    if (!detail) return null
    const symRow = rowBySymbol.get(detail.symbol)
    if (!symRow) return null

    const tableIds: CoverageTableId[] =
      detail.kind === 'symbol' ? detail.tableIds : [detail.tableId]

    const sections: {
      tableId: CoverageTableId
      tableLabel: string
      yearMap: Map<number, Map<number, CoverageMonthCell>>
      matchingCount: number
      evaluatedCount: number
      matchingRecords: CoverageMonthCell[]
    }[] = []

    const allMatchingRecords: CoverageMonthCell[] = []
    let totalEvaluated = 0

    for (const tableId of tableIds) {
      const ycs = symRow.byTable[tableId] ?? []
      const yearMap = new Map<number, Map<number, CoverageMonthCell>>()
      const matchingRecords: CoverageMonthCell[] = []
      let evaluatedCount = 0

      for (const yc of ycs) {
        const mMap = new Map<number, CoverageMonthCell>()
        for (const m of yc.months) {
          evaluatedCount += 1
          mMap.set(m.monthNum, m)
          const desc = m.checkDetail ?? m.note ?? '—'
          const isMatch =
            detail.kind === 'group'
              ? m.status === detail.status && desc === detail.description
              : m.status === detail.status
          if (isMatch) {
            matchingRecords.push(m)
            allMatchingRecords.push(m)
          }
        }
        yearMap.set(yc.year, mMap)
      }

      totalEvaluated += evaluatedCount
      sections.push({
        tableId,
        tableLabel: TABLE_LABEL_MAP[tableId],
        yearMap,
        matchingCount: matchingRecords.length,
        evaluatedCount,
        matchingRecords,
      })
    }

    const descSet = new Set<string>()
    for (const m of allMatchingRecords) {
      descSet.add(m.checkDetail ?? m.note ?? '—')
    }
    const distinctDescriptions = [...descSet].filter((d) => d !== '—')

    const matchingCount = allMatchingRecords.length
    const pct = totalEvaluated > 0 ? (matchingCount / totalEvaluated) * 100 : 0

    return {
      detail,
      statusDef: COVERAGE_STATUS_MAP[detail.status],
      sections,
      matchingCount,
      totalEvaluated,
      pct,
      matchingRecords: allMatchingRecords,
      distinctDescriptions,
    }
  }, [detail, rowBySymbol])

  // Clear detail panel cleanly if active range/filter caused matching count to become 0
  useEffect(() => {
    if (detailData && detailData.matchingCount === 0) {
      setDetail(null)
    }
  }, [detailData])

  // Section 2: Aggregated «موارد استخراج‌نشده» grouped by Symbol + Table + Status + Original Description
  const allAggregatedNonExt = useMemo<NonExtractedGroupItem[]>(() => {
    const map = new Map<string, NonExtractedGroupItem>()
    for (const r of rows) {
      for (const t of COVERAGE_TABLES) {
        const ycs = r.byTable[t.id]
        for (const yc of ycs) {
          for (const m of yc.months) {
            if (m.status === 'extracted') continue
            if (statusFilter !== 'all' && m.status !== statusFilter) continue
            const desc = m.checkDetail ?? m.note ?? '—'
            const key = `${r.symbol}|${t.id}|${m.status}|${desc}`
            let entry = map.get(key)
            if (!entry) {
              entry = {
                id: key,
                symbol: r.symbol,
                shortName: r.shortName,
                tableId: t.id,
                tableLabel: t.label,
                status: m.status,
                description: desc,
                months: [],
                monthKeySet: new Set<string>(),
              }
              map.set(key, entry)
            }
            entry.months.push(m)
            entry.monthKeySet.add(m.month)
          }
        }
      }
    }
    return [...map.values()]
  }, [rows, statusFilter])

  const totalNonExtOriginalCount = useMemo(
    () => allAggregatedNonExt.reduce((acc, item) => acc + item.months.length, 0),
    [allAggregatedNonExt],
  )

  const filteredNonExtGroups = useMemo<NonExtractedSymbolGroup[]>(() => {
    const q = normFa(nonExtQuery.trim())
    const bySym = new Map<string, NonExtractedGroupItem[]>()

    for (const item of allAggregatedNonExt) {
      if (nonExtTableFilter !== 'all' && item.tableId !== nonExtTableFilter) continue
      if (q) {
        const hay = normFa(`${item.symbol} ${item.tableLabel} ${COVERAGE_STATUS_MAP[item.status].label} ${item.description}`)
        if (!hay.includes(q)) continue
      }
      const list = bySym.get(item.symbol) ?? []
      list.push(item)
      bySym.set(item.symbol, list)
    }

    const statusOrder = new Map<CoverageStatus, number>(COVERAGE_STATUSES.map((s, idx) => [s.id, idx]))
    const result: NonExtractedSymbolGroup[] = []
    for (const [symbol, items] of bySym.entries()) {
      const tableOrder = new Map<CoverageTableId, number>(COVERAGE_TABLES.map((t, idx) => [t.id, idx]))
      items.sort((a, b) => (tableOrder.get(a.tableId) ?? 0) - (tableOrder.get(b.tableId) ?? 0))
      const tablesSeen = new Set(items.map((i) => i.tableId))
      const statusCounts = new Map<CoverageStatus, number>()
      let totalMonths = 0
      for (const it of items) {
        totalMonths += it.months.length
        statusCounts.set(it.status, (statusCounts.get(it.status) ?? 0) + it.months.length)
      }
      const statusBreakdown: StatusBreakdownSegment[] = [...statusCounts.entries()]
        .sort((a, b) => b[1] - a[1] || (statusOrder.get(a[0]) ?? 0) - (statusOrder.get(b[0]) ?? 0))
        .map(([status, count]) => {
          const def = COVERAGE_STATUS_MAP[status]
          return {
            status,
            label: def.label,
            color: def.color,
            count,
            pct: totalMonths > 0 ? Math.round((count / totalMonths) * 100) : 0,
          }
        })
      result.push({
        symbol,
        shortName: items[0].shortName,
        items,
        totalMonths,
        distinctTablesCount: tablesSeen.size,
        distinctStatusesCount: statusCounts.size,
        singleTableLabel: tablesSeen.size === 1 ? items[0].tableLabel : null,
        singleStatus: statusCounts.size === 1 ? items[0].status : null,
        statusBreakdown,
      })
    }
    return result
  }, [allAggregatedNonExt, nonExtTableFilter, nonExtQuery])

  const filteredNonExtGroupCount = useMemo(
    () => filteredNonExtGroups.reduce((acc, g) => acc + g.items.length, 0),
    [filteredNonExtGroups],
  )
  const filteredNonExtOriginalCount = useMemo(
    () => filteredNonExtGroups.reduce((acc, g) => acc + g.totalMonths, 0),
    [filteredNonExtGroups],
  )

  const nonExtTotalPages = Math.max(1, Math.ceil(filteredNonExtGroups.length / nonExtPageSize))
  const curNonExtPage = Math.min(nonExtPage, nonExtTotalPages)
  const pagedNonExtGroups = useMemo(
    () => filteredNonExtGroups.slice((curNonExtPage - 1) * nonExtPageSize, curNonExtPage * nonExtPageSize),
    [filteredNonExtGroups, curNonExtPage, nonExtPageSize],
  )

  const toggleNonExtSym = (sym: string) => {
    setNonExtExpandedSyms((cur) => {
      const next = new Set(cur)
      if (next.has(sym)) next.delete(sym)
      else next.add(sym)
      return next
    })
  }

  return (
    <div className={`ind-cov-mdlayout ${detailData ? 'has-detail' : ''}`}>
      {/* Primary Master Column */}
      <div className="ind-cov-mdlayout__main">
        <section className="ov-panel ind-card ind-cov-tcard" aria-labelledby="cov-table-title">
          <header className="ov-panel__head ind-cov-tcard__head">
            <div className="ov-panel__titles">
              <h2 id="cov-table-title" className="ov-panel__title">
                وضعیت هر جدول
              </h2>
              <p className="ov-panel__subtitle">
                تعداد ماه‌ها در هر وضعیت در بازه <span className="n">{rangeLabel}</span>؛ شامل ماه‌های بدون گزارش
              </p>
            </div>

            <div className="ov-panel__actions ind-tactions ind-cov-tcard__actions">
              <span className="ind-cov-clickhint">
                <MousePointerClick size={14} aria-hidden="true" />
                برای مشاهده جزئیات ماهانه، روی اعداد جدول کلیک کنید.
              </span>
              <button
                type="button"
                className="ind-btn ind-btn--sm ind-btn--soft"
                onClick={() => downloadSummaryCsv(symbolGroups)}
              >
                <Download size={14} aria-hidden="true" />
                دریافت CSV
              </button>
            </div>
          </header>

          <div id="cov-main-table-body">
            {pagedGroups.length > 0 ? (
                <div className="ind-table ind-cov-mtablewrap">
                  <table className="ind-cov-mtable">
                    <thead>
                      <tr>
                        <th scope="col" className="ind-cov-col-sym">
                          نماد
                        </th>
                        {COVERAGE_STATUSES.map((s) => (
                          <th key={s.id} scope="col" className="ind-num">
                            {s.label}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    {pagedGroups.map((group) => {
                      const isExpanded = expandedSymbols.has(group.symbol)
                      const childTableIds = group.children.map((c) => c.tableId)
                      return (
                        <tbody key={group.symbol} className={isExpanded ? 'is-expanded' : undefined}>
                          {/* Parent Summary Symbol Row */}
                          <tr
                            className={`ind-cov-tparent ${isExpanded ? 'is-expanded' : ''}`}
                            onClick={(e) => {
                              if ((e.target as HTMLElement).closest('button, a, input')) return
                              toggleSymbolExpand(group.symbol)
                            }}
                          >
                            <td className="ind-cov-col-sym">
                              <button
                                type="button"
                                className="ind-cov-symtoggle"
                                aria-expanded={isExpanded}
                                aria-label={`${isExpanded ? 'بستن' : 'باز کردن'} جدول‌های ${group.shortName}`}
                                onClick={() => toggleSymbolExpand(group.symbol)}
                              >
                                <ChevronLeft
                                  size={14}
                                  className={`ind-cov-symtoggle__chev ${isExpanded ? 'is-open' : ''}`}
                                  aria-hidden="true"
                                />
                                <span className="ind-cov-symtoggle__name">{group.shortName}</span>
                              </button>
                            </td>

                            {COVERAGE_STATUSES.map((st) => {
                              const count = group.counts[st.id]
                              const isSelected =
                                detail?.kind === 'symbol' &&
                                detail.symbol === group.symbol &&
                                detail.status === st.id
                              return (
                                <td key={st.id} className="ind-num">
                                  {count > 0 ? (
                                    <button
                                      type="button"
                                      className={`ind-cov-statcell is-parent ${isSelected ? 'is-selected' : ''}`}
                                      title="برای مشاهده جزئیات کلیک کنید."
                                      aria-pressed={isSelected}
                                      aria-label={`${group.shortName}، مجموع جدول‌ها، ${st.label}: ${fa(count)} رکورد. برای مشاهده جزئیات کلیک کنید.`}
                                      onClick={() =>
                                        openSymbolCellDetail(group.symbol, group.shortName, st.id, childTableIds)
                                      }
                                    >
                                      <span className="n">{fa(count)}</span>
                                      <ChevronLeft size={12} className="ind-cov-statcell__icon" aria-hidden="true" />
                                    </button>
                                  ) : (
                                    <span className="ind-cov-statcell is-zero n">۰</span>
                                  )}
                                </td>
                              )
                            })}
                          </tr>

                          {/* Child Data Table Rows (indented under نماد when expanded) */}
                          {isExpanded &&
                            group.children.map((child, idx) => {
                              const isLast = idx === group.children.length - 1
                              return (
                                <tr
                                  key={`${group.symbol}|${child.tableId}`}
                                  className={`ind-cov-tchild ${isLast ? 'is-last' : ''}`}
                                >
                                  <td className="ind-cov-col-sym ind-cov-tchild__tbl">
                                    <span>{child.tableLabel}</span>
                                  </td>
                                  {COVERAGE_STATUSES.map((st) => {
                                    const count = child.counts[st.id]
                                    const isSelected =
                                      detail?.kind === 'table' &&
                                      detail.symbol === group.symbol &&
                                      detail.tableId === child.tableId &&
                                      detail.status === st.id
                                    return (
                                      <td key={st.id} className="ind-num">
                                        {count > 0 ? (
                                          <button
                                            type="button"
                                            className={`ind-cov-statcell ${isSelected ? 'is-selected' : ''}`}
                                            title="برای مشاهده جزئیات کلیک کنید."
                                            aria-pressed={isSelected}
                                            aria-label={`${group.shortName}، ${child.tableLabel}، ${st.label}: ${fa(count)} ماه. برای مشاهده جزئیات کلیک کنید.`}
                                            onClick={() =>
                                              openTableCellDetail(group.symbol, group.shortName, child.tableId, st.id)
                                            }
                                          >
                                            <span className="n">{fa(count)}</span>
                                            <ChevronLeft size={12} className="ind-cov-statcell__icon" aria-hidden="true" />
                                          </button>
                                        ) : (
                                          <span className="ind-cov-statcell is-zero n">۰</span>
                                        )}
                                      </td>
                                    )
                                  })}
                                </tr>
                              )
                            })}
                        </tbody>
                      )
                    })}
                  </table>
                </div>
              ) : (
                <div className="ind-empty ind-cov-empty ind-cov-empty--sm">
                  <p className="ind-cov-empty__sub">نماد یا جدولی با فیلترهای انتخاب‌شده یافت نشد.</p>
                  <button type="button" className="ind-btn ind-btn--sm" onClick={onClearFilters}>
                    پاک کردن فیلترها
                  </button>
                </div>
              )}

              <TablePager
                page={curPage}
                pages={totalPages}
                size={pageSize}
                unitLabel="نماد / صفحه"
                disabled={symbolGroups.length === 0}
                onPage={setPage}
                onSize={(s) => {
                  setPageSize(s)
                  setPage(1)
                }}
              />
              <p className="ind-tfoot">
                <span className="n">{fa(symbolGroups.length)}</span> نماد ·{' '}
                <span className="n">{fa(symbolGroups.reduce((a, g) => a + g.children.length, 0))}</span> جدول
              </p>
          </div>
        </section>

        {/* Section 2: Aggregated «موارد استخراج‌نشده» (collapsed by default) */}
        <section
          className={`ov-panel ind-card ind-cov-nonextcard ${!nonExtOpen ? 'is-collapsed' : ''}`}
          aria-labelledby="cov-nonext-title"
          onClick={
            !nonExtOpen
              ? (e) => {
                  if ((e.target as HTMLElement).closest('button, a, input')) return
                  setDetail(null)
                  resetMatrixCards()
                  setNonExtOpen(true)
                }
              : undefined
          }
        >
          <header
            className="ov-panel__head ind-cov-nonext__bar"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button, a, input')) return
              if (!nonExtOpen) {
                e.stopPropagation()
                setDetail(null)
                resetMatrixCards()
                setNonExtOpen(true)
              } else {
                setNonExtOpen(false)
              }
            }}
          >
            <div className="ov-panel__titles">
              <h2 id="cov-nonext-title" className="ov-panel__title">
                موارد استخراج‌نشده
              </h2>
              <p className="ov-panel__subtitle">
                <span className="n">{fa(totalNonExtOriginalCount)}</span> رکورد ماهانه در{' '}
                <span className="n">{fa(allAggregatedNonExt.length)}</span> علت مجزا
              </p>
            </div>

            <div className="ov-panel__actions ind-tactions">
              <button
                type="button"
                className="ind-dq-close ind-cov-sectoggle"
                aria-expanded={nonExtOpen}
                aria-controls="cov-nonext-body"
                aria-label={nonExtOpen ? 'بستن موارد استخراج‌نشده' : 'باز کردن موارد استخراج‌نشده'}
                title={nonExtOpen ? 'بستن فهرست' : 'باز کردن فهرست'}
                onClick={(e) => {
                  e.stopPropagation()
                  const nextOpen = !nonExtOpen
                  if (nextOpen) {
                    setDetail(null)
                    resetMatrixCards()
                  }
                  setNonExtOpen(nextOpen)
                }}
              >
                <ChevronDown
                  size={16}
                  className={`ind-cov-sectoggle__icon ${nonExtOpen ? 'is-open' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </header>

          {nonExtOpen && (
            <div id="cov-nonext-body" className="ind-cov-nonext__body">
              {/* Independent filters & symbol expand controls for non-extracted groups */}
              <div className="ind-cov-nonext__tools">
                <div className="ind-cov-tsearch">
                  <Search size={15} className="ind-cov-tsearch__icon" aria-hidden="true" />
                  <input
                    type="text"
                    className="ind-cov-tsearch__input"
                    placeholder="جست‌وجو در نماد، جدول یا توضیحات..."
                    aria-label="جست‌وجو در موارد استخراج‌نشده"
                    value={nonExtQuery}
                    onChange={(e) => {
                      setNonExtQuery(e.target.value)
                      setNonExtPage(1)
                    }}
                    autoComplete="off"
                  />
                  {nonExtQuery && (
                    <button
                      type="button"
                      className="ind-cov-tsearch__clear"
                      aria-label="پاک کردن جست‌وجو"
                      onClick={() => {
                        setNonExtQuery('')
                        setNonExtPage(1)
                      }}
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div ref={nonExtTableMenuRef} className="ind-pos ind-cov-nonext__tdrop">
                  <button
                    ref={nonExtTableBtnRef}
                    type="button"
                    className={`ind-field ${nonExtTableMenuOpen ? 'is-open' : ''}`}
                    aria-haspopup="listbox"
                    aria-expanded={nonExtTableMenuOpen}
                    onClick={() => setNonExtTableMenuOpen((o) => !o)}
                  >
                    <span className="ind-field__label">جدول</span>
                    <span className="ind-field__value">{activeNonExtTableLabel}</span>
                    <ChevronDown size={16} className="ind-field__icon" aria-hidden="true" />
                  </button>

                  {nonExtTableMenuOpen && (
                    <ul className="ind-menu ind-cov-nonext__tmenu" role="listbox" aria-label="فیلتر نوع جدول">
                      <li role="option" aria-selected={nonExtTableFilter === 'all'}>
                        <button
                          type="button"
                          className={nonExtTableFilter === 'all' ? 'is-on' : ''}
                          onClick={() => {
                            setNonExtTableFilter('all')
                            setNonExtPage(1)
                            setNonExtTableMenuOpen(false)
                            nonExtTableBtnRef.current?.focus()
                          }}
                        >
                          <span className="ind-menu__name">همه جدول‌ها</span>
                        </button>
                      </li>
                      {COVERAGE_TABLES.map((t) => {
                        const isOn = nonExtTableFilter === t.id
                        return (
                          <li key={t.id} role="option" aria-selected={isOn}>
                            <button
                              type="button"
                              className={isOn ? 'is-on' : ''}
                              onClick={() => {
                                setNonExtTableFilter(t.id)
                                setNonExtPage(1)
                                setNonExtTableMenuOpen(false)
                                nonExtTableBtnRef.current?.focus()
                              }}
                            >
                              <span className="ind-menu__name">{t.label}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              </div>

              {pagedNonExtGroups.length > 0 ? (
                <div className="ind-table ind-cov-mtablewrap">
                  <table className="ind-cov-nonexttable">
                    <thead>
                      <tr>
                        <th scope="col" className="ind-cov-col-sym">
                          نماد
                        </th>
                        <th scope="col" className="ind-cov-col-tbl">
                          جدول
                        </th>
                        <th scope="col" className="ind-num">
                          ماه
                        </th>
                        <th scope="col">وضعیت</th>
                        <th scope="col" aria-label="توضیحات" />
                      </tr>
                    </thead>

                    {pagedNonExtGroups.map((symGroup) => {
                      const isExpanded = nonExtExpandedSyms.has(symGroup.symbol)
                      return (
                        <tbody key={symGroup.symbol} className={isExpanded ? 'is-expanded' : undefined}>
                          <tr
                            className={`ind-cov-tparent ${isExpanded ? 'is-expanded' : ''}`}
                            onClick={(e) => {
                              if ((e.target as HTMLElement).closest('button, a, input')) return
                              toggleNonExtSym(symGroup.symbol)
                            }}
                          >
                            <td className="ind-cov-col-sym">
                              <button
                                type="button"
                                className="ind-cov-symtoggle"
                                aria-expanded={isExpanded}
                                onClick={() => toggleNonExtSym(symGroup.symbol)}
                              >
                                <ChevronLeft
                                  size={14}
                                  className={`ind-cov-symtoggle__chev ${isExpanded ? 'is-open' : ''}`}
                                  aria-hidden="true"
                                />
                                <span className="ind-cov-symtoggle__name">{symGroup.shortName}</span>
                              </button>
                            </td>
                            <td className="ind-cov-col-tbl">
                              <span className="ind-cov-tblcount">
                                {symGroup.singleTableLabel ? (
                                  symGroup.singleTableLabel
                                ) : (
                                  <>
                                    <span className="n">{fa(symGroup.distinctTablesCount)}</span> جدول
                                  </>
                                )}
                              </span>
                            </td>
                            <td className="ind-num">
                              <span className="ind-cov-nonext__sum">
                                <span className="n">{fa(symGroup.totalMonths)}</span> ماه
                              </span>
                            </td>
                            <td>
                              {symGroup.singleStatus ? (
                                <span className="ind-cov-nonext__tag">
                                  <span
                                    className="ind-cov-swatch ind-cov-swatch--sm"
                                    style={{ background: COVERAGE_STATUS_MAP[symGroup.singleStatus].color }}
                                    aria-hidden="true"
                                  />
                                  {COVERAGE_STATUS_MAP[symGroup.singleStatus].label}
                                </span>
                              ) : (
                                <div className="ind-cov-nonext__statuschart">
                                  <div
                                    className="ind-cov-nonext__segbar"
                                    tabIndex={0}
                                    role="img"
                                    aria-label={symGroup.statusBreakdown
                                      .map((s) => `${s.label}: ${fa(s.count)} ماه`)
                                      .join('، ')}
                                    onMouseEnter={(e) =>
                                      setNonExtStatusTip({ group: symGroup, anchor: e.currentTarget })
                                    }
                                    onMouseLeave={() =>
                                      setNonExtStatusTip((cur) => (cur?.group.symbol === symGroup.symbol ? null : cur))
                                    }
                                    onFocus={(e) => setNonExtStatusTip({ group: symGroup, anchor: e.currentTarget })}
                                    onBlur={() =>
                                      setNonExtStatusTip((cur) => (cur?.group.symbol === symGroup.symbol ? null : cur))
                                    }
                                  >
                                    {symGroup.statusBreakdown.map((seg) => (
                                      <span
                                        key={seg.status}
                                        className="ind-cov-nonext__seg"
                                        style={{
                                          flexGrow: seg.count,
                                          backgroundColor: seg.color,
                                        }}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="ind-cov-detailcol" />
                          </tr>

                          {isExpanded &&
                            (() => {
                              const tableCounts = new Map<CoverageTableId, number>()
                              for (const it of symGroup.items) {
                                tableCounts.set(it.tableId, (tableCounts.get(it.tableId) ?? 0) + 1)
                              }

                              return symGroup.items.map((item, idx) => {
                                const prev = idx > 0 ? symGroup.items[idx - 1] : null
                                const next = idx < symGroup.items.length - 1 ? symGroup.items[idx + 1] : null
                                const isTableStart = !prev || prev.tableId !== item.tableId
                                const isTableEnd = !next || next.tableId !== item.tableId
                                const tableItemCount = tableCounts.get(item.tableId) ?? 1

                                const st = COVERAGE_STATUS_MAP[item.status]
                                const isSelected =
                                  detail?.kind === 'group' &&
                                  detail.symbol === item.symbol &&
                                  detail.tableId === item.tableId &&
                                  detail.status === item.status &&
                                  detail.description === item.description
                                const isLast = idx === symGroup.items.length - 1
                                const isFinalTableOfGroup =
                                  isTableStart && !symGroup.items.slice(idx).some((x) => x.tableId !== item.tableId)

                                return (
                                  <tr
                                    key={item.id}
                                    className={`ind-cov-tchild ${isTableEnd ? 'is-table-end' : 'is-table-mid'} ${isLast ? 'is-last' : ''}`}
                                  >
                                    <td className="ind-cov-col-sym ind-cov-tchild__sym" aria-hidden="true" />
                                    {isTableStart && (
                                      <td
                                        rowSpan={tableItemCount}
                                        className={`ind-cov-col-tbl ind-cov-tchild__tbl ${isFinalTableOfGroup ? 'is-final-tbl' : ''}`}
                                      >
                                        <span className="ind-cov-tchild__tblname">{item.tableLabel}</span>
                                      </td>
                                    )}
                                    <td className="ind-num">
                                      <button
                                        type="button"
                                        className={`ind-cov-statcell ${isSelected ? 'is-selected' : ''}`}
                                        title="برای مشاهده جزئیات کلیک کنید."
                                        aria-pressed={isSelected}
                                        aria-label={`${item.shortName}، ${item.tableLabel}، ${st.label}: ${fa(item.months.length)} ماه`}
                                        onClick={() => openNonExtGroupDetail(item)}
                                      >
                                        <span>
                                          <span className="n">{fa(item.months.length)}</span> ماه
                                        </span>
                                        <ChevronLeft size={12} className="ind-cov-statcell__icon" aria-hidden="true" />
                                      </button>
                                    </td>
                                    <td>
                                      <span className="ind-cov-nonext__tag">
                                        <span
                                          className="ind-cov-swatch ind-cov-swatch--sm"
                                          style={{ background: st.color }}
                                          aria-hidden="true"
                                        />
                                        {st.label}
                                      </span>
                                    </td>
                                    <td className="ind-cov-detailcol">{item.description}</td>
                                  </tr>
                                )
                              })
                            })()}
                        </tbody>
                      )
                    })}
                  </table>
                </div>
              ) : (
                <div className="ind-empty ind-cov-empty ind-cov-empty--sm">
                  <p className="ind-cov-empty__sub">موردی با فیلترهای انتخاب‌شده یافت نشد.</p>
                </div>
              )}

              <TablePager
                page={curNonExtPage}
                pages={nonExtTotalPages}
                size={nonExtPageSize}
                unitLabel="نماد / صفحه"
                disabled={filteredNonExtGroups.length === 0}
                onPage={setNonExtPage}
                onSize={(s) => {
                  setNonExtPageSize(s)
                  setNonExtPage(1)
                }}
              />
              <p className="ind-tfoot">
                <span className="n">{fa(filteredNonExtGroupCount)}</span> علت مجزا (معادل{' '}
                <span className="n">{fa(filteredNonExtOriginalCount)}</span> رکورد ماهانه اصلی)
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Master-Detail Left Side Panel (non-modal split view on wide desktop, drawer on smaller screens) */}
      {detailData && (
        <>
          <div
            className="ind-cov-dpanel-scrim"
            aria-hidden="true"
            onClick={() => {
              setDetail(null)
              resetMatrixCards()
            }}
          />
          <aside className="ov-panel ind-card ind-cov-dpanel" aria-label="جزئیات وضعیت استخراج">
            {/* Fixed Panel Header */}
            <header className="ind-cov-dpanel__head">
              <div className="ind-cov-dpanel__titleblock">
                <h3 className="ind-cov-dpanel__title">جزئیات وضعیت استخراج</h3>
                <p className="ind-cov-dpanel__sub">
                  <span>{detailData.detail.shortName}</span>
                  <span aria-hidden="true">/</span>
                  <span>
                    {detailData.detail.kind === 'symbol'
                      ? `تفکیک ${fa(detailData.sections.length)} جدول`
                      : TABLE_LABEL_MAP[detailData.detail.tableId]}
                  </span>
                </p>
              </div>
              <button
                type="button"
                className="ind-dq-close"
                aria-label="بستن پنل جزئیات"
                onClick={() => {
                  setDetail(null)
                  resetMatrixCards()
                }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </header>

            {/* Scrollable Body */}
            <div ref={dpanelBodyRef} className="ind-cov-dpanel__body">
              {/* Status Summary */}
              <div className="ind-cov-dpanel__summary">
                <div className="ind-cov-dpanel__sumtop">
                  <span className="ind-cov-dpanel__stlabel">
                    <span
                      className="ind-cov-swatch ind-cov-swatch--sm"
                      style={{ background: detailData.statusDef.color }}
                      aria-hidden="true"
                    />
                    <strong>{detailData.statusDef.label}</strong>
                  </span>
                  <span className="ind-cov-dpanel__range n">{rangeLabel}</span>
                </div>

                <div className="ind-cov-dpanel__sumstats">
                  <span className="ind-cov-dpanel__statcount">
                    <span className="n">
                      <strong>{fa(detailData.matchingCount)}</strong> / {fa(detailData.totalEvaluated)}
                    </span>{' '}
                    <span>{detailData.detail.kind === 'symbol' ? 'رکورد' : 'ماه'}</span>
                  </span>
                  <strong className="n" style={{ color: statusColorTone(detailData.detail.status) }}>
                    {fa(detailData.pct, 1)}٪
                  </strong>
                </div>

                <div className="ind-cov-dpanel__bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${Math.min(100, Math.max(2, detailData.pct))}%`,
                      backgroundColor: detailData.statusDef.color,
                    }}
                  />
                </div>
              </div>

              {/* Single shared description OR notice of multiple descriptions */}
              {detailData.distinctDescriptions.length > 0 && (
                <div className="ind-cov-dpanel__desc">
                  {detailData.distinctDescriptions.length === 1 ? (
                    <p>{detailData.distinctDescriptions[0]}</p>
                  ) : (
                    <p className="ind-cov-dpanel__multidesc">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>
                        <strong className="n">{fa(detailData.distinctDescriptions.length)}</strong> توضیح متفاوت
                        در ماه‌های این وضعیت ثبت شده است؛ برای دیدن توضیح هر دوره نشانگر را روی ماه نگه دارید.
                      </span>
                    </p>
                  )}
                </div>
              )}

              {/* 4-Column Table Breakdown Strip above Matrix Legend */}
              {detailData.detail.kind === 'symbol' && (
                <div className="ind-cov-dpanel__breakdown" role="list" aria-label="تفکیک بر اساس جدول">
                  {detailData.sections.map((sec) => (
                    <div
                      key={sec.tableId}
                      className={`ind-cov-dpanel__bkitem ${sec.matchingCount === 0 ? 'is-zero' : ''}`}
                      role="listitem"
                    >
                      <span className="ind-cov-dpanel__bktitle">{sec.tableLabel}</span>
                      <strong className="ind-cov-dpanel__bkval">
                        <b className="n">{fa(sec.matchingCount)}</b>{' '}
                        <span className="ind-cov-dpanel__bkunit">ماه</span>
                      </strong>
                    </div>
                  ))}
                </div>
              )}

              {/* Compact Legend */}
              <div className="ind-cov-mxlegend" aria-label="راهنمای وضعیت ماه‌ها">
                <span className="ind-cov-mxlegend__item">
                  <span
                    className="ind-cov-mxlegend__box is-match"
                    style={{ backgroundColor: detailData.statusDef.color }}
                    aria-hidden="true"
                  />
                  {detailData.statusDef.label}
                </span>
                <span className="ind-cov-mxlegend__item">
                  <span className="ind-cov-mxlegend__box is-other" aria-hidden="true" />
                  سایر وضعیت‌ها
                </span>
                <span className="ind-cov-mxlegend__item">
                  <span className="ind-cov-mxlegend__box is-outside" aria-hidden="true" />
                  خارج از بازه / ثبت‌نشده
                </span>
              </div>

              {/* Monthly Coverage Matrices (full matrix only for tables with data; compact text for zero-count tables) */}
              <div className="ind-cov-mxlist">
                {(detailData.detail.kind === 'symbol'
                  ? [...detailData.sections].sort((a, b) => (b.matchingCount > 0 ? 1 : 0) - (a.matchingCount > 0 ? 1 : 0))
                  : detailData.sections
                ).map((sec) => {
                  const isEmptySymbolSection = detailData.detail.kind === 'symbol' && sec.matchingCount === 0
                  return (
                    <div key={sec.tableId} className={`ind-cov-mxblock ${isEmptySymbolSection ? 'is-empty' : ''}`}>
                      {detailData.detail.kind === 'symbol' && (
                        <div className="ind-cov-mxblock__head">
                          <h4>{sec.tableLabel}</h4>
                          <span>
                            <span className="n">{fa(sec.matchingCount)}</span> ماه
                          </span>
                        </div>
                      )}

                      {isEmptySymbolSection ? (
                        <p className="ind-cov-mxempty">
                          موردی با وضعیت «{detailData.statusDef.label}» در جدول {sec.tableLabel} ثبت نشده است.
                        </p>
                      ) : (
                        <div className="ind-cov-mx" role="grid" aria-label={`ماتریس پوشش ماهانه ${sec.tableLabel}`}>
                          {/* Shared Sticky 12-Month RTL Header (01..12) */}
                          <div className="ind-cov-mx__head" role="row">
                            <span className="ind-cov-mx__yrhead" role="columnheader">
                              سال
                            </span>
                            {MATRIX_MONTH_NUMS.map((m) => (
                              <span
                                key={m.num}
                                className="ind-cov-mx__mhead n"
                                role="columnheader"
                                title={m.fullName}
                              >
                                {m.label}
                              </span>
                            ))}
                          </div>

                          {/* One Row Per Calendar Year */}
                          <div className="ind-cov-mx__rows">
                            {visibleYears.map((yr) => {
                              const mMap = sec.yearMap.get(yr)
                              return (
                                <div key={yr} className="ind-cov-mx__row" role="row">
                                  <span className="ind-cov-mx__yr n" role="rowheader">
                                    {faDigits(String(yr))}
                                  </span>

                                  {MATRIX_MONTH_NUMS.map((mMeta) => {
                                    const mNum = mMeta.num
                                    const mCell = mMap?.get(mNum)
                                    if (!mCell) {
                                      return (
                                        <span
                                          key={mNum}
                                          className="ind-cov-mxcell is-outside"
                                          title={`${mMeta.fullName} ${faDigits(String(yr))} — خارج از بازه ارزیابی`}
                                          aria-label={`${mMeta.fullName} ${faDigits(String(yr))}: خارج از بازه ارزیابی`}
                                        />
                                      )
                                    }

                                    const desc = mCell.checkDetail ?? mCell.note ?? '—'
                                    const isMatch =
                                      detailData.detail.kind === 'group'
                                        ? mCell.status === detailData.detail.status &&
                                          desc === detailData.detail.description
                                        : mCell.status === detailData.detail.status
                                    const actualSt = COVERAGE_STATUS_MAP[mCell.status]
                                    const hoverKey = `${sec.tableId}|${mCell.month}`
                                    const isPinned = pinnedCard?.key === hoverKey
                                    const isActive = activeCard?.key === hoverKey
                                    const hasValidUrl =
                                      mCell.status !== 'no_report' &&
                                      mCell.versions > 0 &&
                                      Boolean(mCell.codalUrl && /^https?:\/\//i.test(mCell.codalUrl))
                                    const cardPayload: MatrixCardData = {
                                      key: hoverKey,
                                      monthLabel: `${mMeta.fullName} ${faDigits(String(yr))}`,
                                      monthCode: faDigits(mCell.month),
                                      statusLabel: actualSt.label,
                                      statusColor: actualSt.color,
                                      description: mCell.checkDetail ?? mCell.note ?? null,
                                      codalUrl: hasValidUrl ? mCell.codalUrl : null,
                                    }

                                    return (
                                      <div key={mNum} className="ind-cov-mxcellwrap">
                                        <button
                                          ref={(el) => {
                                            if (el) cellRefs.current.set(hoverKey, el)
                                            else cellRefs.current.delete(hoverKey)
                                          }}
                                          type="button"
                                          className={`ind-cov-mxcell ${isMatch ? 'is-match' : 'is-other'} ${isPinned ? 'is-pinned' : ''} ${isActive && !isPinned ? 'is-card-open' : ''}`}
                                          style={
                                            isMatch
                                              ? {
                                                  backgroundColor: detailData.statusDef.color,
                                                  color: detailData.statusDef.textColor,
                                                }
                                              : undefined
                                          }
                                          aria-label={`${mMeta.fullName} ${faDigits(String(yr))} (${faDigits(mCell.month)}) — ${actualSt.label}${mCell.checkDetail || mCell.note ? `: ${mCell.checkDetail ?? mCell.note}` : ''}`}
                                          aria-expanded={isPinned}
                                          onPointerEnter={(e) => {
                                            if (e.pointerType === 'touch' || pinnedCard) return
                                            if (hoveredCard?.key === hoverKey) {
                                              if (closeTimerRef.current !== null) {
                                                window.clearTimeout(closeTimerRef.current)
                                                closeTimerRef.current = null
                                              }
                                              return
                                            }
                                            if (openTimerRef.current !== null) {
                                              window.clearTimeout(openTimerRef.current)
                                              openTimerRef.current = null
                                            }
                                            pendingKeyRef.current = hoverKey
                                            openTimerRef.current = window.setTimeout(() => {
                                              openTimerRef.current = null
                                              pendingKeyRef.current = null
                                              setHoveredCard(cardPayload)
                                            }, 200)
                                          }}
                                          onPointerLeave={(e) => {
                                            if (e.pointerType === 'touch') return
                                            if (pendingKeyRef.current === hoverKey && openTimerRef.current !== null) {
                                              window.clearTimeout(openTimerRef.current)
                                              openTimerRef.current = null
                                              pendingKeyRef.current = null
                                            }
                                            if (pinnedCard || hoveredCard?.key !== hoverKey) return
                                            if (closeTimerRef.current !== null) {
                                              window.clearTimeout(closeTimerRef.current)
                                            }
                                            closeTimerRef.current = window.setTimeout(() => {
                                              closeTimerRef.current = null
                                              if (!pointerInCardRef.current) {
                                                setHoveredCard((cur) => (cur?.key === hoverKey ? null : cur))
                                              }
                                            }, 300)
                                          }}
                                          onFocus={() => {
                                            if (pinnedCard) return
                                            clearCardTimers()
                                            setHoveredCard(cardPayload)
                                          }}
                                          onBlur={(e) => {
                                            if (pinnedCard) return
                                            const next = e.relatedTarget as Node | null
                                            if (next && matrixCardRef.current?.contains(next)) return
                                            if (closeTimerRef.current !== null) {
                                              window.clearTimeout(closeTimerRef.current)
                                            }
                                            closeTimerRef.current = window.setTimeout(() => {
                                              closeTimerRef.current = null
                                              if (!pointerInCardRef.current) {
                                                setHoveredCard((cur) => (cur?.key === hoverKey ? null : cur))
                                              }
                                            }, 180)
                                          }}
                                          onClick={() => {
                                            clearCardTimers()
                                            setHoveredCard(null)
                                            setPinnedCard(cardPayload)
                                          }}
                                        />
                                      </div>
                                    )
                                  })}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Fixed Panel Footer */}
            <footer className="ind-cov-dpanel__foot">
              <span className="ind-cov-dpanel__count">
                تعداد موارد: <strong className="n">{fa(detailData.matchingRecords.length)}</strong>
              </span>
              <button
                type="button"
                className="ind-btn ind-btn--sm ind-btn--soft"
                onClick={() =>
                  downloadDetailRecordsCsv(
                    detailData.matchingRecords,
                    `coverage-${detailData.detail.shortName}-${detailData.detail.status}`,
                  )
                }
              >
                <Download size={14} aria-hidden="true" />
                دریافت CSV
              </button>
            </footer>

            {activeCard &&
              createPortal(
                <div
                  ref={matrixCardRef}
                  dir="rtl"
                  role={pinnedCard ? 'dialog' : 'tooltip'}
                  aria-label={`جزئیات ${activeCard.monthLabel}`}
                  className={`ind-cov-mxcard ${cardPos?.placeBelow ? 'is-below' : 'is-above'} ${pinnedCard ? 'is-pinned' : ''} ${cardPos ? 'is-ready' : ''}`}
                  style={
                    cardPos
                      ? {
                          top: cardPos.top,
                          left: cardPos.left,
                          width: cardPos.width,
                        }
                      : { visibility: 'hidden', top: 0, left: 0 }
                  }
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'touch') return
                    pointerInCardRef.current = true
                    clearCardTimers()
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === 'touch') return
                    pointerInCardRef.current = false
                    if (pinnedCard) return
                    if (closeTimerRef.current !== null) {
                      window.clearTimeout(closeTimerRef.current)
                    }
                    closeTimerRef.current = window.setTimeout(() => {
                      closeTimerRef.current = null
                      if (!pointerInCardRef.current) {
                        setHoveredCard(null)
                      }
                    }, 300)
                  }}
                  onBlur={(e) => {
                    if (pinnedCard) return
                    const next = e.relatedTarget as Node | null
                    if (next && matrixCardRef.current?.contains(next)) return
                    if (next && cellRefs.current.get(activeCard.key) === next) return
                    if (closeTimerRef.current !== null) {
                      window.clearTimeout(closeTimerRef.current)
                    }
                    closeTimerRef.current = window.setTimeout(() => {
                      closeTimerRef.current = null
                      if (!pointerInCardRef.current) {
                        setHoveredCard(null)
                      }
                    }, 180)
                  }}
                >
                  <div className="ind-cov-mxcard__head">
                    <div className="ind-cov-mxcard__date">
                      <strong>{activeCard.monthLabel}</strong>
                    </div>
                    {pinnedCard && (
                      <button
                        type="button"
                        className="ind-cov-mxcard__close"
                        aria-label="بستن کارت جزئیات ماه"
                        onClick={() => {
                          const restoreKey = pinnedCard.key
                          resetMatrixCards()
                          queueMicrotask(() => cellRefs.current.get(restoreKey)?.focus({ preventScroll: true }))
                        }}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="ind-cov-mxcard__status">
                    <span className="ind-cov-mxcard__status-main">
                      <span
                        className="ind-cov-swatch ind-cov-swatch--sm"
                        style={{ background: activeCard.statusColor }}
                        aria-hidden="true"
                      />
                      <span>{activeCard.statusLabel}</span>
                    </span>
                    {activeCard.codalUrl ? (
                      <a
                        className="ind-cov-mxcard__link"
                        href={activeCard.codalUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span>کدال</span>
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="ind-cov-mxcard__nolink">گزارش در دسترس نیست</span>
                    )}
                  </div>

                  {activeCard.description && (
                    <p className="ind-cov-mxcard__desc" dir="auto">
                      {activeCard.description}
                    </p>
                  )}
                </div>,
                document.body,
              )}
          </aside>
        </>
      )}

      {nonExtStatusTip && (
        <NonExtStatusTip
          group={nonExtStatusTip.group}
          anchor={nonExtStatusTip.anchor}
          onDismiss={() => setNonExtStatusTip(null)}
        />
      )}
    </div>
  )
}

function NonExtStatusTip({
  group,
  anchor,
  onDismiss,
}: {
  group: NonExtractedSymbolGroup
  anchor: HTMLElement
  onDismiss: () => void
}) {
  const tipRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    const update = () => {
      if (!anchor.isConnected) {
        onDismiss()
        return
      }
      const rect = anchor.getBoundingClientRect()
      const tipW = tipRef.current?.offsetWidth || 216
      const tipH = tipRef.current?.offsetHeight || 110
      const idealLeft = rect.left + rect.width / 2 - tipW / 2
      const left = Math.min(Math.max(12, idealLeft), Math.max(12, window.innerWidth - tipW - 12))
      const safeTop = 76
      const fitsAbove = rect.top - tipH - 8 >= safeTop
      const fitsBelow = rect.bottom + tipH + 8 <= window.innerHeight - 12
      const placeBelow = !fitsAbove && (fitsBelow || window.innerHeight - rect.bottom > rect.top - safeTop)
      const top = placeBelow
        ? Math.min(window.innerHeight - tipH - 12, rect.bottom + 8)
        : Math.max(12, rect.top - tipH - 8)
      setPos({ top, left })
    }
    update()
    window.addEventListener('scroll', onDismiss, true)
    window.addEventListener('resize', onDismiss)
    return () => {
      window.removeEventListener('scroll', onDismiss, true)
      window.removeEventListener('resize', onDismiss)
    }
  }, [anchor, group, onDismiss])

  return createPortal(
    <div
      ref={tipRef}
      dir="rtl"
      role="tooltip"
      className="ind-cov-nonexttip"
      style={pos ? { top: pos.top, left: pos.left } : { top: 0, left: 0, visibility: 'hidden' }}
    >
      <div className="ind-cov-nonexttip__head">
        <strong>{group.shortName}</strong>
        <span>
          <span className="n">{fa(group.totalMonths)}</span> ماه
        </span>
      </div>
      <div className="ind-cov-nonexttip__list">
        {group.statusBreakdown.map((seg) => (
          <div key={seg.status} className="ind-cov-nonexttip__row">
            <span className="ind-cov-nonexttip__lbl">
              <span className="ind-cov-swatch ind-cov-swatch--sm" style={{ background: seg.color }} aria-hidden="true" />
              {seg.label}
            </span>
            <strong>
              <span className="n">{fa(seg.count)}</span> ماه ({fa(seg.pct)}٪)
            </strong>
          </div>
        ))}
      </div>
    </div>,
    document.body,
  )
}
