import { GOODS, MONTHS } from './routes'

export type TradeFlow = 'import' | 'export'
export type CalcBasis = 'value' | 'weight'
export type TradeTimeHorizon = '12m' | '7y'

export const RECENT_YEARS = ['2020', '2021', '2022', '2023', '2024', '2025', '2026'] as const
export type RecentYear = (typeof RECENT_YEARS)[number]

export interface CountryTradeRecord {
  iso3: string
  nameFa: string
  /** Monthly value in USD (or million USD? stored in USD for precision across small & large countries) */
  monthlyValueUsd: (number | null)[]
  /** Monthly weight in tonnes */
  monthlyWeightTonnes: (number | null)[]
  /** Top trade partners for this country & flow */
  partners: {
    iso3: string
    nameFa: string
    sharePct: number
    marketGrowthPct: number
  }[]
}

export interface CountrySummary {
  iso3: string
  nameFa: string
  rank: number
  totalValueUsd: number
  totalWeightTonnes: number
  sharePct: number
  yoyGrowthPct: number | null
  monthlyValueUsd: (number | null)[]
  monthlyWeightTonnes: (number | null)[]
  partners: {
    iso3: string
    nameFa: string
    sharePct: number
    marketGrowthPct: number
  }[]
}

export const COUNTRY_META: Record<string, string> = {
  CHN: 'چین',
  DEU: 'آلمان',
  NLD: 'هلند',
  USA: 'آمریکا',
  BRA: 'برزیل',
  IND: 'هند',
  TUR: 'ترکیه',
  FRA: 'فرانسه',
  GBR: 'بریتانیا',
  ITA: 'ایتالیا',
  ESP: 'اسپانیا',
  RUS: 'روسیه',
  JPN: 'ژاپن',
  KOR: 'کرهٔ جنوبی',
  ARE: 'امارات',
  SAU: 'عربستان',
  IRN: 'ایران',
  IDN: 'اندونزی',
  MYS: 'مالزی',
  VNM: 'ویتنام',
  THA: 'تایلند',
  PAK: 'پاکستان',
  BGD: 'بنگلادش',
  EGY: 'مصر',
  ETH: 'اتیوپی',
  CIV: 'ساحل عاج',
  GHA: 'غنا',
  CMR: 'کامرون',
  NGA: 'نیجریه',
  ECU: 'اکوادور',
  ARG: 'آرژانتین',
  CAN: 'کانادا',
  MEX: 'مکزیک',
  AUS: 'استرالیا',
  ZAF: 'آفریقای جنوبی',
  UKR: 'اوکراین',
  KAZ: 'قزاقستان',
  IRQ: 'عراق',
  OMN: 'عمان',
  QAT: 'قطر',
  DZA: 'الجزایر',
  KWT: 'کویت',
  BGR: 'بلغارستان',
}

interface CommodityProfile {
  /** Base USD per tonne */
  pricePerTonne: number
  /** Global annual scale in billion USD */
  globalBillionUsd: number
  importers: [string, number][]
  exporters: [string, number][]
}

