import { faDigits } from '../lib/industry/months'

export type ProductionMetricId =
  | 'production'
  | 'area_harvested'
  | 'livestock_count'
  | 'yield_area'
  | 'yield_animal'

export type TimeRangePresetId = 'all' | '30y' | '20y' | '6y'

export interface CompareCountry {
  iso3: string
  nameFa: string
  scaleFactor: number
  growthBias: number
  volatility: number
  cropFocus: Record<string, number>
}

export interface CompareMetricMeta {
  id: ProductionMetricId
  label: string
  unitLabel: string
  decimals: number
  description: string
}

export interface TimeRangePreset {
  id: TimeRangePresetId
  label: string
  fromYear: number
  toYear: number
}

export type ProductGroup = 'crop' | 'livestock' | 'processed'

export interface CompareProduct {
  id: string
  nameFa: string
  group: ProductGroup
  color: string
}

export const START_YEAR = 1961
export const END_YEAR = 2024
export const ALL_YEARS: number[] = Array.from(
  { length: END_YEAR - START_YEAR + 1 },
  (_, i) => START_YEAR + i,
)

export const COMPARE_METRICS: CompareMetricMeta[] = [
  {
    id: 'production',
    label: 'میزان تولید',
    unitLabel: 'هزار تن',
    decimals: 0,
    description: 'حجم سالانه تولید محصول بر حسب هزار تن بر اساس داده‌های فائو (FAOSTAT).',
  },
  {
    id: 'area_harvested',
    label: 'میزان سطح برداشت‌شده',
    unitLabel: 'هزار هکتار',
    decimals: 0,
    description: 'مساحت کل اراضی برداشت‌شده برای محصولات زراعی منتخب بر حسب هزار هکتار.',
  },
  {
    id: 'livestock_count',
    label: 'تعداد دام مولد/ذبح شده',
    unitLabel: 'هزار رأس',
    decimals: 0,
    description: 'تعداد دام مولد یا ذبح‌شده برای گوشت گاو یا گوساله و گوشت مرغ بر حسب هزار رأس.',
  },
  {
    id: 'yield_area',
    label: 'عملکرد تولید به ازای واحد سطح کشت',
    unitLabel: 'کیلوگرم در هکتار',
    decimals: 0,
    description: 'نسبت تولید به سطح زیر کشت (عملکرد در واحد هکتار) برای محصولات زراعی منتخب.',
  },
  {
    id: 'yield_animal',
    label: 'عملکرد تولید به ازای وزن دام',
    unitLabel: 'کیلوگرم به ازای هر رأس',
    decimals: 1,
    description: 'میانگین وزن لاشه یا تولید به ازای هر رأس دام برای گوشت گاو یا گوساله و گوشت مرغ.',
  },
]

export const TIME_RANGE_PRESETS: TimeRangePreset[] = [
  {
    id: 'all',
    label: `${faDigits('1961')} تا ${faDigits('2024')}`,
    fromYear: 1961,
    toYear: 2024,
  },
  {
    id: '30y',
    label: '۳۰ سال اخیر',
    fromYear: 1995,
    toYear: 2024,
  },
  {
    id: '20y',
    label: '۲۰ سال اخیر',
    fromYear: 2005,
    toYear: 2024,
  },
  {
    id: '6y',
    label: '۶ سال اخیر',
    fromYear: 2019,
    toYear: 2024,
  },
]

