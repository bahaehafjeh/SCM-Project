import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BarChart3, Globe2 } from '../../components/ui/icons'
import { routeById as routeConfigById } from '../../config/routes'
import { PageHeader } from '../../components/PageHeader'
import { AlertToast } from '../../components/overview/AlertRow'
import { GOODS, MONTHS } from '../../data/routes'
import { RECENT_YEARS, computeTrendsSnapshot } from '../../data/tradeFlows'
import type { CalcBasis, TradeFlow, TradeTimeHorizon } from '../../data/tradeFlows'
import { GOOD_SLUG } from '../../lib/routes/url'
import { HorizonSwitchBar, PerformanceFilterCard, TrendsFilterCard } from './TrendsFilterCard'
import { TrendsMap } from './TrendsMap'
import { TrendsSideCard } from './TrendsSideCard'
import { MonthlyGrowthCard, MonthlyTrendCard } from './TrendsCharts'
import type { MonthlyPoint } from './TrendsCharts'
import { fullMonthFa } from './trendsFormat'
import { TradePerformanceView } from './TradePerformanceView'
import '../../components/ui/chart.css'
import '../../components/overview/overview.css'
import '../../components/overview/alerts-flow.css'
import '../routes/RoutesPage.css'
import './TradeTrendsPage.css'

type TrendsTab = 'commodity' | 'performance'

const SLUG_TO_GOOD = Object.fromEntries(Object.entries(GOOD_SLUG).map(([name, slug]) => [slug, name])) as Record<string, (typeof GOODS)[number]>
const ALL_MONTH_INDICES = MONTHS.map((_, i) => i)
const ALL_YEAR_INDICES = RECENT_YEARS.map((_, i) => i)

/**
 * «تحلیل جریان تجارت» (/trade/trends): Full-bleed world map canvas with frosted-glass
 * editorial overlays for both Commodity Overview and Trade Performance tabs.
 */
