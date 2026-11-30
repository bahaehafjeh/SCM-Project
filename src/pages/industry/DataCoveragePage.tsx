import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  ChartLine,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileText,
  Funnel,
  Info,
  Lightbulb,
  MousePointerClick,
  RefreshCw,
  Search,
  Table2,
  X,
} from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, Cell, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip } from '../../components/ui/chart'
import type { Dataset } from '../../lib/industry/derive'
import {
  COVERAGE_MONTHS,
  COVERAGE_STATUSES,
  COVERAGE_STATUS_MAP,
  COVERAGE_TABLES,
  COVERAGE_YEARS,
  buildCoverageModel,
  cellKey,
} from '../../lib/industry/coverage'
import type {
  CoverageModel,
  CoverageMonthCell,
  CoverageStatus,
  CoverageTableId,
  CoverageYearCell,
} from '../../lib/industry/coverage'
import { fa } from '../../lib/industry/format'
import { MONTH_NAMES, faDigits, monthOnly, monthOf, yearOf } from '../../lib/industry/months'
import { SYMBOLS } from '../../lib/industry/symbols'
import { CoverageReportsTab } from './CoverageReportsTab'
import { CoverageTableView } from './CoverageTableView'
import type { Symbol } from './FilterBar'
import { TablePager } from './TablePager'
import type { PageSize } from './TablePager'
import { Tip } from './parts'

type View = 'chart' | 'table'
type CoverageTab = 'coverage' | 'reports'
type StatusFilter = 'all' | CoverageStatus
type SortMode = 'symbol_asc' | 'coverage_desc' | 'coverage_asc'

const MIN_YEAR = COVERAGE_YEARS[0]
const MAX_YEAR = COVERAGE_YEARS[COVERAGE_YEARS.length - 1]
const normFa = (s: string) =>
  s
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .toLowerCase()

const COVERAGE_TABS: { id: CoverageTab; label: string; icon: typeof ClipboardCheck }[] = [
  { id: 'coverage', label: 'پوشش داده', icon: ClipboardCheck },
  { id: 'reports', label: 'گزارش‌ها', icon: FileText },
]

const VIEWS = [
  { value: 'chart', label: 'نمودار', icon: ChartLine },
  { value: 'table', label: 'جدول', icon: Table2 },
] as const

const SORT_OPTIONS: { id: SortMode; label: string }[] = [
  { id: 'symbol_asc', label: 'نام نماد' },
  { id: 'coverage_desc', label: 'بیشترین پوشش' },
  { id: 'coverage_asc', label: 'کمترین پوشش' },
]

const RANGE_PRESETS: { label: string; title: string; from: number; to: number }[] = [
  { label: 'همه سال‌ها', title: `همه (${faDigits(String(MIN_YEAR))}–${faDigits(String(MAX_YEAR))})`, from: MIN_YEAR, to: MAX_YEAR },
  { label: '۵ سال اخیر', title: `${faDigits(String(Math.max(MIN_YEAR, MAX_YEAR - 4)))}–${faDigits(String(MAX_YEAR))}`, from: Math.max(MIN_YEAR, MAX_YEAR - 4), to: MAX_YEAR },
  { label: '۳ سال اخیر', title: `${faDigits(String(Math.max(MIN_YEAR, MAX_YEAR - 2)))}–${faDigits(String(MAX_YEAR))}`, from: Math.max(MIN_YEAR, MAX_YEAR - 2), to: MAX_YEAR },
]

const TABLE_TO_TAB: Record<CoverageTableId, number> = {
  purchases: 0,
  sales: 1,
  energy: 2,
  fx: 3,
}

const SPECTRUM_STOPS: {
  id: string
  label: string
  fullLabel: string
  color: string
  match: (yc: CoverageYearCell) => boolean
}[] = [
  {
    id: 'full',
    label: '۱۰۰٪',
    fullLabel: '۱۰۰٪ استخراج‌شده',
    color: 'var(--raw-emerald-600)',
    match: (yc) => yc.dominantStatus === 'extracted' && yc.extractedCount >= yc.totalMonths,
  },
  {
    id: 'high',
    label: '۷۵–۹۹٪',
    fullLabel: '۷۵ تا ۹۹٪ استخراج',
    color: 'var(--raw-emerald-400)',
    match: (yc) =>
      yc.dominantStatus === 'extracted' &&
      yc.extractedCount < yc.totalMonths &&
      yc.extractedCount / Math.max(1, yc.totalMonths) >= 0.75,
  },
  {
    id: 'partial',
    label: '۱–۷۴٪',
    fullLabel: '۱ تا ۷۴٪ استخراج',
    color: 'var(--raw-emerald-200)',
    match: (yc) =>
      yc.dominantStatus === 'extracted' &&
      yc.extractedCount / Math.max(1, yc.totalMonths) < 0.75,
  },
  {
    id: 'no_report',
    label: 'بی‌گزارش',
    fullLabel: 'گزارش موجود نیست',
    color: 'var(--raw-slate-200)',
    match: (yc) => yc.dominantStatus === 'no_report' || yc.statusCounts.no_report > 0,
  },
  {
    id: 'needs_review',
    label: 'بررسی',
    fullLabel: 'نیازمند بررسی',
    color: 'var(--raw-amber-400)',
    match: (yc) => yc.dominantStatus === 'needs_review' || yc.statusCounts.needs_review > 0,
  },
  {
    id: 'no_table',
    label: 'بی‌جدول',
    fullLabel: 'جدول در گزارش نیست',
    color: 'var(--raw-orange-500)',
    match: (yc) => yc.dominantStatus === 'no_table' || yc.statusCounts.no_table > 0,
  },
  {
    id: 'failed',
    label: 'ناموفق',
    fullLabel: 'استخراج ناموفق',
    color: 'var(--raw-red-600)',
    match: (yc) => yc.dominantStatus === 'failed' || yc.statusCounts.failed > 0,
  },
  {
    id: 'unprocessed',
    label: 'پردازش‌نشده',
    fullLabel: 'پردازش نشده',
    color: 'var(--raw-slate-600)',
    match: (yc) => yc.dominantStatus === 'unprocessed' || yc.statusCounts.unprocessed > 0,
  },
]

/**
 * Distinct heatmap cell colors matching the 8 spectrum stops so users can
 * immediately tell extraction tiers and error states apart at a glance.
 */
function cellShadeColor(yc: CoverageYearCell): string {
  const total = Math.max(1, yc.totalMonths)
  if (yc.dominantStatus === 'extracted') {
    if (yc.extractedCount >= total) return 'var(--raw-emerald-600)'
    const ratio = yc.extractedCount / total
    return ratio >= 0.75 ? 'var(--raw-emerald-400)' : 'var(--raw-emerald-200)'
  }

  const domCount = yc.statusCounts[yc.dominantStatus]
  const mostlyDom = domCount / total >= 0.65
  switch (yc.dominantStatus) {
    case 'needs_review':
      return mostlyDom ? 'var(--raw-amber-400)' : 'var(--raw-amber-200)'
    case 'no_table':
      return mostlyDom ? 'var(--raw-orange-500)' : 'var(--raw-orange-300)'
    case 'failed':
      return mostlyDom ? 'var(--raw-red-600)' : 'var(--raw-red-400)'
    case 'unprocessed':
      return 'var(--raw-slate-600)'
    case 'no_report':
    default:
      return 'var(--raw-slate-200)'
  }
}

const PREVIEW_EXTRA_SYMBOLS = [
  'غسالم — سالمین',
  'غمهرا — مهرام',
  'غفارس — پگاه فارس',
  'غشاذر — پگاه آذربایجان شرقی',
  'غصفها — پگاه اصفهان',
  'غپاک — لبنیات کالبر',
  'غگلپا — پگاه گلپایگان',
  'غبینو — پگاه خراسان',
  'غدشت — کشت و صنعت دشت خرم',
  'غچین — کشت و صنعت چین‌چین',
  'غشهداب — کشت و صنعت شهداب ناب',
  'غشهد — قند هکمتان',
  'غقصف — قند اصفهان',
  'قثابت — قند ثابت خراسان',
  'قشیر — قند شیروان',
  'قپیرا — قند پیرانشهر',
  'قلرست — قند لرستان',
  'غزر — صنعتی زر ماکارون',
  'غکورش — صنعت غذایی کورش',
  'غاذر — آذرشهد',
  'غشوکو — شکوپارس',
  'غمینو — صنعتی مینو',
  'غنوش — نوش مازندران',
] as const

const ALL_DISPLAY_SYMBOLS: readonly string[] = [...SYMBOLS, ...PREVIEW_EXTRA_SYMBOLS]