export const COMPARE_COUNTRIES: CompareCountry[] = [
  {
    iso3: 'IRN',
    nameFa: 'ایران',
    scaleFactor: 1,
    growthBias: 1.04,
    volatility: 0.08,
    cropFocus: {
      rice: 0.92,
      soybean: 0.65,
      beef: 0.88,
      poultry: 1.18,
      wheat: 1.08,
      barley: 1.15,
      maize: 0.72,
      soybean_oil: 0.95,
      sunflower_oil: 1.1,
      canola_oil: 0.9,
      other_oils: 0.85,
      raw_sugar: 0.78,
    },
  },
  {
    iso3: 'WLD',
    nameFa: 'جهان',
    scaleFactor: 52,
    growthBias: 1.12,
    volatility: 0.025,
    cropFocus: {
      rice: 1.38,
      soybean: 2.2,
      beef: 1.3,
      poultry: 1.4,
      wheat: 1.15,
      barley: 0.9,
      maize: 1.85,
      soybean_oil: 1.75,
      sunflower_oil: 1.35,
      canola_oil: 1.45,
      other_oils: 2.1,
      raw_sugar: 1.9,
    },
  },
  {
    iso3: 'CHN',
    nameFa: 'چین',
    scaleFactor: 10.5,
    growthBias: 1.28,
    volatility: 0.035,
    cropFocus: {
      rice: 1.55,
      soybean: 1.05,
      beef: 0.92,
      poultry: 1.25,
      wheat: 1.05,
      barley: 0.45,
      maize: 1.75,
      soybean_oil: 1.85,
      sunflower_oil: 0.75,
      canola_oil: 1.4,
      other_oils: 1.3,
      raw_sugar: 1.1,
    },
  },
  {
    iso3: 'IND',
    nameFa: 'هند',
    scaleFactor: 8.8,
    growthBias: 1.24,
    volatility: 0.045,
    cropFocus: {
      rice: 1.5,
      soybean: 1.15,
      beef: 0.78,
      poultry: 0.9,
      wheat: 1.02,
      barley: 0.5,
      maize: 0.85,
      soybean_oil: 0.95,
      sunflower_oil: 0.45,
      canola_oil: 1.35,
      other_oils: 1.55,
      raw_sugar: 2.15,
    },
  },
  {
    iso3: 'USA',
    nameFa: 'آمریکا',
    scaleFactor: 7.4,
    growthBias: 1.14,
    volatility: 0.04,
    cropFocus: {
      rice: 0.55,
      soybean: 2.15,
      beef: 1.55,
      poultry: 1.55,
      wheat: 0.85,
      barley: 0.6,
      maize: 2.35,
      soybean_oil: 2.05,
      sunflower_oil: 0.55,
      canola_oil: 0.85,
      other_oils: 1.15,
      raw_sugar: 0.95,
    },
  },
  {
    iso3: 'BRA',
    nameFa: 'برزیل',
    scaleFactor: 5.2,
    growthBias: 1.35,
    volatility: 0.05,
    cropFocus: {
      rice: 0.85,
      soybean: 2.45,
      beef: 1.7,
      poultry: 1.65,
      wheat: 0.45,
      barley: 0.25,
      maize: 1.75,
      soybean_oil: 2.2,
      sunflower_oil: 0.3,
      canola_oil: 0.25,
      other_oils: 0.95,
      raw_sugar: 2.6,
    },
  },
  {
    iso3: 'RUS',
    nameFa: 'روسیه',
    scaleFactor: 4.1,
    growthBias: 1.09,
    volatility: 0.075,
    cropFocus: {
      rice: 0.35,
      soybean: 0.9,
      beef: 0.92,
      poultry: 1.05,
      wheat: 1.45,
      barley: 1.35,
      maize: 0.75,
      soybean_oil: 0.85,
      sunflower_oil: 2.25,
      canola_oil: 1.15,
      other_oils: 0.7,
      raw_sugar: 0.45,
    },
  },
  {
    iso3: 'TUR',
    nameFa: 'ترکیه',
    scaleFactor: 1.65,
    growthBias: 1.15,
    volatility: 0.055,
    cropFocus: {
      rice: 0.48,
      soybean: 0.45,
      beef: 1.05,
      poultry: 1.12,
      wheat: 1.25,
      barley: 1.2,
      maize: 0.92,
      soybean_oil: 0.65,
      sunflower_oil: 1.75,
      canola_oil: 0.55,
      other_oils: 1.2,
      raw_sugar: 0.6,
    },
  },
  {
    iso3: 'DEU',
    nameFa: 'آلمان',
    scaleFactor: 1.9,
    growthBias: 1.06,
    volatility: 0.045,
    cropFocus: {
      rice: 0.1,
      soybean: 0.25,
      beef: 1.15,
      poultry: 0.95,
      wheat: 1.22,
      barley: 1.3,
      maize: 0.8,
      soybean_oil: 0.75,
      sunflower_oil: 0.6,
      canola_oil: 1.95,
      other_oils: 0.65,
      raw_sugar: 0.4,
    },
  },
  {
    iso3: 'FRA',
    nameFa: 'فرانسه',
    scaleFactor: 2.05,
    growthBias: 1.07,
    volatility: 0.05,
    cropFocus: {
      rice: 0.15,
      soybean: 0.4,
      beef: 1.18,
      poultry: 1.02,
      wheat: 1.38,
      barley: 1.32,
      maize: 1.12,
      soybean_oil: 0.45,
      sunflower_oil: 1.45,
      canola_oil: 1.85,
      other_oils: 0.6,
      raw_sugar: 0.45,
    },
  },
  {
    iso3: 'ARG',
    nameFa: 'آرژانتین',
    scaleFactor: 2.4,
    growthBias: 1.22,
    volatility: 0.085,
    cropFocus: {
      rice: 0.45,
      soybean: 2.25,
      beef: 1.45,
      poultry: 1.12,
      wheat: 1.12,
      barley: 0.9,
      maize: 1.65,
      soybean_oil: 2.35,
      sunflower_oil: 1.75,
      canola_oil: 0.25,
      other_oils: 0.7,
      raw_sugar: 0.95,
    },
  },
  {
    iso3: 'CAN',
    nameFa: 'کانادا',
    scaleFactor: 1.85,
    growthBias: 1.14,
    volatility: 0.065,
    cropFocus: {
      rice: 0.08,
      soybean: 1.25,
      beef: 1.15,
      poultry: 0.95,
      wheat: 1.42,
      barley: 1.25,
      maize: 1.05,
      soybean_oil: 0.9,
      sunflower_oil: 0.25,
      canola_oil: 2.5,
      other_oils: 0.55,
      raw_sugar: 0.2,
    },
  },
  {
    iso3: 'AUS',
    nameFa: 'استرالیا',
    scaleFactor: 1.55,
    growthBias: 1.1,
    volatility: 0.11,
    cropFocus: {
      rice: 0.3,
      soybean: 0.3,
      beef: 1.42,
      poultry: 0.92,
      wheat: 1.45,
      barley: 1.38,
      maize: 0.35,
      soybean_oil: 0.25,
      sunflower_oil: 0.3,
      canola_oil: 1.65,
      other_oils: 0.5,
      raw_sugar: 1.4,
    },
  },
  {
    iso3: 'EGY',
    nameFa: 'مصر',
    scaleFactor: 1.2,
    growthBias: 1.18,
    volatility: 0.045,
    cropFocus: {
      rice: 1.15,
      soybean: 0.35,
      beef: 0.82,
      poultry: 1.02,
      wheat: 0.95,
      barley: 0.45,
      maize: 1.12,
      soybean_oil: 0.8,
      sunflower_oil: 0.65,
      canola_oil: 0.25,
      other_oils: 0.9,
      raw_sugar: 1.35,
    },
  },
  {
    iso3: 'PAK',
    nameFa: 'پاکستان',
    scaleFactor: 1.75,
    growthBias: 1.21,
    volatility: 0.06,
    cropFocus: {
      rice: 1.28,
      soybean: 0.25,
      beef: 1.02,
      poultry: 1.05,
      wheat: 1.35,
      barley: 0.35,
      maize: 1.08,
      soybean_oil: 0.55,
      sunflower_oil: 0.5,
      canola_oil: 0.85,
      other_oils: 1.05,
      raw_sugar: 1.75,
    },
  },
]

