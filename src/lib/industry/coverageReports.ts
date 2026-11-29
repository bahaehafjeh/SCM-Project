import type { CoverageModel, CoverageTableId } from './coverage'
import { COVERAGE_TABLES } from './coverage'
import { MONTH_NAMES, faDigits, monthOf, yearOf } from './months'
import type { Symbol } from './symbols'

export interface ReportVersionRow {
  id: string
  symbol: Symbol
  shortName: string
  month: string
  version: 'نسخه اصلی' | 'اصلاحیه'
  isCurrent: boolean
  statusLabel: 'نسخه جاری' | 'نسخه قبلی'
  publishedAt: string
  title: string
  trackingNo: string
  codalUrl: string
  isMultiVersion: boolean
}

export interface InternalCheckRow {
  id: string
  symbol: Symbol
  shortName: string
  tableId: CoverageTableId
  tableLabel: string
  month: string
  control: string
  rowNum: number | null
  item: string
  column: string
  reported: number | null
  expected: number | null
  diff: number | null
  detail: string
  version: string
  statusLabel: 'نسخه جاری' | 'نسخه قبلی'
  trackingNo: string
  codalUrl: string
}

export interface ContinuityRow {
  id: string
  symbol: Symbol
  shortName: string
  tableId: CoverageTableId
  tableLabel: string
  month: string
  section: string
  item: string
  metric: string
  prevCum: number
  curOpening: number
  diff: number
  trackingNo: string
  curCodalUrl: string
  prevCodalUrl: string
}

export interface UndeclaredAmendmentRow {
  id: string
  symbol: Symbol
  shortName: string
  month: string
  declaredVersion: string
  statusLabel: string
  reportTracking: string
  newerTracking: string
  codalUrl: string
}

export interface CoverageReportsModel {
  versions: ReportVersionRow[]
  checks: InternalCheckRow[]
  continuity: ContinuityRow[]
  undeclared: UndeclaredAmendmentRow[]
  stats: {
    scannedChecks: number
    passedChecks: number
    failedChecks: number
    comparedContinuity: number
    matchedContinuity: number
    diffContinuity: number
    waivedContinuity: number
  }
}

const TABLE_LABEL_MAP = Object.fromEntries(COVERAGE_TABLES.map((t) => [t.id, t.label])) as Record<CoverageTableId, string>

function hashStr(seed: string): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function formatPublishDate(month: string, vIdx: number, seed: string): string {
  const y = yearOf(month)
  const m = monthOf(month)
  const nextM = m === 12 ? 1 : m + 1
  const nextY = m === 12 ? y + 1 : y
  const h = hashStr(seed)
  if (y <= 1396 && vIdx === 0 && h % 3 === 0) return '—'
  const day = 3 + ((h + vIdx * 3) % 18)
  const hour = 8 + ((h >>> 4) % 10)
  const min = (h >>> 8) % 60
  return `${faDigits(String(day))} ${MONTH_NAMES[nextM - 1]} ${faDigits(String(nextY))}، ${faDigits(String(hour))}:${faDigits(String(min).padStart(2, '0'))}`
}

const CHECK_METADATA: Record<
  string,
  {
    control: string
    rowNum: number | null
    item: string
    column: string
    reported: number | null
    expected: number | null
    diff: number | null
    version: string
  }