export function TradeTrendsPage() {
  const route = routeConfigById('trade-trends')
  const [params, setParams] = useSearchParams()
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 767px)').matches)

  const rawTab = params.get('tab')
  const tab: TrendsTab = rawTab === 'performance' ? 'performance' : 'commodity'
  const view: '2d' | '3d' = params.get('view') === '3d' ? '3d' : '2d'
  const flow: TradeFlow = params.get('flow') === 'export' ? 'export' : 'import'
  const basis: CalcBasis = params.get('basis') === 'weight' ? 'weight' : 'value'
  const horizon: TradeTimeHorizon = params.get('horizon') === '7y' ? '7y' : '12m'
  const selectedCountry = params.get('country') || null
  const showAllPartners = params.get('partners') === 'all'

  const periodMonths = useMemo(() => {
    const raw = params.get('months')
    if (!raw) return ALL_MONTH_INDICES
    const parsed = raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 0 && n < MONTHS.length)
    return parsed.length > 0 ? [parsed[0]] : ALL_MONTH_INDICES
  }, [params])

  const periodYears = useMemo(() => {
    const raw = params.get('years')
    if (!raw) return ALL_YEAR_INDICES
    const parsed = raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 0 && n < RECENT_YEARS.length)
    return parsed.length > 0 ? [parsed[0]] : ALL_YEAR_INDICES
  }, [params])

  const goodsSlugs = useMemo(
    () =>
      (params.get('goods') ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter((slug) => Boolean(SLUG_TO_GOOD[slug]))
        .slice(0, 1),
    [params],
  )
  const selectedGoods = useMemo(() => goodsSlugs.map((slug) => SLUG_TO_GOOD[slug]), [goodsSlugs])

  const patchParams = useCallback(
    (patch: {
      tab?: TrendsTab
      view?: '2d' | '3d'
      flow?: TradeFlow
      basis?: CalcBasis
      horizon?: TradeTimeHorizon
      goods?: string[]
      country?: string | null
      months?: number[]
      years?: number[]
      partners?: boolean
    }) => {
      const next = new URLSearchParams(params)
      const apply = (k: string, v: string | null, def: string | null) => {
        if (v === null || v === def || v === '') next.delete(k)
        else next.set(k, v)
      }
      if ('tab' in patch) apply('tab', patch.tab ?? 'commodity', 'commodity')
      if ('view' in patch) apply('view', patch.view ?? '2d', '2d')
      if ('flow' in patch) apply('flow', patch.flow ?? 'import', 'import')
      if ('basis' in patch) apply('basis', patch.basis ?? 'value', 'value')
      if ('horizon' in patch) apply('horizon', patch.horizon ?? '12m', '12m')
      if ('goods' in patch) apply('goods', (patch.goods ?? []).join(','), '')
      if ('country' in patch) apply('country', patch.country ?? null, null)
      if ('months' in patch) {
        const m = patch.months ?? ALL_MONTH_INDICES
        const val = m.length === 0 || m.length === MONTHS.length ? '' : m.join(',')
        apply('months', val, '')
      }
      if ('years' in patch) {
        const y = patch.years ?? ALL_YEAR_INDICES
        const val = y.length === 0 || y.length === RECENT_YEARS.length ? '' : y.join(',')
        apply('years', val, '')
      }
      if ('partners' in patch) apply('partners', patch.partners ? 'all' : null, null)
      setParams(next.toString(), { replace: true })
    },
    [params, setParams],
  )

  useEffect(() => {
    const b = window.matchMedia('(max-width: 767px)')
    const on = () => setCompact(b.matches)
    b.addEventListener('change', on)
    return () => b.removeEventListener('change', on)
  }, [])

  const snapshot = useMemo(
    () =>
      computeTrendsSnapshot({
        goods: selectedGoods,
        flow,
        basis: tab === 'performance' ? 'value' : basis,
        selectedCountry,
        horizon,
        monthIndices: tab === 'performance' ? periodMonths : undefined,
        yearIndices: tab === 'performance' ? periodYears : undefined,
      }),
    [selectedGoods, flow, basis, selectedCountry, horizon, tab, periodMonths, periodYears],
  )

  const activeCountry = selectedCountry ? snapshot.byIso[selectedCountry] ?? null : null
  const commodityLabel =
    selectedGoods.length === 0 ? 'همه کالاها' : selectedGoods.length === 1 ? selectedGoods[0] : `${selectedGoods[0]} و ${selectedGoods.length - 1} کالای دیگر`
  const scopeLabel = activeCountry ? activeCountry.nameFa : 'همه کشورها'
  const perfCountry = activeCountry ?? snapshot.countries[0]

  const perfPeriods = horizon === '7y' ? RECENT_YEARS : MONTHS
  const perfMonthlySeries = useMemo<MonthlyPoint[]>(() => {
    if (!perfCountry) return []
    return perfPeriods.map((m, i) => ({
      month: m,
      valueUsd: perfCountry.monthlyValueUsd[i],
      weightTonnes: perfCountry.monthlyWeightTonnes[i],
      growthPct: null,
    }))
  }, [perfCountry, perfPeriods])

  return (
    <div className="routes-page trends-page">
      <PageHeader
        title={route.label}
        description={route.description}
        meta={
          <div className="trends-head-actions">
            <HorizonSwitchBar
              value={horizon}
              onChange={(nextHorizon) =>
                patchParams({
                  horizon: nextHorizon,
                  months: ALL_MONTH_INDICES,
                  years: ALL_YEAR_INDICES,
                })
              }
            />
          </div>
        }
      />

      <div className="trends-controls-stack">
        <div className="trends-mode-seg" role="tablist" aria-label="نمای تحلیل جریان تجارت">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'commodity'}
            aria-pressed={tab === 'commodity'}
            className="trends-mode-btn"
            onClick={() => patchParams({ tab: 'commodity' })}
          >
            <Globe2 size={14} aria-hidden="true" />
            نمای کلی تجارت کالاها
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'performance'}
            aria-pressed={tab === 'performance'}
            className="trends-mode-btn"
            onClick={() => patchParams({ tab: 'performance' })}
          >
            <BarChart3 size={14} aria-hidden="true" />
            عملکرد تجارت
          </button>
        </div>
        {tab === 'commodity' ? (
          <TrendsFilterCard
            goods={goodsSlugs}
            flow={flow}
            basis={basis}
            onGoods={(goods) => patchParams({ goods })}
            onFlow={(nextFlow) => patchParams({ flow: nextFlow })}
            onBasis={(nextBasis) => patchParams({ basis: nextBasis })}
            onReset={() => patchParams({ goods: [], flow: 'import', basis: 'value', country: null })}
            compact={compact}
          />
        ) : (
          <PerformanceFilterCard
            countries={snapshot.countries}
            countryIso={perfCountry?.iso3 ?? ''}
            goods={goodsSlugs}
            months={periodMonths}
            years={periodYears}
            flow={flow}
            horizon={horizon}
            showAllPartners={showAllPartners}
            onCountry={(iso3) => patchParams({ country: iso3 })}
            onGoods={(goods) => patchParams({ goods })}
            onMonths={(months) => patchParams({ months })}
            onYears={(years) => patchParams({ years })}
            onFlow={(nextFlow) => patchParams({ flow: nextFlow })}
            onShowAllPartners={(next) => patchParams({ partners: next })}
            onReset={() =>
              patchParams({
                goods: [],
                flow: 'import',
                country: null,
                months: ALL_MONTH_INDICES,
                years: ALL_YEAR_INDICES,
                partners: false,
              })
            }
            compact={compact}
          />
        )}
      </div>

      {tab === 'commodity' ? (
        <TrendsMap
          view={view}
          onView={(nextView) => patchParams({ view: nextView })}
          flow={flow}
          basis={basis}
          horizon={horizon}
          countries={snapshot.countries}
          byIso={snapshot.byIso}
          selectedCountry={activeCountry?.iso3 ?? null}
          onSelectCountry={(iso3) => patchParams({ country: iso3 })}
          side={
            <TrendsSideCard
              countries={snapshot.countries}
              selected={activeCountry}
              flow={flow}
              basis={basis}
              horizon={horizon}
              totalValueUsd={snapshot.globalTotalValueUsd}
              totalWeightTonnes={snapshot.globalTotalWeightTonnes}
              onSelect={(iso3) => patchParams({ country: iso3 })}
              onOpenPerformance={(iso3) => patchParams({ country: iso3, tab: 'performance' })}
            />
          }
          trendCard={
            <MonthlyTrendCard
              series={snapshot.monthlySeries}
              basis={basis}
              flow={flow}
              horizon={horizon}
              commodityLabel={commodityLabel}
              scopeLabel={scopeLabel}
            />
          }
          growthCard={
            <MonthlyGrowthCard
              series={snapshot.monthlySeries}
              basis={basis}
              flow={flow}
              horizon={horizon}
              scopeLabel={scopeLabel}
            />
          }
        />
      ) : (
        perfCountry && (
          <TradePerformanceView
            view={view}
            onView={(nextView) => patchParams({ view: nextView })}
            country={perfCountry}
            byIso={snapshot.byIso}
            flow={flow}
            horizon={horizon}
            commodityLabel={commodityLabel}
            monthlySeries={perfMonthlySeries}
            highlightMonthIndex={
              horizon === '7y'
                ? periodYears.length === 1
                  ? periodYears[0]
                  : null
                : periodMonths.length === 1
                  ? periodMonths[0]
                  : null
            }
            growthCompareLabel={
              horizon === '7y'
                ? periodYears.length === 1 && periodYears[0] > 0
                  ? `نسبت به ${fullMonthFa(RECENT_YEARS[periodYears[0] - 1])}`
                  : 'نسبت به سال قبل'
                : periodMonths.length === 1 && periodMonths[0] > 0
                  ? `نسبت به ${fullMonthFa(MONTHS[periodMonths[0] - 1])}`
                  : periodMonths.length === 1
                    ? 'نسبت به ماه قبل'
                    : 'نسبت به سه‌ماهه قبل'
            }
            showAllPartners={showAllPartners}
            onSelectCountry={(iso3, switchFlow) =>
              patchParams(
                switchFlow || !snapshot.byIso[iso3]
                  ? { country: iso3, flow: flow === 'import' ? 'export' : 'import' }
                  : { country: iso3 },
              )
            }
          />
        )
      )}

      <AlertToast />
    </div>
  )
}