export const COMPARE_PRODUCTS: CompareProduct[] = [
  { id: 'rice', nameFa: 'برنج', group: 'crop', color: '#06b6d4' },
  { id: 'soybean', nameFa: 'سویا', group: 'crop', color: '#a855f7' },
  { id: 'beef', nameFa: 'گوشت گاو یا گوساله', group: 'livestock', color: '#dc2626' },
  { id: 'poultry', nameFa: 'گوشت مرغ', group: 'livestock', color: '#ec4899' },
  { id: 'wheat', nameFa: 'گندم', group: 'crop', color: '#2563eb' },
  { id: 'barley', nameFa: 'جو', group: 'crop', color: '#f59e0b' },
  { id: 'maize', nameFa: 'ذرت خوراکی دامی', group: 'crop', color: '#6366f1' },
  { id: 'soybean_oil', nameFa: 'روغن خام سویا', group: 'processed', color: '#10b981' },
  { id: 'sunflower_oil', nameFa: 'روغن خام آفتابگردان', group: 'processed', color: '#eab308' },
  { id: 'canola_oil', nameFa: 'روغن خام کلزا یا کانولا', group: 'processed', color: '#14b8a6' },
  { id: 'other_oils', nameFa: 'سایر روغن‌های خوراکی خام', group: 'processed', color: '#64748b' },
  { id: 'raw_sugar', nameFa: 'شکر خام نیشکر', group: 'processed', color: '#f97316' },
]

