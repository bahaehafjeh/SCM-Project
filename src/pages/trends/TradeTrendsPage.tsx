import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BarChart3, Columns2, Globe2, Layers, PanelBottom } from 'lucide-react'
import { routeById as routeConfigById } from '../../config/routes'
import { PageHeader } from '../../components/PageHeader'
import { AlertToast } from '../../components/overview/AlertRow'
import { GOODS, MONTHS } from '../../data/routes'
import { computeTrendsSnapshot } from '../../data/tradeFlows'
import type { CalcBasis, TradeFlow } from '../../data/tradeFlows'
import { GOOD_SLUG } from '../../lib/routes/url'
import { PerformanceFilterCard, TrendsFilterCard } from './TrendsFilterCard'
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

type TrendsTab = 'commodity' | 'overview-alt' | 'overview-stack' | 'overview-dock' | 'performance'

const SLUG_TO_GOOD = Object.fromEntries(Object.entries(GOOD_SLUG).map(([name, slug]) => [slug, name])) as Record<string, (typeof GOODS)[number]>
const ALL_MONTH_INDICES = MONTHS.map((_, i) => i)

/**
 * «تحلیل جریان تجارت» (/trade/trends): Full-bleed world map canvas with frosted-glass
 * editorial overlays for both Commodity Overview and Trade Performance tabs.
 */