function buildExtraPreviewCoverage(): {
  bySymbolTable: Map<string, Map<CoverageTableId, CoverageYearCell[]>>
  byKey: Map<string, CoverageYearCell>
  nonExtracted: CoverageMonthCell[]
} {
  const bySymbolTable = new Map<string, Map<CoverageTableId, CoverageYearCell[]>>()
  const byKey = new Map<string, CoverageYearCell>()
  const nonExtracted: CoverageMonthCell[] = []

  const pickStatus = (symIdx: number, tableId: CoverageTableId, year: number, mNum: number): CoverageStatus => {
    const seed = symIdx * 7 + (year - 1395) * 3
    if (year === 1395 && symIdx % 4 === 2) return 'no_report'
    if (year === 1405 && mNum >= 4 && ((symIdx % 3 === 0 && tableId === 'fx') || (symIdx % 5 === 2 && tableId === 'energy'))) {
      return 'unprocessed'
    }
    if (tableId === 'purchases' && year <= 1399 + (symIdx % 4)) return 'no_table'
    if (tableId === 'fx' && year <= 1398 + (symIdx % 4)) return 'no_table'
    if (tableId === 'energy' && year <= 1397 + (symIdx % 3)) return 'no_table'
    if (tableId === 'sales' && year === 1398 + (symIdx % 5) && mNum <= 5 && symIdx % 3 === 0) return 'failed'
    if (tableId === 'energy' && year === 1402 + (symIdx % 3) && mNum >= 3 && mNum <= 7 && symIdx % 4 === 1) return 'needs_review'
    if (tableId === 'fx' && year === 1403 + (symIdx % 2) && mNum <= 6 && symIdx % 5 === 2) return 'failed'
    if ((seed + mNum) % 27 === 0) return 'needs_review'
    return 'extracted'
  }

  PREVIEW_EXTRA_SYMBOLS.forEach((sym, symIdx) => {
    const shortName = sym.split(' — ')[0]
    const tableMap = new Map<CoverageTableId, CoverageYearCell[]>()

    for (const table of COVERAGE_TABLES) {
      const yearMap = new Map<number, CoverageMonthCell[]>()
      for (const y of COVERAGE_YEARS) yearMap.set(y, [])

      for (const month of COVERAGE_MONTHS) {
        const y = yearOf(month)
        const mNum = monthOf(month)
        const status = pickStatus(symIdx, table.id, y, mNum)
        const versions = status === 'no_report' ? 0 : (symIdx + mNum) % 7 === 0 ? 2 : 1
        const failedChecks = status === 'failed' ? 1 : 0
        const note =
          status === 'needs_review'
            ? 'اختلاف جزئی بین جمع اقلام و سطر کل؛ در انتظار بازبینی نهایی'
            : status === 'failed'
              ? 'خطای ساختار جدول در فایل اکسل کدال'
              : status === 'no_table'
                ? `جدول ${table.label} در فایل کدال این دوره منتشر نشده است`
                : status === 'no_report'
                  ? 'گزارش فعالیت ماهانه در کدال ثبت نشده است'
                  : status === 'unprocessed'
                    ? 'در صف پردازش استخراج خودکار'
                    : null

        const cell: CoverageMonthCell = {
          tableId: table.id,
          symbol: sym as Symbol,
          shortName,
          month,
          year: y,
          monthNum: mNum,
          monthLabel: `${MONTH_NAMES[mNum - 1]} ${faDigits(String(y))}`,
          status,
          versions,
          versionLabel: versions === 0 ? '—' : versions > 1 ? `${fa(versions)} نسخه · اصلاحیه ${fa(versions - 1)}` : 'نسخه اصلی',
          failedChecks,
          discontinuities: 0,
          rowCount: status === 'extracted' || status === 'needs_review' ? 12 + ((symIdx * 5 + mNum) % 14) : null,
          note,
          checkDetail: status === 'failed' ? 'تطبیق ستون‌های جدول کدال با خطا مواجه شد' : null,
          codalUrl: 'https://www.codal.ir/',
          isRealCsv: false,
        }
        yearMap.get(y)?.push(cell)
        if (status !== 'extracted') nonExtracted.push(cell)
      }

      const yearCells: CoverageYearCell[] = COVERAGE_YEARS.map((year) => {
        const months = yearMap.get(year) ?? []
        const statusCounts: Record<CoverageStatus, number> = {
          extracted: 0,
          needs_review: 0,
          no_table: 0,
          failed: 0,
          no_report: 0,
          unprocessed: 0,
        }
        let failedChecks = 0
        let multiVersionMonths = 0
        let reportsCount = 0
        for (const m of months) {
          statusCounts[m.status] += 1
          failedChecks += m.failedChecks
          if (m.versions > 1) multiVersionMonths += 1
          if (m.versions > 0) reportsCount += m.versions
        }
        let dominantStatus: CoverageStatus = 'extracted'
        let best = -1
        for (const st of COVERAGE_STATUSES) {
          if (statusCounts[st.id] > best) {
            best = statusCounts[st.id]
            dominantStatus = st.id
          }
        }
        const yc: CoverageYearCell = {
          tableId: table.id,
          symbol: sym as Symbol,
          year,
          months,
          totalMonths: months.length,
          extractedCount: statusCounts.extracted,
          statusCounts,
          dominantStatus,
          failedChecks,
          discontinuities: 0,
          multiVersionMonths,
          reportsCount,
        }
        byKey.set(cellKey(table.id, sym as Symbol, year), yc)
        return yc
      })

      tableMap.set(table.id, yearCells)
    }

    bySymbolTable.set(sym, tableMap)
  })

  return { bySymbolTable, byKey, nonExtracted }
}