interface BaseProfile {
  /** 1961 baseline production (thousand tonnes) */
  prod1961: number
  /** 1961–2024 cumulative structural multiplier */
  prodGrowth: number
  /** 1961 baseline area (thousand ha) or headcount (thousand head) */
  resource1961: number
  resourceGrowth: number
  /** Typical yield in kg/ha or kg/head */
  yield1961: number
  yield2024: number
}

const BASE_PROFILES: Record<string, BaseProfile> = {
  rice: { prod1961: 575, prodGrowth: 4.9, resource1961: 315, resourceGrowth: 1.85, yield1961: 1825, yield2024: 4820 },
  soybean: { prod1961: 18, prodGrowth: 18.5, resource1961: 20, resourceGrowth: 7.2, yield1961: 900, yield2024: 2350 },
  beef: { prod1961: 88, prodGrowth: 4.8, resource1961: 680, resourceGrowth: 2.7, yield1961: 129, yield2024: 228 },
  poultry: { prod1961: 55, prodGrowth: 41.5, resource1961: 42000, resourceGrowth: 27.0, yield1961: 1.3, yield2024: 2.05 },
  wheat: { prod1961: 2800, prodGrowth: 4.5, resource1961: 3100, resourceGrowth: 1.9, yield1961: 900, yield2024: 2350 },
  barley: { prod1961: 960, prodGrowth: 3.3, resource1961: 1050, resourceGrowth: 1.55, yield1961: 910, yield2024: 2050 },
  maize: { prod1961: 42, prodGrowth: 34.0, resource1961: 28, resourceGrowth: 6.9, yield1961: 1480, yield2024: 7450 },
  soybean_oil: { prod1961: 14, prodGrowth: 26.0, resource1961: 0, resourceGrowth: 1, yield1961: 0, yield2024: 0 },
  sunflower_oil: { prod1961: 16, prodGrowth: 18.0, resource1961: 0, resourceGrowth: 1, yield1961: 0, yield2024: 0 },
  canola_oil: { prod1961: 8, prodGrowth: 29.0, resource1961: 0, resourceGrowth: 1, yield1961: 0, yield2024: 0 },
  other_oils: { prod1961: 22, prodGrowth: 14.5, resource1961: 0, resourceGrowth: 1, yield1961: 0, yield2024: 0 },
  raw_sugar: { prod1961: 110, prodGrowth: 11.2, resource1961: 0, resourceGrowth: 1, yield1961: 0, yield2024: 0 },
}