const PROFILES: Record<(typeof GOODS)[number], CommodityProfile> = {
  'دانهٔ کاکائو': {
    pricePerTonne: 4200,
    globalBillionUsd: 18.4,
    importers: [
      ['NLD', 22.4],
      ['DEU', 16.8],
      ['USA', 14.5],
      ['MYS', 10.2],
      ['FRA', 8.1],
      ['GBR', 5.6],
      ['TUR', 4.9],
      ['ITA', 4.4],
      ['ESP', 3.8],
      ['CHN', 3.1],
      ['RUS', 2.4],
      ['BRA', 1.6],
      ['IRN', 0.9],
      ['ETH', 0.000632],
    ],
    exporters: [
      ['CIV', 36.2],
      ['GHA', 18.4],
      ['ECU', 12.1],
      ['CMR', 8.7],
      ['NGA', 6.5],
      ['IDN', 5.2],
      ['BRA', 4.1],
      ['NLD', 3.4],
      ['DEU', 2.6],
      ['MYS', 1.8],
      ['ETH', 0.24],
    ],
  },
  گندم: {
    pricePerTonne: 265,
    globalBillionUsd: 54.2,
    importers: [
      ['EGY', 12.6],
      ['IDN', 10.4],
      ['CHN', 9.8],
      ['TUR', 8.9],
      ['ITA', 7.1],
      ['BRA', 6.4],
      ['IRN', 5.8],
      ['DZA', 5.1],
      ['JPN', 4.7],
      ['KOR', 4.2],
      ['NLD', 3.9],
      ['ESP', 3.4],
      ['ETH', 2.9],
      ['PAK', 2.1],
    ],
    exporters: [
      ['RUS', 24.5],
      ['CAN', 14.2],
      ['USA', 13.6],
      ['AUS', 12.4],
      ['FRA', 10.8],
      ['UKR', 9.1],
      ['ARG', 5.9],
      ['DEU', 4.6],
      ['KAZ', 3.2],
      ['BRA', 1.7],
    ],
  },
  'دانهٔ سویا': {
    pricePerTonne: 480,
    globalBillionUsd: 82.6,
    importers: [
      ['CHN', 58.4],
      ['DEU', 6.2],
      ['MEX', 5.8],
      ['ESP', 4.6],
      ['NLD', 4.3],
      ['JPN', 3.9],
      ['EGY', 3.4],
      ['TUR', 3.1],
      ['IDN', 2.8],
      ['IRN', 2.5],
      ['THA', 2.1],
      ['PAK', 1.6],
    ],
    exporters: [
      ['BRA', 51.8],
      ['USA', 31.4],
      ['ARG', 6.9],
      ['CAN', 4.8],
      ['UKR', 2.4],
      ['NLD', 1.5],
      ['RUS', 1.2],
    ],
  },
  ذرت: {
    pricePerTonne: 235,
    globalBillionUsd: 49.5,
    importers: [
      ['CHN', 16.2],
      ['MEX', 13.4],
      ['JPN', 10.8],
      ['ESP', 8.2],
      ['KOR', 7.9],
      ['VNM', 7.1],
      ['EGY', 6.4],
      ['IRN', 5.9],
      ['NLD', 4.8],
      ['ITA', 4.1],
      ['TUR', 3.3],
      ['SAU', 2.7],
    ],
    exporters: [
      ['USA', 29.8],
      ['BRA', 27.4],
      ['ARG', 16.5],
      ['UKR', 13.2],
      ['FRA', 4.9],
      ['RUS', 3.8],
      ['ZAF', 2.4],
      ['IND', 2.0],
    ],
  },
  برنج: {
    pricePerTonne: 590,
    globalBillionUsd: 33.8,
    importers: [
      ['IDN', 11.4],
      ['CHN', 9.2],
      ['IRQ', 7.8],
      ['SAU', 7.1],
      ['IRN', 6.5],
      ['USA', 5.9],
      ['NGA', 5.1],
      ['ARE', 4.6],
      ['GBR', 3.8],
      ['JPN', 3.2],
      ['FRA', 2.7],
      ['DEU', 2.4],
    ],
    exporters: [
      ['IND', 34.8],
      ['THA', 17.6],
      ['VNM', 15.9],
      ['PAK', 10.4],
      ['USA', 6.8],
      ['CHN', 4.9],
      ['BRA', 3.7],
      ['ITA', 2.9],
    ],
  },
  شکر: {
    pricePerTonne: 520,
    globalBillionUsd: 36.4,
    importers: [
      ['IDN', 13.2],
      ['CHN', 11.6],
      ['USA', 9.4],
      ['IND', 7.2],
      ['ARE', 6.8],
      ['SAU', 5.4],
      ['MYS', 5.1],
      ['KOR', 4.7],
      ['IRN', 4.2],
      ['IRQ', 3.9],
      ['GBR', 3.3],
      ['DEU', 2.9],
    ],
    exporters: [
      ['BRA', 46.2],
      ['IND', 14.5],
      ['THA', 11.8],
      ['FRA', 5.4],
      ['AUS', 5.1],
      ['MEX', 4.3],
      ['DEU', 3.6],
      ['ARE', 2.9],
    ],
  },
  قهوه: {
    pricePerTonne: 4850,
    globalBillionUsd: 41.2,
    importers: [
      ['USA', 21.4],
      ['DEU', 15.8],
      ['ITA', 9.6],
      ['FRA', 8.4],
      ['JPN', 7.1],
      ['NLD', 5.9],
      ['ESP', 5.2],
      ['GBR', 4.8],
      ['CAN', 4.4],
      ['KOR', 4.1],
      ['CHN', 3.6],
      ['RUS', 2.8],
    ],
    exporters: [
      ['BRA', 29.4],
      ['VNM', 14.8],
      ['DEU', 9.6],
      ['ETH', 7.9],
      ['IDN', 6.4],
      ['IND', 5.1],
      ['ITA', 4.8],
      ['NLD', 3.9],
    ],
  },
  'روغن پالم': {
    pricePerTonne: 920,
    globalBillionUsd: 46.8,
    importers: [
      ['IND', 22.8],
      ['CHN', 16.4],
      ['PAK', 8.9],
      ['NLD', 7.4],
      ['ESP', 5.6],
      ['USA', 5.1],
      ['ITA', 4.8],
      ['BGD', 4.5],
      ['EGY', 4.1],
      ['TUR', 3.6],
      ['DEU', 3.3],
      ['IRN', 2.9],
    ],
    exporters: [
      ['IDN', 52.4],
      ['MYS', 33.8],
      ['NLD', 4.2],
      ['DEU', 2.3],
      ['THA', 2.1],
      ['BRA', 1.4],
    ],
  },
  'کود نیتروژنه': {
    pricePerTonne: 380,
    globalBillionUsd: 39.1,
    importers: [
      ['BRA', 18.6],
      ['IND', 15.2],
      ['USA', 12.8],
      ['FRA', 6.9],
      ['TUR', 5.8],
      ['AUS', 5.1],
      ['THA', 4.6],
      ['CAN', 4.2],
      ['DEU', 3.9],
      ['MEX', 3.4],
      ['GBR', 3.1],
      ['ETH', 2.2],
    ],
    exporters: [
      ['RUS', 22.4],
      ['CHN', 16.8],
      ['QAT', 11.4],
      ['SAU', 10.6],
      ['IRN', 8.9],
      ['OMN', 6.8],
      ['NLD', 5.4],
      ['ARE', 4.7],
      ['USA', 4.3],
      ['EGY', 3.9],
    ],
  },
  'نفت خام': {
    pricePerTonne: 580,
    globalBillionUsd: 1240,
    importers: [
      ['CHN', 26.8],
      ['USA', 14.2],
      ['IND', 13.6],
      ['JPN', 7.4],
      ['KOR', 7.1],
      ['DEU', 5.8],
      ['NLD', 5.3],
      ['ITA', 4.4],
      ['ESP', 4.1],
      ['FRA', 3.9],
      ['THA', 3.1],
      ['GBR', 2.8],
    ],
    exporters: [
      ['SAU', 21.4],
      ['RUS', 14.8],
      ['IRQ', 10.9],
      ['USA', 10.4],
      ['ARE', 9.6],
      ['CAN', 8.9],
      ['BRA', 4.8],
      ['KWT', 4.6],
      ['NGA', 4.1],
      ['IRN', 3.9],
      ['KAZ', 3.4],
    ],
  },
  'گاز نفتی': {
    pricePerTonne: 640,
    globalBillionUsd: 148,
    importers: [
      ['CHN', 24.1],
      ['JPN', 16.8],
      ['IND', 14.2],
      ['KOR', 10.6],
      ['IDN', 6.4],
      ['TUR', 4.8],
      ['MEX', 4.2],
      ['NLD', 3.6],
      ['DEU', 3.1],
      ['EGY', 2.8],
      ['BRA', 2.4],
    ],
    exporters: [
      ['USA', 31.6],
      ['ARE', 15.8],
      ['QAT', 14.2],
      ['SAU', 11.4],
      ['RUS', 6.8],
      ['IRN', 5.9],
      ['AUS', 4.7],
      ['CAN', 4.2],
      ['KWT', 3.6],
    ],
  },
  'سنگ آهن': {
    pricePerTonne: 112,
    globalBillionUsd: 162,
    importers: [
      ['CHN', 68.4],
      ['JPN', 8.2],
      ['KOR', 6.4],
      ['DEU', 3.9],
      ['NLD', 2.4],
      ['TUR', 1.9],
      ['FRA', 1.6],
      ['GBR', 1.4],
      ['IND', 1.2],
    ],
    exporters: [
      ['AUS', 49.2],
      ['BRA', 25.8],
      ['ZAF', 5.6],
      ['CAN', 5.1],
      ['IND', 4.4],
      ['UKR', 3.6],
      ['RUS', 2.9],
      ['IRN', 1.8],
    ],
  },
  'سنگ مس': {
    pricePerTonne: 2450,
    globalBillionUsd: 94.5,
    importers: [
      ['CHN', 54.2],
      ['JPN', 13.8],
      ['KOR', 7.6],
      ['DEU', 5.9],
      ['IND', 4.8],
      ['ESP', 3.6],
      ['BRA', 2.9],
      ['CAN', 2.1],
      ['BGR', 1.8],
    ],
    exporters: [
      ['BRA', 14.8],
      ['AUS', 12.6],
      ['CAN', 11.2],
      ['IDN', 10.4],
      ['USA', 9.6],
      ['MEX', 8.4],
      ['RUS', 6.8],
      ['KAZ', 5.9],
      ['IRN', 4.2],
    ],
  },
  'زغال‌سنگ': {
    pricePerTonne: 145,
    globalBillionUsd: 175,
    importers: [
      ['CHN', 24.6],
      ['IND', 18.4],
      ['JPN', 16.2],
      ['KOR', 10.8],
      ['DEU', 4.6],
      ['TUR', 4.2],
      ['VNM', 3.9],
      ['NLD', 3.4],
      ['BRA', 2.9],
      ['PAK', 2.4],
    ],
    exporters: [
      ['IDN', 28.4],
      ['AUS', 26.8],
      ['RUS', 16.2],
      ['USA', 9.4],
      ['ZAF', 7.1],
      ['CAN', 5.8],
      ['KAZ', 3.2],
      ['CHN', 1.9],
    ],
  },
}