export function TradeTrendsPage() {
  const route = routeConfigById('trade-trends')
  const [params, setParams] = useSearchParams()
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 767px)').matches)

  const rawTab = params.get('tab')
  const tab: TrendsTab =
    rawTab === 'performance'
      ? 'performance'
      : rawTab === 'overview-alt'
        ? 'overview-alt'
        : rawTab === 'overview-stack'
          ? 'overview-stack'
          : rawTab === 'overview-dock'
            ? 'overview-dock'
            : 'commodity'
  const view: '2d' | '3d' = params.get('view') === '3d' ? '3d' : '2d'
  const flow: TradeFlow = params.get('flow') === 'export' ? 'export' : 'import'
  const basis: CalcBasis = params.get('basis') === 'weight' ? 'weight' : 'value'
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
      goods?: string[]
      country?: string | null
      months?: number[]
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
      if ('goods' in patch) apply('goods', (patch.goods ?? []).join(','), '')
      if ('country' in patch) apply('country', patch.country ?? null, null)
      if ('months' in patch) {
        const m = patch.months ?? ALL_MONTH_INDICES
        const val = m.length === 0 || m.length === MONTHS.length ? '' : m.join(',')
        apply('months', val, '')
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
        monthIndices: tab === 'performance' ? periodMonths : undefined,
      }),
    [selectedGoods, flow, basis, selectedCountry, tab, periodMonths],
  )

  const activeCountry = selectedCountry ? snapshot.byIso[selectedCountry] ?? null : null
  const commodityLabel =
    selectedGoods.length === 0 ? 'همه کالاها' : selectedGoods.length === 1 ? selectedGoods[0] : `${selectedGoods[0]} و ${selectedGoods.length - 1} کالای دیگر`
  const scopeLabel = activeCountry ? activeCountry.nameFa : 'همه کشورها'
  const perfCountry = activeCountry ?? snapshot.countries[0]

  const perfMonthlySeries = useMemo<MonthlyPoint[]>(() => {
    if (!perfCountry) return []
    return MONTHS.map((m, i) => ({
      month: m,
      valueUsd: perfCountry.monthlyValueUsd[i],
      weightTonnes: perfCountry.monthlyWeightTonnes[i],
      growthPct: null,
    }))
  }, [perfCountry])

  return (
    <div className="routes-page trends-page">
      <PageHeader
        title={route.label}
        description={route.description}
        meta={
          <div className="trends-head-actions">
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
                aria-selected={tab === 'overview-alt'}
                aria-pressed={tab === 'overview-alt'}
                className="trends-mode-btn"
                onClick={() => patchParams({ tab: 'overview-alt' })}
              >
                <Columns2 size={14} aria-hidden="true" />
                نمای کلی · چیدمان افقی
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'overview-stack'}
                aria-pressed={tab === 'overview-stack'}
                className="trends-mode-btn"
                onClick={() => patchParams({ tab: 'overview-stack' })}
              >
                <Layers size={14} aria-hidden="true" />
                نمای کلی · بازشو زیر کارت
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'overview-dock'}
                aria-pressed={tab === 'overview-dock'}
                className="trends-mode-btn"
                onClick={() => patchParams({ tab: 'overview-dock' })}
              >
                <PanelBottom size={14} aria-hidden="true" />
                نمای کلی · کشویی پایین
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
          </div>
        }
      />

      {tab === 'commodity' || tab === 'overview-alt' || tab === 'overview-stack' || tab === 'overview-dock' ? (
        <TrendsFilterCard
          goods={goodsSlugs}
          flow={flow}
          basis={basis}
          onGoods={(goods) => patchParams({ goods })}
          onFlow={(nextFlow) => patchParams({ flow: nextFlow })}
          onBasis={(nextBasis) => patchParams({ basis: nextBasis })}
          onReset={() => patchParams({ goods: [], flow: 'import', basis: 'value', country: null })}
          compact={compact}
          basisVariant={tab === 'overview-alt' || tab === 'overview-stack' || tab === 'overview-dock' ? 'tabs' : 'switch'}
        />
      ) : (
        <PerformanceFilterCard
          countries={snapshot.countries}
          countryIso={perfCountry?.iso3 ?? ''}
          goods={goodsSlugs}
          months={periodMonths}
          flow={flow}
          showAllPartners={showAllPartners}
          onCountry={(iso3) => patchParams({ country: iso3 })}
          onGoods={(goods) => patchParams({ goods })}
          onMonths={(months) => patchParams({ months })}
          onFlow={(nextFlow) => patchParams({ flow: nextFlow })}
          onShowAllPartners={(next) => patchParams({ partners: next })}
          onReset={() => patchParams({ goods: [], flow: 'import', country: null, months: ALL_MONTH_INDICES, partners: false })}
          compact={compact}
        />
      )}

      {tab === 'commodity' || tab === 'overview-alt' || tab === 'overview-stack' || tab === 'overview-dock' ? (() => {
        const trendNode = (
          <MonthlyTrendCard
            series={snapshot.monthlySeries}
            basis={basis}
            flow={flow}
            commodityLabel={commodityLabel}
            scopeLabel={scopeLabel}
          />
        )
        const growthNode = (
          <MonthlyGrowthCard
            series={snapshot.monthlySeries}
            basis={basis}
            flow={flow}
            scopeLabel={scopeLabel}
          />
        )
        return (
          <TrendsMap
            view={view}
            onView={(nextView) => patchParams({ view: nextView })}
            flow={flow}
            basis={basis}
            countries={snapshot.countries}
            byIso={snapshot.byIso}
            selectedCountry={activeCountry?.iso3 ?? null}
            onSelectCountry={(iso3) => patchParams({ country: iso3 })}
            layoutMode={
              tab === 'overview-alt'
                ? 'top-charts'
                : tab === 'overview-stack'
                  ? 'side-stack'
                  : tab === 'overview-dock'
                    ? 'bottom-dock'
                    : 'default'
            }
            side={
              <TrendsSideCard
                countries={snapshot.countries}
                selected={activeCountry}
                flow={flow}
                basis={basis}
                totalValueUsd={snapshot.globalTotalValueUsd}
                totalWeightTonnes={snapshot.globalTotalWeightTonnes}
                onSelect={(iso3) => patchParams({ country: iso3 })}
                onOpenPerformance={(iso3) => patchParams({ country: iso3, tab: 'performance' })}
              />
            }
            bottom={
              <>
                {trendNode}
                {growthNode}
              </>
            }
            trendCard={trendNode}
            growthCard={growthNode}
          />
        )
      })() : (
        perfCountry && (
          <TradePerformanceView
            view={view}
            onView={(nextView) => patchParams({ view: nextView })}
            country={perfCountry}
            byIso={snapshot.byIso}
            flow={flow}
            commodityLabel={commodityLabel}
            monthlySeries={perfMonthlySeries}
            highlightMonthIndex={periodMonths.length === 1 ? periodMonths[0] : null}
            growthCompareLabel={
              periodMonths.length === 1 && periodMonths[0] > 0
                ? `نسبت به ${fullMonthFa(MONTHS[periodMonths[0] - 1])}`
                : periodMonths.length === 1
                  ? 'نسبت به ماه قبل'
                  : 'نسبت به سه‌ماهه قبل'
            }
            showAllPartners={showAllPartners}
            onSelectCountry={(iso3) => patchParams({ country: iso3 })}
          />
        )
      )}

      <AlertToast />
    </div>
  )
}