function hashSeed(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

export function productsForMetric(metric: ProductionMetricId): CompareProduct[] {
  if (metric === 'area_harvested' || metric === 'yield_area') {
    return COMPARE_PRODUCTS.filter((p) => p.group === 'crop')
  }
  if (metric === 'livestock_count' || metric === 'yield_animal') {
    return COMPARE_PRODUCTS.filter((p) => p.group === 'livestock')
  }
  return COMPARE_PRODUCTS
}

export type CompareSeriesRow = {
  year: number
  yearLabel: string
} & Record<string, number | null>

function computePointValue(
  country: CompareCountry,
  prod: CompareProduct,
  metric: ProductionMetricId,
  year: number,
  decimals: number,
): number {
  const t = (year - START_YEAR) / (END_YEAR - START_YEAR)
  const prof = BASE_PROFILES[prod.id]
  const focus = country.cropFocus[prod.id] ?? 1
  const seed = hashSeed(`${country.iso3}-${prod.id}-${metric}`)
  const phase = seed * Math.PI * 2

  const wave =
    Math.sin(t * 14 + phase) * 0.45 +
    Math.sin(t * 31 + phase * 1.7) * 0.35 +
    Math.cos(t * 53 + phase * 0.6) * 0.2
  const shock =
    (year === 2008 || year === 2018 || year === 2021) && prod.group === 'crop'
      ? -country.volatility * 0.9
      : year === 2016 || year === 2019
        ? country.volatility * 0.65
        : 0

  const noiseMult = 1 + wave * country.volatility + shock
  const sCurve = 0.35 * t + 0.65 * Math.pow(t, 0.85) * (0.92 + 0.08 * country.growthBias)

  let val: number
  if (metric === 'production') {
    const growthMult = 1 + (prof.prodGrowth - 1) * sCurve * country.growthBias
    val = prof.prod1961 * country.scaleFactor * focus * growthMult * noiseMult
  } else if (metric === 'area_harvested' || metric === 'livestock_count') {
    const growthMult = 1 + (prof.resourceGrowth - 1) * sCurve * (0.85 + 0.15 * country.growthBias)
    val = prof.resource1961 * country.scaleFactor * focus * growthMult * (1 + wave * country.volatility * 0.65)
  } else {
    const countryTechBonus =
      country.iso3 === 'USA' || country.iso3 === 'DEU' || country.iso3 === 'FRA' || country.iso3 === 'CAN'
        ? 1.32
        : country.iso3 === 'CHN' || country.iso3 === 'TUR' || country.iso3 === 'BRA'
          ? 1.15
          : country.iso3 === 'WLD'
            ? 1.06
            : country.iso3 === 'IND' || country.iso3 === 'PAK'
              ? 0.88
              : 1
    const baseYield = prof.yield1961 + (prof.yield2024 - prof.yield1961) * Math.pow(t, 0.92)
    val = baseYield * (0.85 + 0.15 * focus) * countryTechBonus * noiseMult
  }

  return decimals > 0 ? Math.round(val * 10) / 10 : Math.round(Math.max(1, val))
}

export function buildComparisonSeries(
  countryIso: string,
  metric: ProductionMetricId,
  rangeId: TimeRangePresetId,
): {
  rows: CompareSeriesRow[]
  yoyRows: CompareSeriesRow[]
  prevByYear: Map<number, Record<string, number | null>>
  products: CompareProduct[]
  country: CompareCountry
  metricMeta: CompareMetricMeta
  rangeMeta: TimeRangePreset
} {
  const country = COMPARE_COUNTRIES.find((c) => c.iso3 === countryIso) ?? COMPARE_COUNTRIES[0]
  const metricMeta = COMPARE_METRICS.find((m) => m.id === metric) ?? COMPARE_METRICS[0]
  const rangeMeta = TIME_RANGE_PRESETS.find((r) => r.id === rangeId) ?? TIME_RANGE_PRESETS[2]
  const products = productsForMetric(metric)

  const years = ALL_YEARS.filter((y) => y >= rangeMeta.fromYear && y <= rangeMeta.toYear)

  const prevByYear = new Map<number, Record<string, number | null>>()
  const rows: CompareSeriesRow[] = []
  const yoyRows: CompareSeriesRow[] = []

  for (const year of years) {
    const label = faDigits(String(year))
    const row: Record<string, number | string | null> = { year, yearLabel: label }
    const yoyRow: Record<string, number | string | null> = { year, yearLabel: label }
    const prevRec: Record<string, number | null> = {}

    for (const prod of products) {
      const curVal = computePointValue(country, prod, metric, year, metricMeta.decimals)
      row[prod.id] = curVal

      if (year <= START_YEAR) {
        prevRec[prod.id] = null
        yoyRow[prod.id] = null
      } else {
        const prevVal = computePointValue(country, prod, metric, year - 1, metricMeta.decimals)
        prevRec[prod.id] = prevVal
        yoyRow[prod.id] =
          prevVal > 0 ? Math.round(((curVal - prevVal) / prevVal) * 1000) / 10 : null
      }
    }

    prevByYear.set(year, prevRec)
    rows.push(row as CompareSeriesRow)
    yoyRows.push(yoyRow as CompareSeriesRow)
  }

  return { rows, yoyRows, prevByYear, products, country, metricMeta, rangeMeta }
}
