import { useCallback, useEffect, useMemo, useState } from 'react'
import { routeById } from '../../config/routes'
import { PageHeader } from '../../components/PageHeader'
import {
  buildComparisonSeries,
  productsForMetric,
} from '../../data/productionCompare'
import type {
  ProductionMetricId,
  TimeRangePresetId,
} from '../../data/productionCompare'
import { CompareFilterBar } from './CompareFilterBar'
import { ProductionCompareChart } from './ProductionCompareChart'
import { ProductionYoYHeatmap } from './ProductionYoYHeatmap'
import '../../components/ui/chart.css'
import '../../components/overview/overview.css'
import '../routes/RoutesPage.css'
import '../industry/IndustryPage.css'
import './ComparePage.css'

const DEFAULT_COUNTRY = 'IRN'
const DEFAULT_METRIC: ProductionMetricId = 'production'
const DEFAULT_RANGE: TimeRangePresetId = '20y'

/**
 * «مقایسه تولید محصولات» (/trade/compare): built strictly with the design system's
 * .ind-page, .ind-filter, Select, Panel, .ind-chips/.ind-schip, LineChart, and .ind-nav.
 */
export function ProductComparePage() {
  const route = routeById('trade-compare')
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 767px)').matches)

  const [countryIso, setCountryIso] = useState<string>(DEFAULT_COUNTRY)
  const [metric, setMetric] = useState<ProductionMetricId>(DEFAULT_METRIC)
  const [rangeId, setRangeId] = useState<TimeRangePresetId>(DEFAULT_RANGE)

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    productsForMetric(DEFAULT_METRIC).map((p) => p.id),
  )

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const onChange = () => setCompact(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const { rows, yoyRows, prevByYear, products, country, metricMeta, rangeMeta } = useMemo(
    () => buildComparisonSeries(countryIso, metric, rangeId),
    [countryIso, metric, rangeId],
  )

  const handleMetricChange = useCallback((nextMetric: ProductionMetricId) => {
    setMetric(nextMetric)
    setSelectedIds(productsForMetric(nextMetric).map((p) => p.id))
  }, [])

  const handleToggleProduct = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }, [])

  const handleSelectAll = useCallback(() => {
    setSelectedIds(products.map((p) => p.id))
  }, [products])

  const handleClearAll = useCallback(() => {
    setSelectedIds([])
  }, [])

  const handleReset = useCallback(() => {
    setCountryIso(DEFAULT_COUNTRY)
    setMetric(DEFAULT_METRIC)
    setRangeId(DEFAULT_RANGE)
    setSelectedIds(productsForMetric(DEFAULT_METRIC).map((p) => p.id))
  }, [])

  const isDirty =
    countryIso !== DEFAULT_COUNTRY ||
    metric !== DEFAULT_METRIC ||
    rangeId !== DEFAULT_RANGE

  return (
    <div className="ind-page cmp-page">
      <PageHeader title={route.label} description={route.description} />

      <CompareFilterBar
        countryIso={countryIso}
        metric={metric}
        rangeId={rangeId}
        onCountry={setCountryIso}
        onMetric={handleMetricChange}
        onRange={setRangeId}
        onReset={handleReset}
        isDirty={isDirty}
        compact={compact}
      />

      <ProductionCompareChart
        rows={rows}
        products={products}
        selectedIds={selectedIds}
        onToggleProduct={handleToggleProduct}
        onSelectAll={handleSelectAll}
        onClearAll={handleClearAll}
        country={country}
        metricMeta={metricMeta}
        rangeMeta={rangeMeta}
      />

      <ProductionYoYHeatmap
        rows={rows}
        yoyRows={yoyRows}
        prevByYear={prevByYear}
        products={products}
        selectedIds={selectedIds}
        country={country}
        metricMeta={metricMeta}
      />
    </div>
  )
}
