import { useEffect, useMemo, useRef, useState } from 'react'
import { Inbox } from 'lucide-react'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { Panel } from '../../components/overview/Panel'
import { ChartContainer, ChartTooltip } from '../../components/ui/chart'
import { balancedAxis, fa } from '../../lib/industry/format'
import { faDigits } from '../../lib/industry/months'
import type {
  CompareCountry,
  CompareMetricMeta,
  CompareProduct,
  CompareSeriesRow,
  TimeRangePreset,
} from '../../data/productionCompare'
import { Tip } from '../industry/parts'
import { useWheelZoom } from '../industry/useWheelZoom'
import { YearRangeNavigator } from './YearRangeNavigator'

const H = 380
const M = { top: 14, right: 12, bottom: 4, left: 4 }
const Y_AXIS_WIDTH = 64

export function ProductionCompareChart({
  rows,
  products,
  selectedIds,
  onToggleProduct,
  onSelectAll,
  onClearAll,
  country,
  metricMeta,
  rangeMeta,
}: {
  rows: CompareSeriesRow[]
  products: CompareProduct[]
  selectedIds: string[]
  onToggleProduct: (id: string) => void
  onSelectAll: () => void
  onClearAll: () => void
  country: CompareCountry
  metricMeta: CompareMetricMeta
  rangeMeta: TimeRangePreset
}) {
  const shown = useMemo(
    () => products.filter((p) => selectedIds.includes(p.id)),
    [products, selectedIds],
  )

  const allSelected = products.length > 0 && shown.length === products.length
  const noneSelected = shown.length === 0

  const showNav = rows.length > 8
  const [win, setWin] = useState<[number, number] | null>(null)

  useEffect(() => {
    setWin(null)
  }, [rangeMeta.id, country.iso3, metricMeta.id])

  const defaultWin: [number, number] = showNav
    ? [Math.max(0, rows.length - 16), rows.length - 1]
    : [0, Math.max(0, rows.length - 1)]

  const view: [number, number] =
    showNav && win && win[1] < rows.length && win[0] >= 0 ? win : defaultWin

  const visibleRows = useMemo(
    () => (showNav ? rows.slice(view[0], view[1] + 1) : rows),
    [showNav, rows, view],
  )

  const zoomEl = useRef<HTMLDivElement>(null)
  useWheelZoom(
    zoomEl,
    showNav ? rows.length : 0,
    view,
    setWin,
    { left: M.left + Y_AXIS_WIDTH, right: M.right },
  )

  const navValues = useMemo(
    () =>
      rows.map((r) => {
        if (!shown.length) return null
        const vals = shown
          .map((p) => r[p.id] as number | null)
          .filter((v): v is number => v != null && Number.isFinite(v))
        if (!vals.length) return null
        return metricMeta.id.startsWith('yield')
          ? vals.reduce((acc, v) => acc + v, 0) / vals.length
          : vals.reduce((acc, v) => acc + v, 0)
      }),
    [rows, shown, metricMeta.id],
  )

  const balAxis = useMemo(() => {
    let maxVal = 0
    for (const r of visibleRows) {
      for (const p of shown) {
        const v = r[p.id]
        if (typeof v === 'number' && v > maxVal) maxVal = v
      }
    }
    return balancedAxis(Math.max(maxVal * 1.08, 1), 8)
  }, [visibleRows, shown])

  const rawByYear = useMemo(
    () => new Map(visibleRows.map((r) => [r.yearLabel, r])),
    [visibleRows],
  )

  const plotRows = useMemo(
    () =>
      visibleRows.map((r) => {
        const mapped: CompareSeriesRow = { ...r }
        for (const p of shown) {
          const val = r[p.id]
          mapped[p.id] = typeof val === 'number' ? balAxis.toPlot(val) : null
        }
        return mapped
      }),
    [visibleRows, shown, balAxis],
  )

  const formatTick = (v: number) => {
    const idx = balAxis.plotTicks.findIndex((t) => Math.abs(t - v) < 1e-6)
    const raw = idx >= 0 ? balAxis.ticks[idx] : v * v
    const dec =
      raw > 0 && raw < 10 && Math.abs(raw - Math.round(raw)) > 1e-4
        ? Math.abs(raw * 10 - Math.round(raw * 10)) > 1e-4
          ? 2
          : 1
        : 0
    return fa(raw, dec)
  }

  const years = useMemo(() => rows.map((r) => r.year), [rows])

  const actions = (
    <div className="cmp-actions" role="group" aria-label="انتخاب سریع محصولات">
      <button
        type="button"
        className="ind-btn ind-btn--sm ind-btn--soft"
        disabled={allSelected}
        onClick={onSelectAll}
      >
        انتخاب همه
      </button>
      <button
        type="button"
        className="ind-btn ind-btn--sm"
        disabled={noneSelected}
        onClick={onClearAll}
      >
        حذف همه
      </button>
    </div>
  )

  return (
    <Panel
      title="روند مقایسه تولید محصولات"
      subtitle={`${country.nameFa} · ${metricMeta.label} (${metricMeta.unitLabel}) · ${rangeMeta.label}`}
      guide={metricMeta.description}
      actions={actions}
      className="ind-card"
    >
      <div className="ind-chips cmp-chips" role="group" aria-label="محصولات">
        {products.map((p) => {
          const on = selectedIds.includes(p.id)
          return (
            <button
              key={p.id}
              type="button"
              className={`ind-schip ${on ? 'is-on' : ''}`}
              style={on ? { borderColor: `color-mix(in srgb, ${p.color} 40%, transparent)` } : undefined}
              aria-pressed={on}
              onClick={() => onToggleProduct(p.id)}
            >
              <span className="ind-schip__dot" style={{ background: p.color }} aria-hidden="true" />
              {p.nameFa}
            </button>
          )
        })}
      </div>

      {noneSelected ? (
        <div className="ov-state cmp-empty">
          <Inbox size={22} aria-hidden="true" />
          <p>هیچ محصولی انتخاب نشده است.</p>
          <button type="button" className="ind-btn ind-btn--sm" onClick={onSelectAll}>
            انتخاب همه
          </button>
        </div>
      ) : (
        <>
          <div ref={zoomEl} onDoubleClick={() => showNav && setWin([0, rows.length - 1])}>
            <ChartContainer
              config={Object.fromEntries(shown.map((p) => [p.id, { label: p.nameFa, color: p.color }]))}
              className="ind-chart"
              style={{ height: H }}
              role="img"
              aria-label={`روند ${metricMeta.label}، ${country.nameFa}، ${rangeMeta.label}`}
            >
              <LineChart data={plotRows} margin={M}>
                <CartesianGrid vertical={false} strokeDasharray="2 4" />
                <XAxis
                  dataKey="yearLabel"
                  interval="equidistantPreserveStart"
                  minTickGap={24}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--color-border)' }}
                  tickMargin={8}
                />
                <YAxis
                  domain={[0, balAxis.plotMax]}
                  ticks={balAxis.plotTicks}
                  padding={{ bottom: 12 }}
                  tickFormatter={formatTick}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--color-border)' }}
                  width={Y_AXIS_WIDTH}
                />
                <ChartTooltip
                  content={({ active, label, payload }) => {
                    const rawRow = label != null ? rawByYear.get(String(label)) : undefined
                    const items = (payload ?? [])
                      .filter((item) => item.value != null)
                      .map((item) => {
                        const id = String(item.dataKey)
                        const prod = products.find((p) => p.id === id)
                        const rawVal = rawRow?.[id]
                        const numVal = typeof rawVal === 'number' ? rawVal : Number(item.value) ** 2
                        return {
                          key: id,
                          name: prod?.nameFa ?? id,
                          color: prod?.color ?? '#2563eb',
                          numVal,
                          value: `${fa(numVal, metricMeta.decimals)} ${metricMeta.unitLabel}`,
                        }
                      })
                      .sort((a, b) => b.numVal - a.numVal)

                    return (
                      <Tip
                        active={active}
                        label={label != null ? `سال ${faDigits(String(label))}` : null}
                        items={items}
                      />
                    )
                  }}
                />
                {shown.map((p) => (
                  <Line
                    key={p.id}
                    dataKey={p.id}
                    type="linear"
                    stroke={p.color}
                    strokeWidth={1.8}
                    strokeLinejoin="round"
                    isAnimationActive={false}
                    activeDot={{ r: 4, fill: p.color, stroke: 'var(--color-card)' }}
                    dot={
                      visibleRows.length > 24
                        ? false
                        : (dotProps: { cx?: number; cy?: number; value?: number | null; index?: number }) => {
                            if (dotProps.value == null || dotProps.cx == null || dotProps.cy == null) {
                              return <g key={`${p.id}-${dotProps.index}`} />
                            }
                            return (
                              <circle
                                key={`${p.id}-${dotProps.index}`}
                                cx={dotProps.cx}
                                cy={dotProps.cy}
                                r={3}
                                fill="var(--color-card)"
                                stroke={p.color}
                                strokeWidth={1.5}
                              />
                            )
                          }
                    }
                  />
                ))}
              </LineChart>
            </ChartContainer>
          </div>

          {showNav && (
            <YearRangeNavigator
              years={years}
              values={navValues}
              win={view}
              onChange={setWin}
              color="var(--raw-blue-600)"
              inset={{ left: M.left + Y_AXIS_WIDTH, right: M.right }}
            />
          )}
        </>
      )}
    </Panel>
  )
}