interface UnifiedSymbolRow {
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

interface Props {
  ds: Dataset | null
  refreshing?: boolean
  onRefresh?: () => void
  onJumpToTab?: (tabIndex: number, symbol: Symbol) => void
}

export function DataCoveragePage({ ds, refreshing = false, onRefresh, onJumpToTab }: Props) {
  const model: CoverageModel = useMemo(() => buildCoverageModel(ds), [ds])
  const extraPreview = useMemo(() => buildExtraPreviewCoverage(), [])
  const [activeTab, setActiveTab] = useState<CoverageTab>('coverage')
  const [refreshPulse, setRefreshPulse] = useState(false)
  const refreshTimerRef = useRef<number | null>(null)
  const [view, setView] = useState<View>('chart')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const [hoverStop, setHoverStop] = useState<string | null>(null)
  const [legendOpen, setLegendOpen] = useState(false)
  const [hoveredTip, setHoveredTip] = useState<{ key: string; cell: CoverageYearCell; anchor: HTMLElement } | null>(null)

  // Filters, sorting, year range & pagination (20 items first page)
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([])
  const [symQuery, setSymQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sortMode, setSortMode] = useState<SortMode>('symbol_asc')
  const [yearFrom, setYearFrom] = useState<number>(MIN_YEAR)
  const [yearTo, setYearTo] = useState<number>(MAX_YEAR)
  const [openMenu, setOpenMenu] = useState<'symbol' | 'status' | 'sort' | 'range' | null>(null)
  const [rangeAlignStart, setRangeAlignStart] = useState(false)
  const [rangeStep, setRangeStep] = useState<'start' | 'end'>('start')
  const [hoverRangeYear, setHoverRangeYear] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<PageSize>(20)

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const legendRef = useRef<HTMLDivElement>(null)
  const legendBtnRef = useRef<HTMLButtonElement>(null)
  const filterMenusRef = useRef<HTMLDivElement>(null)
  const rangeWrapRef = useRef<HTMLDivElement>(null)
  const symSearchRef = useRef<HTMLInputElement>(null)

  const toggleRangeMenu = () => {
    if (openMenu === 'range') {
      setOpenMenu(null)
      setRangeStep('start')
      setHoverRangeYear(null)
      return
    }
    const rect = rangeWrapRef.current?.getBoundingClientRect()
    setRangeAlignStart(rect ? rect.left >= 370 : false)
    setSymQuery('')
    setRangeStep('start')
    setHoverRangeYear(null)
    setOpenMenu('range')
  }

  const toggleSymbolSelection = (sym: string) => {
    setSelectedSymbols((cur) => (cur.includes(sym) ? cur.filter((s) => s !== sym) : [...cur, sym]))
  }

  const onTabKey = (e: ReactKeyboardEvent) => {
    const idx = COVERAGE_TABS.findIndex((t) => t.id === activeTab)
    const n = COVERAGE_TABS.length
    const next =
      e.key === 'ArrowLeft'
        ? (idx + 1) % n
        : e.key === 'ArrowRight'
          ? (idx - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null
    if (next == null) return
    e.preventDefault()
    setActiveTab(COVERAGE_TABS[next].id)
    tabRefs.current[next]?.focus()
  }

  const visibleYears = useMemo(
    () => COVERAGE_YEARS.filter((y) => y >= yearFrom && y <= yearTo),
    [yearFrom, yearTo],
  )

  const visibleYearSet = useMemo(() => new Set<number>(visibleYears), [visibleYears])

  // Build unified per-symbol rows spanning all 4 tables for the selected year range (7 model + 23 preview symbols = 30)
  const unifiedRows = useMemo<UnifiedSymbolRow[]>(() => {
    const tableBySym = new Map<CoverageTableId, Map<string, CoverageYearCell[]>>()
    for (const tm of model.tables) {
      const m = new Map<string, CoverageYearCell[]>()
      for (const r of tm.rows) {
        m.set(
          r.symbol,
          r.years.filter((yc) => visibleYearSet.has(yc.year)),
        )
      }
      tableBySym.set(tm.table.id, m)
    }

    const realSet = new Set<string>(SYMBOLS)

    return ALL_DISPLAY_SYMBOLS.map((sym) => {
      const [shortName, companyName = ''] = sym.split(' — ')
      const isRealSymbol = realSet.has(sym)
      const statusCounts: Record<CoverageStatus, number> = {
        extracted: 0,
        needs_review: 0,
        no_table: 0,
        failed: 0,
        no_report: 0,
        unprocessed: 0,
      }
      let extractedCount = 0
      let totalMonths = 0
      let issueCount = 0

      const byTable = {} as Record<CoverageTableId, CoverageYearCell[]>
      for (const t of COVERAGE_TABLES) {
        const ycs = isRealSymbol
          ? (tableBySym.get(t.id)?.get(sym) ?? [])
          : (extraPreview.bySymbolTable.get(sym)?.get(t.id) ?? []).filter((yc) => visibleYearSet.has(yc.year))
        byTable[t.id] = ycs
        for (const yc of ycs) {
          extractedCount += yc.extractedCount
          totalMonths += yc.totalMonths
          issueCount += yc.failedChecks + yc.statusCounts.failed + yc.statusCounts.needs_review
          for (const st of COVERAGE_STATUSES) {
            statusCounts[st.id] += yc.statusCounts[st.id]
          }
        }
      }

      return {
        symbol: sym,
        shortName,
        companyName,
        isRealSymbol,
        byTable,
        extractedCount,
        totalMonths,
        coveragePct: totalMonths > 0 ? Math.round((extractedCount / totalMonths) * 100) : 0,
        issueCount,
        statusCounts,
      }
    })
  }, [model.tables, extraPreview.bySymbolTable, visibleYearSet])

  const symbolOptions = useMemo(
    () =>
      ALL_DISPLAY_SYMBOLS.map((sym) => {
        const [shortName, companyName = ''] = sym.split(' — ')
        return { value: sym, shortName, companyName }
      }),
    [],
  )

  const visibleSymbolOptions = useMemo(() => {
    const q = normFa(symQuery.trim())
    if (!q) return symbolOptions
    return symbolOptions.filter(
      (o) => normFa(o.shortName).includes(q) || normFa(o.companyName).includes(q) || normFa(o.value).includes(q),
    )
  }, [symbolOptions, symQuery])

  // How many symbols have each status in the current year range (for the Status filter dropdown)
  const statusSymbolCounts = useMemo(() => {
    const selectedSet = selectedSymbols.length > 0 ? new Set(selectedSymbols) : null
    const base = selectedSet ? unifiedRows.filter((r) => selectedSet.has(r.symbol)) : unifiedRows
    const counts: Record<StatusFilter, number> = {
      all: base.length,
      extracted: 0,
      needs_review: 0,
      no_table: 0,
      failed: 0,
      no_report: 0,
      unprocessed: 0,
    }
    for (const r of base) {
      for (const st of COVERAGE_STATUSES) {
        if (r.statusCounts[st.id] > 0) counts[st.id] += 1
      }
    }
    return counts
  }, [unifiedRows, selectedSymbols])

  const filteredUnifiedRows = useMemo(() => {
    const selectedSet = selectedSymbols.length > 0 ? new Set(selectedSymbols) : null
    let list = unifiedRows.filter((r) => {
      if (selectedSet && !selectedSet.has(r.symbol)) return false
      if (statusFilter !== 'all' && r.statusCounts[statusFilter] <= 0) return false
      return true
    })

    if (sortMode === 'coverage_desc') {
      list = [...list].sort((a, b) => b.coveragePct - a.coveragePct || b.extractedCount - a.extractedCount)
    } else if (sortMode === 'coverage_asc') {
      list = [...list].sort((a, b) => a.coveragePct - b.coveragePct || a.extractedCount - b.extractedCount)
    }
    return list
  }, [unifiedRows, selectedSymbols, statusFilter, sortMode])

  // Pagination calculation for chart matrix view (20 symbols per page)
  const totalPages = Math.max(1, Math.ceil(filteredUnifiedRows.length / pageSize))
  const curPage = Math.min(page, totalPages)

  const pagedUnifiedRows = useMemo(
    () => filteredUnifiedRows.slice((curPage - 1) * pageSize, curPage * pageSize),
    [filteredUnifiedRows, curPage, pageSize],
  )

  // Reset to page 1 when filters/sort/range/view change
  useEffect(() => {
    setPage(1)
    setHoveredTip(null)
  }, [selectedSymbols, statusFilter, sortMode, yearFrom, yearTo, view, activeTab])

  const getCellByKey = (key: string): CoverageYearCell | null =>
    model.byKey.get(key) ?? extraPreview.byKey.get(key) ?? null

  const selectedCell: CoverageYearCell | null = selectedKey ? getCellByKey(selectedKey) : null
  const selectedTable = selectedCell ? model.tables.find((t) => t.table.id === selectedCell.tableId)?.table ?? null : null

  const activeMonthCell: CoverageMonthCell | null = useMemo(() => {
    if (!selectedCell || !selectedMonth) return null
    return selectedCell.months.find((m) => m.month === selectedMonth) ?? null
  }, [selectedCell, selectedMonth])

  useEffect(() => {
    if (!selectedCell) return
    const visibleSymSet = new Set(filteredUnifiedRows.map((r) => r.symbol))
    if (!visibleSymSet.has(selectedCell.symbol) || !visibleYearSet.has(selectedCell.year)) {
      setSelectedKey(null)
      setSelectedMonth(null)
    }
  }, [selectedCell, filteredUnifiedRows, visibleYearSet])

  useEffect(() => {
    if (openMenu === 'symbol') {
      requestAnimationFrame(() => symSearchRef.current?.focus())
    }
    if (!openMenu) return
    const onPointerDown = (e: PointerEvent) => {
      if (!filterMenusRef.current?.contains(e.target as Node)) {
        setOpenMenu(null)
        setSymQuery('')
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null)
        setSymQuery('')
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [openMenu])

  useEffect(() => {
    if (!legendOpen) {
      setHoverStop(null)
      return
    }
    const onPointerDown = (e: PointerEvent) => {
      if (!legendRef.current?.contains(e.target as Node)) {
        setLegendOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLegendOpen(false)
        legendBtnRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [legendOpen])

  useEffect(() => {
    if (view !== 'chart' || activeTab !== 'coverage') {
      setLegendOpen(false)
      setHoverStop(null)
      setSelectedKey(null)
      setSelectedMonth(null)
    }
  }, [view, activeTab])

  useEffect(() => {
    if (!selectedCell) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedKey(null)
        setSelectedMonth(null)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [selectedCell])

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current != null) window.clearTimeout(refreshTimerRef.current)
    }
  }, [])

  const handleRefresh = () => {
    onRefresh?.()
    setRefreshPulse(true)
    if (refreshTimerRef.current != null) window.clearTimeout(refreshTimerRef.current)
    refreshTimerRef.current = window.setTimeout(() => {
      setRefreshPulse(false)
      refreshTimerRef.current = null
    }, 500)
  }

  const { summary } = model

  const yearSeries = useMemo(
    () =>
      COVERAGE_YEARS.map((year) => {
        let extracted = 0
        let total = 0
        for (const tm of model.tables) {
          for (const r of tm.rows) {
            const yc = r.years.find((y) => y.year === year)
            if (yc) {
              extracted += yc.extractedCount
              total += yc.totalMonths
            }
          }
        }
        const firstTable = model.tables[0]
        let reports = 0
        let monthsInYear = 12
        if (firstTable) {
          monthsInYear = firstTable.rows[0]?.years.find((y) => y.year === year)?.totalMonths ?? 12
          for (const r of firstTable.rows) {
            const yc = r.years.find((y) => y.year === year)
            if (yc) reports += yc.reportsCount
          }
        }
        const pct = total > 0 ? Math.round((extracted / total) * 1000) / 10 : 0
        return {
          key: String(year),
          tip: `سال ${faDigits(String(year))}${monthsInYear < 12 ? ` (${fa(monthsInYear)} ماه)` : ''}`,
          pct,
          extracted,
          total,
          reports,
        }
      }),
    [model.tables],
  )

  const tableCheckSeries = useMemo(
    () =>
      model.tables.map((tm) => ({
        key: tm.table.id,
        label: tm.table.label,
        failed: tm.failedChecks,
      })),
    [model.tables],
  )
  const maxFailedChecks = Math.max(1, ...tableCheckSeries.map((d) => d.failed))

  const hasCustomRange = yearFrom !== MIN_YEAR || yearTo !== MAX_YEAR
  const hasActiveFilters =
    selectedSymbols.length > 0 || (view === 'chart' && statusFilter !== 'all') || sortMode !== 'symbol_asc' || hasCustomRange

  const activeSymbolLabel =
    selectedSymbols.length === 0
      ? 'همه'
      : selectedSymbols.length === 1
        ? selectedSymbols[0].split(' — ')[0]
        : `${fa(selectedSymbols.length)} نماد`

  const clearAllFilters = () => {
    setSelectedSymbols([])
    setSymQuery('')
    setStatusFilter('all')
    setSortMode('symbol_asc')
    setYearFrom(MIN_YEAR)
    setYearTo(MAX_YEAR)
    setOpenMenu(null)
    setPage(1)
  }

  const closeYearModal = () => {
    setSelectedKey(null)
    setSelectedMonth(null)
  }

  const stepSelectedYear = (delta: -1 | 1) => {
    if (!selectedCell) return
    const idx = visibleYears.indexOf(selectedCell.year)
    const nextYear = visibleYears[idx + delta]
    if (nextYear == null) return
    const nextKey = cellKey(selectedCell.tableId, selectedCell.symbol, nextYear)
    const yc = getCellByKey(nextKey)
    if (!yc) return
    setSelectedKey(nextKey)
    const flagged = yc.months.find((m) => m.failedChecks > 0 || m.status === 'needs_review')
    setSelectedMonth(flagged ? flagged.month : null)
  }

  const toggleYearCell = (key: string) => {
    if (selectedKey === key) {
      closeYearModal()
      return
    }
    setSelectedKey(key)
    const yc = getCellByKey(key)
    const flagged = yc?.months.find((m) => m.failedChecks > 0 || m.status === 'needs_review')
    setSelectedMonth(flagged ? flagged.month : null)
  }

  const activeStatusLabel = statusFilter === 'all' ? 'همه' : COVERAGE_STATUS_MAP[statusFilter].label
  const activeSortLabel = SORT_OPTIONS.find((s) => s.id === sortMode)?.label ?? 'نام نماد'
  const rangeLabel = `${faDigits(String(yearFrom))}–${faDigits(String(yearTo))}`
  const activeStop = hoverStop ? SPECTRUM_STOPS.find((s) => s.id === hoverStop) : null

  return (
    <div className="ind-cov-page">
      {/* KPI cards matching dashboard .ind-kpi + .ind-mini pattern */}
      <section className="ind-kpis" aria-label="شاخص‌های کلیدی پوشش داده و کنترل کیفیت">
        <article className="ind-kpi">
          <p className="ind-kpi__label">نمادها</p>
          <p className="ind-kpi__value">
            <span className="ind-kpi__num n">{fa(summary.symbolCount)}</span>
            <span className="ind-kpi__unit">نماد فعال</span>
          </p>
          <p className="ind-kpi__caption">
            <span className="n">{fa(summary.monthCount)}</span> ماه · تا{' '}
            <span className="n">{faDigits(summary.endMonth)}</span>
          </p>
        </article>

        <article className="ind-kpi">
          <p className="ind-kpi__label">خانه‌های استخراج‌شده</p>
          <p className="ind-kpi__value">
            <span className="ind-kpi__num n">{fa(summary.extractedPct, 1)}</span>
            <span className="ind-kpi__unit">٪</span>
          </p>
          <div className="ind-kpi__foot">
            <p className="ind-kpi__caption">
              <span className="n">{fa(summary.extractedCells)}</span> از{' '}
              <span className="n">{fa(summary.totalCells)}</span> خانه
            </p>
            <ChartContainer config={{ pct: { label: 'پوشش سالانه', color: 'var(--raw-emerald-600)' } }} className="ind-mini" aria-hidden="true">
              <AreaChart data={yearSeries} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
                <YAxis hide domain={[0, 100]} />
                <ChartTooltip
                  cursor={false}
                  position={{ y: -84 }}
                  allowEscapeViewBox={{ x: true, y: true }}
                  wrapperStyle={{ zIndex: 95 }}
                  content={({ active, payload }) => {
                    const row = payload?.[0]?.payload as (typeof yearSeries)[number] | undefined
                    return (
                      <Tip
                        active={active}
                        label={row?.tip}
                        items={
                          row
                            ? [
                                {
                                  key: 'pct',
                                  name: 'استخراج‌شده',
                                  color: 'var(--raw-emerald-600)',
                                  value: `${fa(row.pct, 1)}٪ (${fa(row.extracted)})`,
                                },
                              ]
                            : []
                        }
                      />
                    )
                  }}
                />
                <Area
                  dataKey="pct"
                  type="linear"
                  stroke="var(--raw-emerald-600)"
                  strokeWidth={1.8}
                  fill="var(--raw-emerald-600)"
                  fillOpacity={0.14}
                  dot={false}
                  activeDot={{ r: 2.5, fill: 'var(--raw-emerald-600)', stroke: 'var(--color-card)' }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ChartContainer>
          </div>
        </article>

        <article className="ind-kpi">
          <p className="ind-kpi__label">گزارش‌ها</p>
          <p className="ind-kpi__value">
            <span className="ind-kpi__num n">{fa(summary.totalReports)}</span>
            <span className="ind-kpi__unit">گزارش کدال</span>
          </p>
          <div className="ind-kpi__foot">
            <p className="ind-kpi__caption">
              <span className="n">{fa(summary.multiVersionMonths)}</span> ماه چندنسخه‌ای
            </p>
            <ChartContainer config={{ reports: { label: 'گزارش‌های سال', color: 'var(--raw-violet-500)' } }} className="ind-mini" aria-hidden="true">
              <BarChart data={yearSeries} margin={{ top: 1, right: 1, bottom: 1, left: 1 }} barCategoryGap={1.2}>
                <YAxis hide domain={[0, 'dataMax']} />
                <ChartTooltip
                  cursor={false}
                  position={{ y: -84 }}
                  allowEscapeViewBox={{ x: true, y: true }}
                  wrapperStyle={{ zIndex: 95 }}
                  content={({ active, payload }) => {
                    const row = payload?.[0]?.payload as (typeof yearSeries)[number] | undefined
                    return (
                      <Tip
                        active={active}
                        label={row?.tip}
                        items={
                          row
                            ? [
                                {
                                  key: 'reports',
                                  name: 'گزارش کدال',
                                  color: 'var(--raw-violet-500)',
                                  value: `${fa(row.reports)} گزارش`,
                                },
                              ]
                            : []
                        }
                      />
                    )
                  }}
                />
                <Bar dataKey="reports" maxBarSize={10} radius={[2.6, 2.6, 0, 0]} minPointSize={1.5} isAnimationActive={false}>
                  {yearSeries.map((d, i) => (
                    <Cell key={d.key} fill="var(--raw-violet-500)" fillOpacity={i === yearSeries.length - 1 ? 1 : 0.28} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>
        </article>

        <article className="ind-kpi">
          <p className="ind-kpi__label">کنترل‌های ناموفق ذخیره‌شده</p>
          <p className="ind-kpi__value">
            <span className="ind-kpi__num n">{fa(summary.failedChecks)}</span>
            <span className="ind-kpi__unit">کنترل</span>
          </p>
          <div className="ind-kpi__foot">
            <p className="ind-kpi__caption">
              <span className="n">{fa(summary.discontinuities)}</span> ناپیوستگی میان گزارش‌ها
            </p>
            <ChartContainer config={{ failed: { label: 'کنترل ناموفق', color: 'var(--raw-red-600)' } }} className="ind-mini" aria-hidden="true">
              <BarChart data={tableCheckSeries} margin={{ top: 1, right: 1, bottom: 1, left: 1 }} barCategoryGap={2.2}>
                <YAxis hide domain={[0, maxFailedChecks]} />
                <ChartTooltip
                  cursor={false}
                  position={{ y: -84 }}
                  allowEscapeViewBox={{ x: true, y: true }}
                  wrapperStyle={{ zIndex: 95 }}
                  content={({ active, payload }) => {
                    const row = payload?.[0]?.payload as (typeof tableCheckSeries)[number] | undefined
                    return (
                      <Tip
                        active={active}
                        label={row?.label ?? ''}
                        items={
                          row
                            ? [
                                {
                                  key: 'failed',
                                  name: 'کنترل ناموفق',
                                  color: 'var(--raw-red-600)',
                                  value: `${fa(row.failed)} کنترل`,
                                },
                              ]
                            : []
                        }
                      />
                    )
                  }}
                />
                <Bar dataKey="failed" maxBarSize={14} radius={[2.6, 2.6, 0, 0]} minPointSize={1.5} isAnimationActive={false}>
                  {tableCheckSeries.map((d, i) => (
                    <Cell
                      key={d.key}
                      fill="var(--raw-red-600)"
                      fillOpacity={d.failed === maxFailedChecks ? 1 : 0.34 + i * 0.12}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>
        </article>
      </section>

      {/* Sub-tabs below KPIs: section title + پوشش داده | گزارش‌ها + left refresh action */}
      <div className="ind-cov-subhead">
        <h2 className="ind-symbol__name ind-cov-subhead__title">جزئیات وضعیت داده‌ها</h2>
        <div className="ind-cov-subbar">
          <div className="ind-tabs ind-cov-tabs" role="tablist" aria-label="بخش‌های پایش پوشش داده" onKeyDown={onTabKey}>
            {COVERAGE_TABS.map((t, i) => {
              const isOn = activeTab === t.id
              return (
                <button
                  key={t.id}
                  ref={(el) => {
                    tabRefs.current[i] = el
                  }}
                  type="button"
                  role="tab"
                  id={`ind-cov-tab-${t.id}`}
                  aria-selected={isOn}
                  aria-controls={`ind-cov-panel-${t.id}`}
                  tabIndex={isOn ? 0 : -1}
                  className="ind-tab"
                  onClick={() => setActiveTab(t.id)}
                >
                  <t.icon size={16} aria-hidden="true" />
                  {t.label}
                </button>
              )
            })}
          </div>

          <div className="ind-cov-subbar__actions">
            {activeTab === 'coverage' && (
              <div className="seg seg--compact ind-iconseg ind-cov-viewseg" role="group" aria-label="شیوه‌ی نمایش">
                {VIEWS.map((v) => (
                  <button
                    key={v.value}
                    type="button"
                    aria-pressed={view === v.value}
                    aria-label={v.label}
                    title={v.label}
                    onClick={() => {
                      setView(v.value)
                      if (v.value === 'table') {
                        setStatusFilter('all')
                        setOpenMenu((m) => (m === 'status' ? null : m))
                      }
                    }}
                  >
                    <v.icon size={16} aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="ind-iconbtn ind-cov-refresh"
              aria-label="تازه‌سازی داده‌ها"
              title="تازه‌سازی"
              disabled={refreshing}
              onClick={handleRefresh}
            >
              <RefreshCw size={16} className={refreshing || refreshPulse ? 'is-spinning' : undefined} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'reports' ? (
        <div id="ind-cov-panel-reports" role="tabpanel" aria-labelledby="ind-cov-tab-reports">
          <CoverageReportsTab model={model} />
        </div>
      ) : (
        <div id="ind-cov-panel-coverage" className="ind-cov-tabbody" role="tabpanel" aria-labelledby="ind-cov-tab-coverage">
          {/* Site-wide unified filter card matching FilterBar (.ind-filter + .ind-field + .ind-menu + .seg) */}
          <section className="ind-filter" aria-label="فیلترهای پوشش داده">
            <div className="ind-filter__head">
              <h2 className="ind-filter__title">
                <Funnel size={15} aria-hidden="true" />
                فیلتر
              </h2>
              <button
                type="button"
                className={`ind-filter__clear ${hasActiveFilters ? 'is-on' : ''}`}
                disabled={!hasActiveFilters}
                onClick={clearAllFilters}
              >
                پاک کردن فیلترها
              </button>
            </div>

            <div ref={filterMenusRef} className="ind-filter__row ind-cov-frow">
              {/* Searchable Symbol dropdown matching FilterBar (.ind-pos + .ind-field + .ind-menu) */}
              <div className="ind-pos ind-cov-fwrap">
                <button
                  type="button"
                  className={`ind-field ${openMenu === 'symbol' ? 'is-open' : ''}`}
                  aria-haspopup="listbox"
                  aria-expanded={openMenu === 'symbol'}
                  onClick={() => {
                    setOpenMenu((m) => (m === 'symbol' ? null : 'symbol'))
                    setSymQuery('')
                  }}
                >
                  <span className="ind-field__label">نماد</span>
                  <span className="ind-field__value">{activeSymbolLabel}</span>
                  <ChevronDown size={16} className="ind-field__icon" aria-hidden="true" />
                </button>

                {openMenu === 'symbol' && (
                  <div className="ind-menu ind-cov-umenu ind-cov-symdrop" role="dialog" aria-label="انتخاب و جست‌وجوی نماد">
                    <div className="ind-cov-symdrop__search">
                      <Search size={14} className="ind-cov-symdrop__sicon" aria-hidden="true" />
                      <input
                        ref={symSearchRef}
                        type="text"
                        className="ind-cov-symdrop__sinput"
                        placeholder="جست‌وجوی نماد..."
                        aria-label="جست‌وجوی نماد"
                        value={symQuery}
                        onChange={(e) => setSymQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.stopPropagation()
                            if (symQuery) {
                              setSymQuery('')
                            } else {
                              setOpenMenu(null)
                            }
                          }
                        }}
                        autoComplete="off"
                      />
                      {symQuery && (
                        <button
                          type="button"
                          className="ind-cov-symdrop__sclear"
                          aria-label="پاک کردن جست‌وجو"
                          onClick={() => {
                            setSymQuery('')
                            symSearchRef.current?.focus()
                          }}
                        >
                          <X size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {selectedSymbols.length > 0 && (
                      <div className="ind-cov-fpop__head">
                        <span>
                          <b className="n">{fa(selectedSymbols.length)}</b> انتخاب‌شده
                        </span>
                        <button type="button" className="ind-cov-fpop__clear" onClick={() => setSelectedSymbols([])}>
                          پاک کردن
                        </button>
                      </div>
                    )}

                    <ul className="ind-cov-symdrop__list" role="listbox" aria-multiselectable="true" aria-label="فهرست نمادها">
                      {(!symQuery.trim() || 'همه'.includes(normFa(symQuery.trim()))) && (
                        <li role="option" aria-selected={selectedSymbols.length === 0}>
                          <button
                            type="button"
                            className={selectedSymbols.length === 0 ? 'is-on' : ''}
                            onClick={() => {
                              setSelectedSymbols([])
                              setOpenMenu(null)
                              setSymQuery('')
                            }}
                          >
                            <span className="ind-menu__name">همه</span>
                            <span className="ind-menu__meta">
                              <span className="n">{fa(ALL_DISPLAY_SYMBOLS.length)}</span> نماد
                            </span>
                          </button>
                        </li>
                      )}
                      {visibleSymbolOptions.length > 0 ? (
                        visibleSymbolOptions.map((opt) => {
                          const isOn = selectedSymbols.includes(opt.value)
                          return (
                            <li key={opt.value} role="option" aria-selected={isOn}>
                              <button
                                type="button"
                                className={isOn ? 'is-on' : ''}
                                onClick={() => toggleSymbolSelection(opt.value)}
                              >
                                <span className="ind-cov-symdrop__opt">
                                  <span className="ind-menu__name">{opt.shortName}</span>
                                  {opt.companyName && <span className="ind-cov-symdrop__co">{opt.companyName}</span>}
                                </span>
                                {isOn && <Check size={14} className="ind-menu__check" aria-hidden="true" />}
                              </button>
                            </li>
                          )
                        })
                      ) : (
                        <li className="ind-cov-symdrop__empty">نمادی یافت نشد</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>

              {/* Status dropdown (shown only in Chart view) */}
              {view === 'chart' && (
                <div className="ind-pos ind-cov-fwrap">
                  <button
                    type="button"
                    className={`ind-field ${openMenu === 'status' ? 'is-open' : ''}`}
                    aria-haspopup="listbox"
                    aria-expanded={openMenu === 'status'}
                    onClick={() => setOpenMenu((m) => (m === 'status' ? null : 'status'))}
                  >
                    <span className="ind-field__label">وضعیت</span>
                    <span className="ind-field__value">{activeStatusLabel}</span>
                    <ChevronDown size={16} className="ind-field__icon" aria-hidden="true" />
                  </button>

                  {openMenu === 'status' && (
                    <ul className="ind-menu ind-cov-umenu" role="listbox" aria-label="فیلتر وضعیت پوشش">
                      <li role="option" aria-selected={statusFilter === 'all'}>
                        <button
                          type="button"
                          className={statusFilter === 'all' ? 'is-on' : ''}
                          onClick={() => {
                            setStatusFilter('all')
                            setOpenMenu(null)
                          }}
                        >
                          <span className="ind-menu__name">همه</span>
                          <span className="ind-menu__meta">
                            <span className="n">{fa(statusSymbolCounts.all)}</span> نماد
                          </span>
                        </button>
                      </li>
                      {COVERAGE_STATUSES.map((st) => {
                        const isOn = statusFilter === st.id
                        const cnt = statusSymbolCounts[st.id]
                        return (
                          <li key={st.id} role="option" aria-selected={isOn}>
                            <button
                              type="button"
                              className={isOn ? 'is-on' : ''}
                              onClick={() => {
                                setStatusFilter(st.id)
                                setOpenMenu(null)
                              }}
                            >
                              <span
                                className="ind-cov-swatch ind-cov-swatch--sm"
                                style={{ background: st.color }}
                                aria-hidden="true"
                              />
                              <span className="ind-menu__name">{st.label}</span>
                              <span className="ind-menu__meta n">{fa(cnt)}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )}

              {/* Sort dropdown matching FilterBar MenuField */}
              <div className="ind-pos ind-cov-fwrap">
                <button
                  type="button"
                  className={`ind-field ${openMenu === 'sort' ? 'is-open' : ''}`}
                  aria-haspopup="listbox"
                  aria-expanded={openMenu === 'sort'}
                  onClick={() => setOpenMenu((m) => (m === 'sort' ? null : 'sort'))}
                >
                  <ArrowUpDown size={14} className="ind-field__icon" aria-hidden="true" />
                  <span className="ind-field__label">مرتب‌سازی</span>
                  <span className="ind-field__value">{activeSortLabel}</span>
                  <ChevronDown size={16} className="ind-field__icon" aria-hidden="true" />
                </button>

                {openMenu === 'sort' && (
                  <ul className="ind-menu ind-cov-umenu" role="listbox" aria-label="مرتب‌سازی نمادها">
                    {SORT_OPTIONS.map((opt) => {
                      const isOn = sortMode === opt.id
                      return (
                        <li key={opt.id} role="option" aria-selected={isOn}>
                          <button
                            type="button"
                            className={isOn ? 'is-on' : ''}
                            onClick={() => {
                              setSortMode(opt.id)
                              setOpenMenu(null)
                            }}
                          >
                            <span className="ind-menu__name">{opt.label}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              {/* Year Range dropdown matching site-wide FilterBar .ind-picker */}
              <div ref={rangeWrapRef} className="ind-pos ind-cov-fwrap">
                <button
                  type="button"
                  className={`ind-field ${openMenu === 'range' ? 'is-open' : ''}`}
                  aria-haspopup="dialog"
                  aria-expanded={openMenu === 'range'}
                  onClick={toggleRangeMenu}
                >
                  <Calendar size={15} className="ind-field__icon" aria-hidden="true" />
                  <span className="ind-field__label">بازه</span>
                  <span className="ind-field__value n">{rangeLabel}</span>
                  <ChevronDown size={16} className="ind-field__icon" aria-hidden="true" />
                </button>

                {openMenu === 'range' && (() => {
                  const previewFrom =
                    rangeStep === 'end' && hoverRangeYear != null ? Math.min(yearFrom, hoverRangeYear) : yearFrom
                  const previewTo =
                    rangeStep === 'end' && hoverRangeYear != null ? Math.max(yearFrom, hoverRangeYear) : yearTo
                  return (
                    <div
                      className={`ind-picker ind-cov-ypicker ${rangeAlignStart ? 'is-align-start' : ''}`}
                      role="dialog"
                      aria-label="انتخاب بازه سال"
                    >
                      <div className="ind-picker__head">
                        <div className="ind-picker__presets ind-cov-ypresets" role="group" aria-label="بازه‌های آماده">
                          {RANGE_PRESETS.map((p) => {
                            const isOn = yearFrom === p.from && yearTo === p.to
                            return (
                              <button
                                key={p.label}
                                type="button"
                                title={p.title}
                                className={`ind-chip ${isOn ? 'is-on' : ''}`}
                                onClick={() => {
                                  setYearFrom(p.from)
                                  setYearTo(p.to)
                                  setRangeStep('start')
                                  setHoverRangeYear(null)
                                  setOpenMenu(null)
                                }}
                              >
                                {p.label}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="ind-grid">
                        <div className="ind-cov-ysteps">
                          <button
                            type="button"
                            className={`ind-cov-ystep ${rangeStep === 'start' ? 'is-active' : ''}`}
                            onClick={() => {
                              setRangeStep('start')
                              setHoverRangeYear(null)
                            }}
                          >
                            <span>از سال</span>
                            <b className="n">{faDigits(String(yearFrom))}</b>
                          </button>
                          <ArrowLeft size={13} className="ind-cov-uhead__arrow" aria-hidden="true" />
                          <button
                            type="button"
                            className={`ind-cov-ystep ${rangeStep === 'end' ? 'is-active' : ''}`}
                            onClick={() => {
                              setRangeStep('end')
                              setHoverRangeYear(null)
                            }}
                          >
                            <span>تا سال</span>
                            <b className="n">{faDigits(String(yearTo))}</b>
                          </button>
                        </div>

                        <div
                          className="ind-months ind-cov-ymgrid"
                          onMouseLeave={() => setHoverRangeYear(null)}
                        >
                          {COVERAGE_YEARS.map((y) => {
                            const isEndpoint = y === previewFrom || y === previewTo
                            const isBetween = y > previewFrom && y < previewTo
                            return (
                              <button
                                key={y}
                                type="button"
                                className={`ind-month ind-cov-ymonth n ${isEndpoint ? 'is-on' : ''} ${isBetween ? 'is-between' : ''}`}
                                aria-pressed={isEndpoint}
                                onMouseEnter={() => {
                                  if (rangeStep === 'end') setHoverRangeYear(y)
                                }}
                                onClick={() => {
                                  if (rangeStep === 'start') {
                                    setYearFrom(y)
                                    setYearTo(y)
                                    setRangeStep('end')
                                    setHoverRangeYear(null)
                                  } else {
                                    setYearFrom(Math.min(yearFrom, y))
                                    setYearTo(Math.max(yearFrom, y))
                                    setRangeStep('start')
                                    setHoverRangeYear(null)
                                  }
                                }}
                              >
                                {faDigits(String(y))}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="ind-picker__foot">
                        <span className="ind-picker__key">
                          <span className="n">{faDigits(String(yearFrom))}</span> تا{' '}
                          <span className="n">{faDigits(String(yearTo))}</span> (<span className="n">{fa(visibleYears.length)}</span> سال)
                        </span>
                        <button
                          type="button"
                          className="ind-btn ind-btn--primary ind-btn--sm"
                          onClick={() => {
                            setRangeStep('start')
                            setHoverRangeYear(null)
                            setOpenMenu(null)
                          }}
                        >
                          اعمال
                        </button>
                      </div>
                    </div>
                  )
                })()}
              </div>
            </div>
          </section>

          {view === 'chart' ? (
            /* Unified comparison matrix: gray header card + white symbol row cards */
            <div className="ind-cov-unified">
              <div className="ind-cov-uscroll">
                <div className="ind-cov-utable" role="grid" aria-label="ماتریس یکپارچه پوشش سالانه جدول‌ها">
                  {/* Gray Header Row */}
                  <div className={`ind-cov-uhead ${legendOpen ? 'is-legend-open' : ''}`} role="row">
                    <div className="ind-cov-uhead__sym" role="columnheader">
                      <div className="ind-cov-uhead__symtop">
                        <strong>نماد</strong>
                        <span className="ind-cov-uhead__count n">({fa(filteredUnifiedRows.length)})</span>
                      </div>
                    </div>

                    {COVERAGE_TABLES.map((table) => (
                      <div
                        key={table.id}
                        className="ind-cov-uhead__tbl"
                        style={{ ['--cols' as string]: Math.max(1, visibleYears.length) }}
                        role="columnheader"
                      >
                        <div className="ind-cov-uhead__inner">
                          <span className="ind-cov-uhead__title">{table.label}</span>
                        </div>
                      </div>
                    ))}

                    <div className="ind-cov-uhead__guide" role="columnheader">
                      <div ref={legendRef} className="ind-cov-legendwrap">
                        <button
                          ref={legendBtnRef}
                          type="button"
                          className={`ind-cov-legendbtn ${legendOpen ? 'is-open' : ''}`}
                          aria-expanded={legendOpen}
                          aria-haspopup="dialog"
                          aria-controls="cov-legend-popover"
                          onClick={() => setLegendOpen((v) => !v)}
                        >
                          <Lightbulb size={13} className="ind-cov-legendbtn__icon" aria-hidden="true" />
                          <span>راهنمای رنگ‌ها</span>
                        </button>

                        {legendOpen && (
                          <div
                            id="cov-legend-popover"
                            className="ind-cov-legendpop"
                            role="dialog"
                            aria-label="راهنمای رنگ‌ها و خانه‌های سالانه"
                          >
                            <div className="ind-cov-legendpop__head">
                              <span className="ind-cov-legendpop__title">راهنمای جدول پوشش</span>
                              <button
                                type="button"
                                className="ind-cov-fpop__close"
                                aria-label="بستن راهنما"
                                onClick={() => setLegendOpen(false)}
                              >
                                <X size={14} aria-hidden="true" />
                              </button>
                            </div>

                            <p className="ind-cov-legendpop__note">
                              <Info size={13} className="ind-cov-legendpop__noteicon" aria-hidden="true" />
                              <span>هر مربع یک سال است؛ برای مشاهده جزئیات کلیک کنید.</span>
                            </p>

                            <div className="ind-cov-spectrum__bar" role="group" aria-label="رنگ‌های وضعیت پوشش">
                              {SPECTRUM_STOPS.map((stop) => {
                                const active = hoverStop === stop.id
                                return (
                                  <button
                                    key={stop.id}
                                    type="button"
                                    title={stop.fullLabel}
                                    className={`ind-cov-spectrum__seg ${active ? 'is-hot' : ''}`}
                                    style={{ background: stop.color }}
                                    aria-label={stop.fullLabel}
                                    onMouseEnter={() => setHoverStop(stop.id)}
                                    onMouseLeave={() => setHoverStop(null)}
                                    onFocus={() => setHoverStop(stop.id)}
                                    onBlur={() => setHoverStop(null)}
                                  />
                                )
                              })}
                            </div>

                            <ul className="ind-cov-legendlist">
                              {SPECTRUM_STOPS.map((stop) => {
                                const active = hoverStop === stop.id
                                return (
                                  <li key={stop.id}>
                                    <button
                                      type="button"
                                      className={`ind-cov-legenditem ${active ? 'is-hot' : ''}`}
                                      onMouseEnter={() => setHoverStop(stop.id)}
                                      onMouseLeave={() => setHoverStop(null)}
                                      onFocus={() => setHoverStop(stop.id)}
                                      onBlur={() => setHoverStop(null)}
                                    >
                                      <span
                                        className="ind-cov-swatch ind-cov-swatch--sm"
                                        style={{ background: stop.color }}
                                        aria-hidden="true"
                                      />
                                      <span>{stop.fullLabel}</span>
                                    </button>
                                  </li>
                                )
                              })}
                            </ul>
                          </div>
                        )}
                      </div>
                      <div className="ind-cov-uhead__meta">
                        <span className="ind-cov-uhead__yearhint">هر خانه = ۱ سال</span>
                        <span className="ind-cov-uhead__sep" aria-hidden="true">·</span>
                        <span className="ind-cov-uhead__range">
                          <span className="n">{faDigits(String(visibleYears[0]))}</span>
                          {visibleYears.length > 1 && (
                            <>
                              <ArrowLeft size={11} className="ind-cov-uhead__arrow" aria-hidden="true" />
                              <span className="n">{faDigits(String(visibleYears[visibleYears.length - 1]))}</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Paginated Symbol Row Cards (white background) */}
                  {pagedUnifiedRows.length > 0 ? (
                    <div className="ind-cov-urows">
                      {pagedUnifiedRows.map((row) => {
                        const rowHasSelected = selectedCell?.symbol === row.symbol
                        return (
                          <div
                            key={row.symbol}
                            className={`ind-cov-urow ${rowHasSelected ? 'is-active' : ''}`}
                            role="row"
                          >
                            <div className="ind-cov-urow__sym" role="rowheader" title={row.symbol}>
                              <span className="ind-cov-urow__code">{row.shortName}</span>
                              {row.companyName && <span className="ind-cov-urow__name">{row.companyName}</span>}
                            </div>

                            {COVERAGE_TABLES.map((table) => {
                              const yearCells = row.byTable[table.id]
                              return (
                                <div key={table.id} className="ind-cov-urow__tbl" role="gridcell">
                                  <span className="ind-cov-urow__tblname">{table.label}</span>
                                  <div
                                    className="ind-cov-ustrip"
                                    style={{
                                      gridTemplateColumns: `repeat(${Math.max(1, visibleYears.length)}, var(--cell, 16px))`,
                                    }}
                                  >
                                    {yearCells.map((yc) => {
                                      const key = cellKey(table.id, row.symbol as Symbol, yc.year)
                                      const isSelected = selectedKey === key
                                      const st = COVERAGE_STATUS_MAP[yc.dominantStatus]
                                      const dimmedByLegend = activeStop != null && !activeStop.match(yc)
                                      const dimmedByStatus =
                                        activeStop == null &&
                                        statusFilter !== 'all' &&
                                        yc.statusCounts[statusFilter] <= 0
                                      const dimmed = dimmedByLegend || dimmedByStatus

                                      return (
                                        <div key={yc.year} className="ind-cov-grid__cellwrap">
                                          <button
                                            type="button"
                                            className={`ind-cov-ucell ${isSelected ? 'is-selected' : ''} ${dimmed ? 'is-dim' : ''}`}
                                            style={{ backgroundColor: cellShadeColor(yc) }}
                                            aria-pressed={isSelected}
                                            aria-label={`${table.label}، ${row.shortName}، سال ${faDigits(String(yc.year))}: وضعیت غالب ${st.label} (${fa(yc.extractedCount)} از ${fa(yc.totalMonths)} ماه استخراج شده)`}
                                            onClick={() => toggleYearCell(key)}
                                            onMouseEnter={(e) => setHoveredTip({ key, cell: yc, anchor: e.currentTarget })}
                                            onMouseLeave={() => setHoveredTip((cur) => (cur?.key === key ? null : cur))}
                                            onFocus={(e) => setHoveredTip({ key, cell: yc, anchor: e.currentTarget })}
                                            onBlur={() => setHoveredTip((cur) => (cur?.key === key ? null : cur))}
                                          />
                                        </div>
                                      )
                                    })}
                                  </div>
                                </div>
                              )
                            })}

                            <div className="ind-cov-urow__end" aria-hidden="true" />
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="ind-empty ind-cov-empty ind-cov-empty--sm">
                      <p className="ind-cov-empty__sub">نمادی با فیلترهای انتخاب‌شده پیدا نشد.</p>
                      <button type="button" className="ind-btn ind-btn--sm" onClick={clearAllFilters}>
                        پاک کردن فیلترها
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="ind-cov-upager">
                <TablePager
                  page={curPage}
                  pages={totalPages}
                  size={pageSize}
                  disabled={filteredUnifiedRows.length === 0}
                  onPage={setPage}
                  onSize={(s) => {
                    setPageSize(s)
                    setPage(1)
                  }}
                />
                <p className="ind-tfoot">
                  <span className="n">{fa(filteredUnifiedRows.length)}</span> از{' '}
                  <span className="n">{fa(ALL_DISPLAY_SYMBOLS.length)}</span> نماد · هر مربع = ۱ سال (برای جزئیات ماه‌ها کلیک کنید)
                </p>
              </div>
            </div>
          ) : (
            <CoverageTableView
              rows={filteredUnifiedRows}
              visibleYears={visibleYears}
              statusFilter={statusFilter}
              rangeLabel={rangeLabel}
              onClearFilters={clearAllFilters}
            />
          )}
        </div>
      )}

      {selectedCell &&
        selectedTable &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="ind-cov-ymodal-layer" dir="rtl">
            <div className="ind-cov-ymodal-scrim" aria-hidden="true" onClick={closeYearModal} />
            <div
              className="ind-cov-ymodal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ind-cov-ymodal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <header className="ind-cov-inspector__head">
                <div>
                  <p className="ind-cov-inspector__kicker">
                    <span>{selectedTable.label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedCell.symbol.split(' — ')[0]}</span>
                  </p>
                  <h2 id="ind-cov-ymodal-title" className="ind-cov-inspector__title">
                    سال <span className="n">{faDigits(String(selectedCell.year))}</span>
                  </h2>
                </div>

                <div className="ind-cov-ymodal__actions">
                  <div className="ind-cov-ymodal__nav" role="group" aria-label="جابه‌جایی میان سال‌ها">
                    <button
                      type="button"
                      className="ind-cov-ymodal__step"
                      aria-label="سال قبل"
                      disabled={visibleYears.indexOf(selectedCell.year) <= 0}
                      onClick={() => stepSelectedYear(-1)}
                    >
                      <ChevronRight size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="ind-cov-ymodal__step"
                      aria-label="سال بعد"
                      disabled={visibleYears.indexOf(selectedCell.year) >= visibleYears.length - 1}
                      onClick={() => stepSelectedYear(1)}
                    >
                      <ChevronLeft size={15} aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="ind-dq-close"
                    aria-label="بستن جزئیات سال"
                    onClick={closeYearModal}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </header>

              {/* Colored month tiles showing ONLY the date inside each tile */}
              <div className="ind-cov-mgrid" role="group" aria-label={`ماه‌های سال ${faDigits(String(selectedCell.year))}`}>
                {selectedCell.months.map((m) => {
                  const st = COVERAGE_STATUS_MAP[m.status]
                  const isOn = selectedMonth === m.month
                  return (
                    <button
                      key={m.month}
                      type="button"
                      className={`ind-cov-mtile ${isOn ? 'is-selected' : ''}`}
                      style={{
                        backgroundColor: st.color,
                        color: st.textColor,
                      }}
                      aria-pressed={isOn}
                      aria-label={`${m.monthLabel} — ${st.label}`}
                      onClick={() => setSelectedMonth((cur) => (cur === m.month ? null : m.month))}
                    >
                      <span>{monthOnly(m.month)}</span>
                      {m.failedChecks > 0 && <span className="ind-cov-mtile__dot" aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>

              {/* Detail panel revealed when clicking a month tile */}
              {activeMonthCell ? (
                <div className="ind-cov-mdetail" role="region" aria-label="جزئیات ماه انتخاب‌شده">
                  <div className="ind-cov-mdetail__head">
                    <div className="ind-cov-mdetail__meta">
                      <span>{activeMonthCell.shortName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="n">{faDigits(activeMonthCell.month)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className="ind-cov-mdetail__status"
                        style={{
                          color:
                            activeMonthCell.status === 'extracted'
                              ? 'var(--raw-emerald-700)'
                              : activeMonthCell.status === 'needs_review'
                                ? 'var(--raw-amber-700)'
                                : activeMonthCell.status === 'no_table'
                                  ? 'var(--raw-orange-500)'
                                  : activeMonthCell.status === 'failed'
                                    ? 'var(--raw-red-600)'
                                    : 'var(--color-muted-foreground)',
                        }}
                      >
                        {COVERAGE_STATUS_MAP[activeMonthCell.status].label}
                      </span>
                    </div>

                    <a
                      className="ind-link ind-cov-codal"
                      href={activeMonthCell.codalUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      گزارش کدال
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </div>

                  {activeMonthCell.checkDetail || activeMonthCell.note ? (
                    <div
                      className={`ind-cov-mdetail__box ${
                        activeMonthCell.status === 'needs_review'
                          ? 'is-warn'
                          : activeMonthCell.status === 'failed'
                            ? 'is-danger'
                            : ''
                      }`}
                    >
                      {(activeMonthCell.status === 'needs_review' || activeMonthCell.status === 'failed') && (
                        <AlertTriangle size={15} className="ind-cov-mdetail__warnicon" aria-hidden="true" />
                      )}
                      <p className="ind-cov-mdetail__msg" dir="auto">
                        {activeMonthCell.checkDetail ?? activeMonthCell.note}
                      </p>
                    </div>
                  ) : (
                    <p className="ind-cov-mdetail__note">
                      {activeMonthCell.versionLabel}
                      {activeMonthCell.rowCount != null ? ` · ${fa(activeMonthCell.rowCount)} ردیف استخراج‌شده` : ''}
                    </p>
                  )}

                  {onJumpToTab &&
                    (SYMBOLS as readonly string[]).includes(selectedCell.symbol) &&
                    (activeMonthCell.status === 'extracted' || activeMonthCell.status === 'needs_review') && (
                    <div className="ind-cov-mdetail__foot">
                      <button
                        type="button"
                        className="ind-btn ind-btn--sm ind-cov-jumplink"
                        onClick={() => {
                          const tableId = selectedCell.tableId
                          const symbol = selectedCell.symbol
                          closeYearModal()
                          onJumpToTab(TABLE_TO_TAB[tableId], symbol)
                        }}
                      >
                        <Eye size={14} aria-hidden="true" />
                        مشاهده در داشبورد
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="ind-cov-ymodal__hint">
                  برای مشاهده جزئیات و لینک گزارش کدال، روی یکی از ماه‌ها کلیک کنید.
                </p>
              )}
            </div>
          </div>,
          document.body,
        )}
      {hoveredTip && (
        <YearHoverTip
          cell={hoveredTip.cell}
          anchor={hoveredTip.anchor}
          onDismiss={() => setHoveredTip(null)}
        />
      )}
    </div>
  )
}

function YearHoverTip({
  cell,
  anchor,
  onDismiss,
}: {
  cell: CoverageYearCell
  anchor: HTMLElement
  onDismiss: () => void
}) {
  const tipRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number; placeBelow: boolean } | null>(null)

  useLayoutEffect(() => {
    const update = () => {
      if (!anchor.isConnected) {
        onDismiss()
        return
      }
      const rect = anchor.getBoundingClientRect()
      const tipW = tipRef.current?.offsetWidth || 224
      const tipH = tipRef.current?.offsetHeight || 128
      const idealLeft = rect.left + rect.width / 2 - tipW / 2
      const left = Math.min(Math.max(12, idealLeft), Math.max(12, window.innerWidth - tipW - 12))
      const safeTop = 76
      const fitsAbove = rect.top - tipH - 8 >= safeTop
      const fitsBelow = rect.bottom + tipH + 8 <= window.innerHeight - 12
      const placeBelow = !fitsAbove && (fitsBelow || window.innerHeight - rect.bottom > rect.top - safeTop)
      const top = placeBelow
        ? Math.min(window.innerHeight - tipH - 12, rect.bottom + 8)
        : Math.max(12, rect.top - tipH - 8)
      setPos({ top, left, placeBelow })
    }
    update()
    window.addEventListener('scroll', onDismiss, true)
    window.addEventListener('resize', onDismiss)
    return () => {
      window.removeEventListener('scroll', onDismiss, true)
      window.removeEventListener('resize', onDismiss)
    }
  }, [anchor, cell, onDismiss])

  return createPortal(
    <div
      ref={tipRef}
      dir="rtl"
      className={`ind-cov-tip ${pos?.placeBelow ? 'is-below' : 'is-above'}`}
      role="tooltip"
      style={
        pos
          ? { top: pos.top, left: pos.left }
          : { top: 0, left: 0, visibility: 'hidden' }
      }
    >
      <div className="ind-cov-tip__head">
        <strong>{cell.symbol.split(' — ')[0]}</strong>
        <span className="ind-cov-tip__yr">
          سال <strong className="n">{faDigits(String(cell.year))}</strong>
        </span>
      </div>
      <div className="ind-cov-tip__list">
        {COVERAGE_STATUSES.filter((s) => cell.statusCounts[s.id] > 0).map((s) => {
          const pct = Math.round((cell.statusCounts[s.id] / cell.totalMonths) * 100)
          return (
            <div key={s.id} className="ind-cov-tip__row">
              <span className="ind-cov-tip__name">
                <span className="ind-cov-swatch ind-cov-swatch--sm" style={{ background: s.color }} aria-hidden="true" />
                {s.label}
              </span>
              <strong className="ind-cov-tip__val">
                <span className="n">{fa(cell.statusCounts[s.id])}</span> ماه{' '}
                <span className="ind-cov-tip__pct n">({fa(pct)}٪)</span>
              </strong>
            </div>
          )
        })}
      </div>
      <p className="chart-tip__foot ind-cov-tip__hint">
        <MousePointerClick size={13} aria-hidden="true" /> کلیک برای دیدن ماه‌ها
      </p>
    </div>,
    document.body,
  )
}