> = {
  'sales|غگل|1396/07': {
    control: 'first_month_opening',
    rowNum: 12,
    item: '—',
    column: 'first_month_opening',
    reported: null,
    expected: null,
    diff: null,
    version: 'نسخه اصلی',
  },
  'sales|بهپاک|1401/12': {
    control: 'rollforward',
    rowNum: 5,
    item: 'داده‌های ریالی',
    column: 'ytd_sales_qty',
    reported: 12156,
    expected: 9319,
    diff: -2837,
    version: 'اصلاحیه',
  },
  'sales|غبشهر|1400/09': {
    control: 'first_month_opening',
    rowNum: 3,
    item: '—',
    column: 'first_month_opening',
    reported: 0,
    expected: 0,
    diff: null,
    version: 'نسخه اصلی',
  },
  'sales|غبشهر|1399/11': {
    control: 'adjustment',
    rowNum: 4,
    item: 'روغن مایع',
    column: 'restated_amount',
    reported: 4832,
    expected: 632,
    diff: -4200,
    version: 'نسخه اصلی',
  },
  'sales|غبشهر|1403/08': {
    control: 'title_in_items',
    rowNum: null,
    item: '—',
    column: 'adjustment_amount',
    reported: 128558,
    expected: -128558,
    diff: -128558,
    version: 'اصلاحیه',
  },
  'energy|بهپاک|1403/06': {
    control: 'adjustment',
    rowNum: 3,
    item: 'گاز طبیعی',
    column: 'restated_qty',
    reported: 0,
    expected: 36555015,
    diff: -36555015,
    version: 'نسخه جاری',
  },
  'energy|بهپاک|1404/05': {
    control: 'adjustment',
    rowNum: 4,
    item: 'برق',
    column: 'restated_qty',
    reported: 0,
    expected: 281582,
    diff: -281582,
    version: 'نسخه جاری',
  },
  'energy|غبشهر|1402/03': {
    control: 'adjustment',
    rowNum: 5,
    item: 'آب و بخار',
    column: 'restated_amount',
    reported: 0,
    expected: 1163589,
    diff: -1163589,
    version: 'نسخه جاری',
  },
  'purchases|غبشهر|1404/02': {
    control: 'fx_rate_missing',
    rowNum: 6,
    item: 'روغن خام سویا',
    column: 'usd_rate',
    reported: null,
    expected: 69500,
    diff: null,
    version: 'نسخه اصلی',
  },
  'purchases|غبشهر|1404/03': {
    control: 'fx_rate_missing',
    rowNum: 8,
    item: 'دانه سویا وارداتی',
    column: 'usd_amount',
    reported: null,
    expected: 4180,
    diff: null,
    version: 'نسخه اصلی',
  },
  'fx|بهپاک|1404/07': {
    control: 'rollforward',
    rowNum: 2,
    item: 'سایر مصارف ارزی',
    column: 'ytd_fx_use',
    reported: 1420,
    expected: 1385,
    diff: 35,
    version: 'نسخه اصلی',
  },
  'purchases|غگل|1404/11': {
    control: 'title_in_items',
    rowNum: 7,
    item: 'ذرت دامی',
    column: 'item_title',
    reported: null,
    expected: null,
    diff: null,
    version: 'اصلاحیه',
  },
}

const CONTINUITY_SECTIONS: Record<CoverageTableId, string[]> = {
  sales: ['نامشخص', 'فروش داخلی', 'خدمات', 'صادراتی'],
  purchases: ['داخلی', 'وارداتی', '—'],
  energy: ['—', 'تولید و عملیات'],
  fx: ['منابع', 'مصارف', '—'],
}

const CONTINUITY_ITEMS: Record<CoverageTableId, string[]> = {
  sales: ['—', 'روغن مایع آفتابگردان', 'روغن سرخ‌کردنی', 'خدمات آزمایشگاهی و بسته‌بندی'],
  purchases: ['روغن خام سویا', 'روغن پالم', 'دانه سویا', 'پت و بطری'],
  energy: ['گازوئیل', 'برق', 'گاز طبیعی', 'آب و بخار'],
  fx: ['صادرات محصولات', 'واردات مواد اولیه', 'سایر مصارف ارزی'],
}

const CONTINUITY_METRICS: Record<CoverageTableId, string[]> = {
  sales: ['مقدار تولید', 'مقدار فروش', 'مبلغ (میلیون ریال)'],
  purchases: ['مقدار', 'مبلغ (میلیون ریال)'],
  energy: ['مقدار', 'بها'],
  fx: ['مبلغ ارزی (هزار دلار)', 'مبلغ (میلیون ریال)'],
}

/**
 * Derives the 4 report/audit tables displayed under the «گزارش‌ها» tab directly from CoverageModel
 * so row totals and symbol/month records stay consistent with KPI summaries.
 */