function hashCode(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Deterministic seasonal + micro-country series over the 12 MONTHS */
function buildSeries(
  seedKey: string,
  annualUsd: number,
  pricePerTonne: number,
  sparse = false,
): { monthlyValueUsd: (number | null)[]; monthlyWeightTonnes: (number | null)[] } {
  const h = hashCode(seedKey)
  const monthlyValueUsd: (number | null)[] = []
  const monthlyWeightTonnes: (number | null)[] = []
  const weights: number[] = []

  for (let i = 0; i < MONTHS.length; i++) {
    // Sparse profile for tiny countries (like Ethiopia cocoa imports in Image 3: active around Nov-Dec / Jan)
    if (sparse) {
      if (i === 7) weights.push(0.36)
      else if (i === 8) weights.push(0.64)
      else weights.push(0)
    } else {
      const phase = ((h % 12) + i) * 0.52
      const trend = 1 + ((i - 5.5) * (((h >> 4) % 9) - 3)) * 0.012
      const wave = 1 + Math.sin(phase) * 0.14 + Math.cos(phase * 1.7) * 0.06
      const lastFactor = i === MONTHS.length - 1 ? 0.88 : 1
      weights.push(Math.max(0.25, trend * wave * lastFactor))
    }
  }

  const sumW = weights.reduce((a, b) => a + b, 0) || 1
  for (let i = 0; i < MONTHS.length; i++) {
    if (weights[i] === 0) {
      monthlyValueUsd.push(null)
      monthlyWeightTonnes.push(null)
    } else {
      const v = (annualUsd * weights[i]) / sumW
      const priceJitter = 1 + (((h >> (i % 8)) % 11) - 5) * 0.012
      const tonnes = v / (pricePerTonne * priceJitter)
      monthlyValueUsd.push(Math.round(v * 100) / 100)
      monthlyWeightTonnes.push(Math.round(tonnes * 100) / 100)
    }
  }
  return { monthlyValueUsd, monthlyWeightTonnes }
}

/** Deterministic 7-year Gregorian series over RECENT_YEARS (2020–2026) */
function buildAnnualSeries(
  seedKey: string,
  baseAnnualUsd: number,
  pricePerTonne: number,
  sparse = false,
): { monthlyValueUsd: (number | null)[]; monthlyWeightTonnes: (number | null)[] } {
  const h = hashCode(`${seedKey}-7y`)
  const monthlyValueUsd: (number | null)[] = []
  const monthlyWeightTonnes: (number | null)[] = []

  // Macro cycle anchors across 2020..2026 (2020 dip, 2021-2022 surge, 2023-2026 stabilization)
  const macroCycle = [0.78, 0.91, 1.06, 0.99, 0.96, 1.02, 1.0]
  const slopeBias = (((h >> 5) % 9) - 4) * 0.018

  for (let i = 0; i < RECENT_YEARS.length; i++) {
    if (sparse && (i === 0 || i === 2 || i === 4)) {
      monthlyValueUsd.push(null)
      monthlyWeightTonnes.push(null)
      continue
    }
    const wave = 1 + Math.sin(((h % 7) + i) * 0.85) * 0.08
    const trend = 1 + (i - 3) * slopeBias
    const yearScale = Math.max(0.45, macroCycle[i] * trend * wave * (sparse ? 0.65 : 1))
    const v = baseAnnualUsd * yearScale
    const priceJitter = 1 + (((h >> (i % 7)) % 13) - 6) * 0.015
    const tonnes = v / (pricePerTonne * priceJitter)
    monthlyValueUsd.push(Math.round(v * 100) / 100)
    monthlyWeightTonnes.push(Math.round(tonnes * 100) / 100)
  }

  return { monthlyValueUsd, monthlyWeightTonnes }
}

const PARTNER_FALLBACK: [string, number][] = [
  ['CHN', 24],
  ['DEU', 19],
  ['NLD', 15],
  ['USA', 14],
  ['TUR', 11],
  ['ARE', 9],
  ['IND', 8],
  ['BRA', 7],
  ['FRA', 6],
  ['ITA', 5.5],
  ['GBR', 5],
  ['JPN', 4.5],
  ['KOR', 4],
  ['ESP', 3.5],
  ['SAU', 3],
]

function buildPartners(
  iso3: string,
  flow: TradeFlow,
  counterparts: [string, number][],
  seed: string,
): CountryTradeRecord['partners'] {
  const seen = new Set<string>([iso3])
  const combined: [string, number][] = []

  for (const [c, w] of counterparts) {
    if (!COUNTRY_META[c] || seen.has(c)) continue
    seen.add(c)
    combined.push([c, w])
    if (combined.length >= 12) break
  }

  const minPrev = combined.length ? combined[combined.length - 1][1] : 16
  let tailScale = 0.72
  for (const [c] of PARTNER_FALLBACK) {
    if (combined.length >= 12) break
    if (!COUNTRY_META[c] || seen.has(c)) continue
    seen.add(c)
    combined.push([c, Math.max(1.2, minPrev * tailScale)])
    tailScale *= 0.82
  }

  const raw = combined.map(([c, w], idx) => {
    const h = hashCode(`${seed}-${c}-${idx}`)
    return {
      iso3: c,
      nameFa: COUNTRY_META[c] ?? c,
      w: w * (0.85 + ((h % 30) / 100)),
      marketGrowthPct: Math.round(((((h >> 3) % 280) - 70) / 10) * 10) / 10,
    }
  })
  const sum = raw.reduce((a, b) => a + b.w, 0) || 1
  return raw
    .map((p) => ({
      iso3: p.iso3,
      nameFa: p.nameFa,
      sharePct: Math.round((p.w / sum) * 1000) / 10,
      marketGrowthPct: flow === 'export' ? p.marketGrowthPct : Math.round((p.marketGrowthPct * 0.85) * 10) / 10,
    }))
    .sort((a, b) => b.sharePct - a.sharePct)
}

export interface TrendsSnapshot {
  countries: CountrySummary[]
  byIso: Record<string, CountrySummary>
  globalTotalValueUsd: number
  globalTotalWeightTonnes: number
  monthlySeries: {
    month: string
    valueUsd: number | null
    weightTonnes: number | null
    growthPct: number | null
  }[]
}

/**
 * Computes all country shares, Top 10 ranking, selected country stats, period series,
 * and period-over-period % growth for the active commodity filter, flow, basis, horizon, period indices, and optional selected country.
 */
export function computeTrendsSnapshot(opts: {
  goods: (typeof GOODS)[number][]
  flow: TradeFlow
  basis: CalcBasis
  selectedCountry: string | null
  horizon?: TradeTimeHorizon
  monthIndices?: number[]
  yearIndices?: number[]
}): TrendsSnapshot {
  const horizon: TradeTimeHorizon = opts.horizon ?? '12m'
  const periods: readonly string[] = horizon === '7y' ? RECENT_YEARS : MONTHS
  const rawIndices = horizon === '7y' ? opts.yearIndices : opts.monthIndices

  const activeGoods = opts.goods.length ? opts.goods : [...GOODS]
  const activePeriodIndices =
    rawIndices && rawIndices.length > 0
      ? [...new Set(rawIndices)].filter((i) => i >= 0 && i < periods.length).sort((a, b) => a - b)
      : periods.map((_, i) => i)
  const effectivePeriods = activePeriodIndices.length > 0 ? activePeriodIndices : periods.map((_, i) => i)
  const isFullHorizon = effectivePeriods.length === periods.length
  const periodRatio = horizon === '7y' ? effectivePeriods.length : effectivePeriods.length / periods.length

  const acc = new Map<
    string,
    {
      monthlyValueUsd: (number | null)[]
      monthlyWeightTonnes: (number | null)[]
      partners: CountryTradeRecord['partners']
    }
  >()

  let globalTotalValueUsd = 0
  let globalTotalWeightTonnes = 0

  for (const good of activeGoods) {
    const prof = PROFILES[good]
    const list = opts.flow === 'import' ? prof.importers : prof.exporters
    const counterparts = opts.flow === 'import' ? prof.exporters : prof.importers
    const goodUsd = prof.globalBillionUsd * 1e9

    for (const [iso, share] of list) {
      if (!COUNTRY_META[iso]) continue
      const countryUsd = (goodUsd * share) / 100
      const sparse = share < 0.01
      const { monthlyValueUsd, monthlyWeightTonnes } =
        horizon === '7y'
          ? buildAnnualSeries(`${good}-${opts.flow}-${iso}`, countryUsd, prof.pricePerTonne, sparse)
          : buildSeries(`${good}-${opts.flow}-${iso}`, countryUsd, prof.pricePerTonne, sparse)
      const prev = acc.get(iso) ?? {
        monthlyValueUsd: periods.map(() => null),
        monthlyWeightTonnes: periods.map(() => null),
        partners: buildPartners(
          iso,
          opts.flow,
          counterparts,
          horizon === '7y' ? `${good}-${opts.flow}-${iso}-7y` : `${good}-${opts.flow}-${iso}`,
        ),
      }
      for (let i = 0; i < periods.length; i++) {
        const mv = monthlyValueUsd[i]
        const mw = monthlyWeightTonnes[i]
        if (mv !== null) prev.monthlyValueUsd[i] = (prev.monthlyValueUsd[i] ?? 0) + mv
        if (mw !== null) prev.monthlyWeightTonnes[i] = (prev.monthlyWeightTonnes[i] ?? 0) + mw
      }
      acc.set(iso, prev)
    }
    globalTotalValueUsd += goodUsd * periodRatio
    globalTotalWeightTonnes += (goodUsd / prof.pricePerTonne) * periodRatio
  }

  // Reconcile global total to at least sum of tracked countries across active periods
  const sumTrackedVal = [...acc.values()].reduce(
    (s, r) => s + effectivePeriods.reduce((a, idx) => a + (r.monthlyValueUsd[idx] ?? 0), 0),
    0,
  )
  const sumTrackedWt = [...acc.values()].reduce(
    (s, r) => s + effectivePeriods.reduce((a, idx) => a + (r.monthlyWeightTonnes[idx] ?? 0), 0),
    0,
  )
  globalTotalValueUsd = Math.max(globalTotalValueUsd, sumTrackedVal)
  globalTotalWeightTonnes = Math.max(globalTotalWeightTonnes, sumTrackedWt)

  const rawList = [...acc.entries()].map(([iso3, data]) => {
    const totalValueUsd = effectivePeriods.reduce((a, idx) => a + (data.monthlyValueUsd[idx] ?? 0), 0)
    const totalWeightTonnes = effectivePeriods.reduce((a, idx) => a + (data.monthlyWeightTonnes[idx] ?? 0), 0)
    const sharePct =
      opts.basis === 'value'
        ? globalTotalValueUsd > 0
          ? (totalValueUsd / globalTotalValueUsd) * 100
          : 0
        : globalTotalWeightTonnes > 0
          ? (totalWeightTonnes / globalTotalWeightTonnes) * 100
          : 0

    // Growth rate: full horizon or selected period vs prior period
    const vals = opts.basis === 'value' ? data.monthlyValueUsd : data.monthlyWeightTonnes
    let yoyGrowthPct: number | null = null
    if (isFullHorizon) {
      const lastFull = horizon === '7y' ? vals[periods.length - 1] : vals[periods.length - 2]
      const prevBase = horizon === '7y' ? vals[periods.length - 2] : (vals[periods.length - 5] ?? vals[0])
      if (lastFull && prevBase && prevBase > 0) {
        yoyGrowthPct = Math.round(((lastFull - prevBase) / prevBase) * 1000) / 10
      }
    } else if (effectivePeriods.length >= 2) {
      const nonNull = effectivePeriods.map((idx) => vals[idx]).filter((v): v is number => v !== null && v > 0)
      if (nonNull.length >= 2) {
        const firstVal = nonNull[0]
        const lastVal = nonNull[nonNull.length - 1]
        yoyGrowthPct = Math.round(((lastVal - firstVal) / firstVal) * 1000) / 10
      }
    } else if (effectivePeriods.length === 1) {
      const idx = effectivePeriods[0]
      const curr = vals[idx]
      const prev = idx > 0 ? vals[idx - 1] : null
      if (curr !== null && prev !== null && prev > 0) {
        yoyGrowthPct = Math.round(((curr - prev) / prev) * 1000) / 10
      }
    }

    return {
      iso3,
      nameFa: COUNTRY_META[iso3] ?? iso3,
      totalValueUsd,
      totalWeightTonnes,
      sharePct,
      yoyGrowthPct,
      monthlyValueUsd: data.monthlyValueUsd,
      monthlyWeightTonnes: data.monthlyWeightTonnes,
      partners: data.partners,
    }
  })

  rawList.sort((a, b) => (opts.basis === 'value' ? b.totalValueUsd - a.totalValueUsd : b.totalWeightTonnes - a.totalWeightTonnes))

  const countries: CountrySummary[] = rawList.map((c, idx) => ({
    ...c,
    // Keep Ethiopia's illustrative rank realistic when cocoa imports are viewed closely
    rank: c.iso3 === 'ETH' && opts.goods.length === 1 && opts.goods[0] === 'دانهٔ کاکائو' && opts.flow === 'import' ? 96 : idx + 1,
  }))

  const byIso = Object.fromEntries(countries.map((c) => [c.iso3, c]))

  // Period series for either the selected country or the whole world across active periods
  const target = opts.selectedCountry && byIso[opts.selectedCountry] ? byIso[opts.selectedCountry] : null
  const monthlySeries = effectivePeriods.map((i) => {
    const month = periods[i]
    let valueUsd: number | null = null
    let weightTonnes: number | null = null

    if (target) {
      valueUsd = target.monthlyValueUsd[i]
      weightTonnes = target.monthlyWeightTonnes[i]
    } else {
      let sumV = 0
      let sumW = 0
      let hasAny = false
      for (const c of countries) {
        if (c.monthlyValueUsd[i] !== null) {
          sumV += c.monthlyValueUsd[i]!
          hasAny = true
        }
        if (c.monthlyWeightTonnes[i] !== null) {
          sumW += c.monthlyWeightTonnes[i]!
        }
      }
      valueUsd = hasAny ? sumV : null
      weightTonnes = hasAny ? sumW : null
    }

    return { month, valueUsd, weightTonnes, growthPct: null as number | null }
  })

  for (let i = 1; i < monthlySeries.length; i++) {
    const curr = opts.basis === 'value' ? monthlySeries[i].valueUsd : monthlySeries[i].weightTonnes
    const prev = opts.basis === 'value' ? monthlySeries[i - 1].valueUsd : monthlySeries[i - 1].weightTonnes
    if (curr !== null && prev !== null && prev > 0) {
      monthlySeries[i].growthPct = Math.round(((curr - prev) / prev) * 1000) / 10
    }
  }

  return {
    countries,
    byIso,
    globalTotalValueUsd,
    globalTotalWeightTonnes,
    monthlySeries,
  }
}