export function buildCoverageReportsModel(model: CoverageModel): CoverageReportsModel {
  const salesMatrix = model.tables.find((t) => t.table.id === 'sales')
  const versions: ReportVersionRow[] = []

  if (salesMatrix) {
    for (const row of salesMatrix.rows) {
      for (const yc of row.years) {
        for (const mc of yc.months) {
          if (mc.versions <= 0) continue
          const isMulti = mc.versions > 1
          const baseSerial = 320000 + (hashStr(`ver|${mc.symbol}|${mc.month}`) % 980000)
          for (let v = 0; v < mc.versions; v++) {
            const isCurrent = v === mc.versions - 1
            const serial = String(baseSerial + v * 331)
            versions.push({
              id: `${mc.symbol}|${mc.month}|v${v + 1}`,
              symbol: mc.symbol,
              shortName: mc.shortName,
              month: mc.month,
              version: v === 0 ? 'نسخه اصلی' : 'اصلاحیه',
              isCurrent,
              statusLabel: isCurrent ? 'نسخه جاری' : 'نسخه قبلی',
              publishedAt: formatPublishDate(mc.month, v, `${mc.symbol}|${mc.month}|${v}`),
              title: v === 0 ? 'گزارش فعالیت ماهانه' : 'گزارش فعالیت ماهانه (اصلاحیه)',
              trackingNo: serial,
              codalUrl: `https://www.codal.ir/Reports/Decision.aspx?LetterSerial=${serial}`,
              isMultiVersion: isMulti,
            })
          }
        }
      }
    }
  }

  versions.sort((a, b) => b.month.localeCompare(a.month) || a.shortName.localeCompare(b.shortName, 'fa'))

  const checks: InternalCheckRow[] = []
  const continuity: ContinuityRow[] = []

  for (const tm of model.tables) {
    for (const row of tm.rows) {
      for (const yc of row.years) {
        for (const mc of yc.months) {
          if (mc.failedChecks > 0 && mc.checkDetail) {
            const key = `${mc.tableId}|${mc.shortName}|${mc.month}`
            const meta = CHECK_METADATA[key] ?? {
              control: 'consistency',
              rowNum: 1,
              item: '—',
              column: 'value',
              reported: null,
              expected: null,
              diff: null,
              version: mc.versions > 1 ? 'اصلاحیه' : 'نسخه اصلی',
            }
            const serial = String(320000 + (hashStr(`chk|${key}`) % 750000))
            checks.push({
              id: `chk|${mc.tableId}|${mc.symbol}|${mc.month}`,
              symbol: mc.symbol,
              shortName: mc.shortName,
              tableId: mc.tableId,
              tableLabel: TABLE_LABEL_MAP[mc.tableId],
              month: mc.month,
              control: meta.control,
              rowNum: meta.rowNum,
              item: meta.item,
              column: meta.column,
              reported: meta.reported,
              expected: meta.expected,
              diff: meta.diff,
              detail: mc.checkDetail,
              version: meta.version,
              statusLabel: mc.versions > 1 && meta.version === 'نسخه اصلی' ? 'نسخه قبلی' : 'نسخه جاری',
              trackingNo: serial,
              codalUrl: mc.codalUrl,
            })
          }

          if (mc.discontinuities > 0) {
            const sections = CONTINUITY_SECTIONS[mc.tableId]
            const items = CONTINUITY_ITEMS[mc.tableId]
            const metrics = CONTINUITY_METRICS[mc.tableId]
            for (let d = 0; d < mc.discontinuities; d++) {
              const h = hashStr(`cont|${mc.tableId}|${mc.symbol}|${mc.month}|${d}`)
              const prevCum = 1200 + (h % 4800000)
              const deltaMag = 1 + ((h >>> 5) % 45000)
              const sign = (h & 1) === 0 ? -1 : 1
              const diff = sign * deltaMag
              const curOpening = Math.max(0, prevCum + diff)
              const serial = String(310000 + (h % 890000))
              const prevSerial = String(300000 + ((h >>> 3) % 890000))
              continuity.push({
                id: `cont|${mc.tableId}|${mc.symbol}|${mc.month}|${d}`,
                symbol: mc.symbol,
                shortName: mc.shortName,
                tableId: mc.tableId,
                tableLabel: TABLE_LABEL_MAP[mc.tableId],
                month: mc.month,
                section: sections[h % sections.length],
                item: items[(h >>> 3) % items.length],
                metric: metrics[(h >>> 6) % metrics.length],
                prevCum,
                curOpening,
                diff,
                trackingNo: serial,
                curCodalUrl: `https://www.codal.ir/Reports/Decision.aspx?LetterSerial=${serial}`,
                prevCodalUrl: `https://www.codal.ir/Reports/Decision.aspx?LetterSerial=${prevSerial}`,
              })
            }
          }
        }
      }
    }
  }

  checks.sort((a, b) => b.month.localeCompare(a.month) || a.shortName.localeCompare(b.shortName, 'fa'))
  continuity.sort((a, b) => a.shortName.localeCompare(b.shortName, 'fa') || a.month.localeCompare(b.month))

  const failedChecks = checks.length
  const scannedChecks = 62471
  const diffContinuity = continuity.length
  const comparedContinuity = 17569

  return {
    versions,
    checks,
    continuity,
    undeclared: [],
    stats: {
      scannedChecks,
      passedChecks: scannedChecks - failedChecks,
      failedChecks,
      comparedContinuity,
      matchedContinuity: comparedContinuity - diffContinuity,
      diffContinuity,
      waivedContinuity: 4608,
    },
  }
}
