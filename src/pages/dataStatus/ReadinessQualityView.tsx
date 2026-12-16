import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  ChevronDown,
  Clock,
  Database,
  Eye,
  Lightbulb,
  X,
} from 'lucide-react'
import { Bar, BarChart, Cell, YAxis } from 'recharts'
import {
  DATASET_PROFILES,
  MONTHLY_TRADE_ACTIVITY,
  RAW_MATERIALS_REQUIREMENTS,
  RAW_MATERIALS_SUMMARY,
} from '../../data/dataStatus'
import type { CoverageStatus, DatasetId, DatasetProfile, QualityRule, RequirementItem } from '../../data/dataStatus'
import { ChartContainer, ChartTooltip } from '../../components/ui/chart'
import { InfoGuideTip } from '../../components/ui/InfoGuideTip'
import { Select } from '../../components/ui/Select'
import { formatNumber, formatPercent } from '../../lib/format'

type ViewGroupMode = 'requirements' | 'datasets'
type StatusFilter = 'all' | CoverageStatus

const STATUS_META: Record<CoverageStatus, { label: string; className: string }> = {
  full: { label: 'پوشش کامل', className: 'is-full' },
  partial: { label: 'پوشش جزئی', className: 'is-partial' },
  missing: { label: 'داده موجود نیست', className: 'is-missing' },
}

function ruleSeverityTone(percent: number): 'critical' | 'high' | 'low' {
  if (percent >= 25) return 'critical'
  if (percent >= 8) return 'high'
  return 'low'
}

function HorizontalSeverityRow({ rule }: { rule: QualityRule }) {
  const tone = ruleSeverityTone(rule.percent)
  const barWidth = Math.max(2, Math.min(100, rule.percent))
  return (
    <div className="rq-rule">
      <div className="rq-rule__top">
        <span className="rq-rule__title">{rule.title}</span>
        <span className={`rq-rule__type rq-rule__type--${rule.type} num`}>
          {formatPercent(rule.percent, 2)} {rule.type === 'missing' ? 'ناموجود' : 'نامعتبر'}
        </span>
      </div>
      <div className="rq-rule__meta num">
        <span className="rq-rule__ratio">
          {formatNumber(rule.failedCount)} از {formatNumber(rule.totalCount)} رکورد
        </span>
      </div>
      <div className="rq-rule__track" aria-hidden="true">
        <span className={`rq-rule__fill rq-rule__fill--${tone}`} style={{ width: `${barWidth}%` }} />
      </div>
    </div>
  )
}

function MiniKpiTip({
  active,
  title,
  metricLabel,
  color,
  value,
}: {
  active?: boolean
  title?: string
  metricLabel: string
  color: string
  value?: string
}) {
  if (!active || !title || !value) return null
  return (
    <div className="chart-tip" dir="rtl">
      <p className="chart-tip__label">{title}</p>
      <ul className="chart-tip__list">
        <li>
          <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: color }} aria-hidden="true" />
          <span className="chart-tip__name">{metricLabel}</span>
          <span className="chart-tip__value num">{value}</span>
        </li>
      </ul>
    </div>
  )
}

export function ReadinessQualityView({ initialMode = 'requirements' }: { initialMode?: ViewGroupMode }) {
  const [groupMode, setGroupMode] = useState<ViewGroupMode>(initialMode)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [selectedReqId, setSelectedReqId] = useState<number | null>(null)
  const [expandedSpecs, setExpandedSpecs] = useState<Record<string, boolean>>({})
  const [openInspDatasetKey, setOpenInspDatasetKey] = useState<string | null>(null)
  const [modalDatasetId, setModalDatasetId] = useState<DatasetId | null>(null)
  const modalSpecsRef = useRef<HTMLDivElement>(null)

  const datasetMap = useMemo(() => {
    const map = new Map<DatasetId, DatasetProfile>()
    DATASET_PROFILES.forEach((d) => map.set(d.id, d))
    return map
  }, [])

  const filteredRequirements = useMemo(() => {
    return RAW_MATERIALS_REQUIREMENTS.filter((req) => {
      if (statusFilter !== 'all' && req.status !== statusFilter) return false
      return true
    })
  }, [statusFilter])

  const activeReq: RequirementItem | null =
    selectedReqId != null
      ? (filteredRequirements.find((r) => r.id === selectedReqId) ?? null)
      : null

  const modalDataset: DatasetProfile | null =
    modalDatasetId ? (datasetMap.get(modalDatasetId) ?? null) : null

  useEffect(() => {
    if (!modalDatasetId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalDatasetId(null)
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [modalDatasetId])

  const toggleSpecs = (id: string) => {
    setExpandedSpecs((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const isModalSpecsOpen = modalDatasetId ? Boolean(expandedSpecs[`modal:${modalDatasetId}`]) : false
  useEffect(() => {
    if (!isModalSpecsOpen) return
    modalSpecsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [isModalSpecsOpen, modalDatasetId])

  const toggleInspDataset = (key: string) => {
    setOpenInspDatasetKey((prev) => (prev === key ? null : key))
  }

  const jumpToDataset = (id: DatasetId) => {
    setGroupMode('datasets')
    setModalDatasetId(id)
    setExpandedSpecs((prev) => ({ ...prev, [`modal:${id}`]: true }))
  }

  const jumpToReq = (id: number) => {
    setModalDatasetId(null)
    setGroupMode('requirements')
    setStatusFilter('all')
    setSelectedReqId(id)
  }

  const renderDatasetDetails = (ds: DatasetProfile, specsKey: string) => {
    const specsOpen = Boolean(expandedSpecs[specsKey])
    const linkedReqs = RAW_MATERIALS_REQUIREMENTS.filter((r) => r.datasetIds.includes(ds.id))
    return (
      <>
        <div className="rq-ds-split">
          <div className="rq-ds-split__main">
            {ds.rules.length > 0 && (
              <div className="rq-ds-card__rules">
                <h4 className="rq-subhead">
                  قواعد کنترل کیفیت ({formatNumber(ds.rules.length)} شاخص به ترتیب شدت)
                </h4>
                <div className="rq-rules-stack">
                  {[...ds.rules]
                    .sort((a, b) => b.percent - a.percent)
                    .map((rule) => (
                      <HorizontalSeverityRow key={rule.id} rule={rule} />
                    ))}
                </div>
                {ds.coOccurringNote && (
                  <div className="rq-corules-note">
                    <Lightbulb size={16} className="rq-corules-note__icon" aria-hidden="true" />
                    <p>
                      <strong>علت مشترک خطاها: </strong>
                      {ds.coOccurringNote}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rq-ds-split__aside">
            <div className="rq-ds-aside__head">
              <div className="rq-inspector__title-main">
                <h4>فیلدهای کلیدی و ساختار ردیف</h4>
                <InfoGuideTip
                  iconSize={15}
                  prefer="bottom"
                  align="start"
                  portalClassName="ds-page"
                  text={
                    <>
                      <strong className="rq-tip-title">فیلدهای کلیدی و ساختار ردیف</strong>
                      <span className="rq-tip-body">{ds.importantFields}</span>
                    </>
                  }
                />
              </div>
              <p className="rq-ds-aside__fields">{ds.importantFields}</p>
            </div>

            <div className="rq-ds-aside__reqs">
              <h4>نیازمندی‌های وابسته به این مجموعه‌داده</h4>
              <ul className="rq-linked-reqs">
                {linkedReqs.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => jumpToReq(r.id)}>
                      <span className="rq-linked-reqs__num num">{formatNumber(r.id)}</span>
                      <span>{r.title}</span>
                      <span className={`rq-status-tag ${STATUS_META[r.status].className}`}>
                        {STATUS_META[r.status].label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="rq-ds-card__footer">
          <button
            type="button"
            className={`rq-accordion-btn ${specsOpen ? 'is-open' : ''}`}
            aria-expanded={specsOpen}
            onClick={() => toggleSpecs(specsKey)}
          >
            <span>شناخت مجموعه داده</span>
            <ChevronDown size={15} className="rq-accordion-btn__chev" aria-hidden="true" />
          </button>
        </div>

        {specsOpen && (
          <div
            ref={specsKey.startsWith('modal:') ? modalSpecsRef : undefined}
            className="rq-specs-drawer"
          >
            <dl className="rq-specs-grid">
              {ds.specs.map((sp) => (
                <div key={sp.label} className="rq-spec-item">
                  <dt>{sp.label}</dt>
                  <dd className="num">{sp.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </>
    )
  }

  const { counts } = RAW_MATERIALS_SUMMARY
  const totalReqs = RAW_MATERIALS_SUMMARY.totalRequirements

  const requirementStatusBars = useMemo(
    () => [
      { key: 'full', label: 'کامل', count: counts.full, color: 'var(--raw-emerald-500)' },
      { key: 'partial', label: 'جزئی', count: counts.partial, color: 'var(--raw-amber-500)' },
      { key: 'missing', label: 'ناموجود', count: counts.missing, color: 'var(--raw-red-500)' },
    ],
    [counts.full, counts.missing, counts.partial],
  )

  const datasetHealthBars = useMemo(
    () =>
      DATASET_PROFILES.map((d) => {
        const maxPct = d.rules.length ? Math.max(...d.rules.map((r) => r.percent)) : 0
        return {
          id: d.id,
          label: d.shortTitle,
          pct: maxPct,
          warn: d.needsAttention,
        }
      }),
    [],
  )

  const monthlyRecordBars = useMemo(
    () =>
      MONTHLY_TRADE_ACTIVITY.map((m) => ({
        key: m.key,
        label: m.labelFa,
        trades: m.tradesCount,
      })),
    [],
  )

  return (
    <div className="rq-wrap">
      {/* 1. Industry-Aligned 4 KPI Cards */}
      <section className="rq-kpis" aria-label="شاخص‌های کلان پوشش و کیفیت داده‌ها">
        <article className="rq-kpi">
          <p className="rq-kpi__label">
            پوشش نیازمندی‌ها
            <InfoGuideTip text={RAW_MATERIALS_SUMMARY.coverageFormulaNote} iconSize={14} />
          </p>
          <p className="rq-kpi__value">
            <span className="rq-kpi__num num">{formatNumber(RAW_MATERIALS_SUMMARY.coveragePercent)}</span>
            <span className="rq-kpi__unit">٪ از {formatNumber(totalReqs)} نیازمندی</span>
          </p>
          <div className="rq-kpi__foot">
            <p className="rq-kpi__caption num">
              {formatNumber(counts.full)} کامل · {formatNumber(counts.partial)} جزئی · {formatNumber(counts.missing)} ناموجود
            </p>
            <ChartContainer
              config={{ count: { label: 'تعداد نیازمندی', color: 'var(--raw-emerald-500)' } }}
              className="rq-mini"
              aria-hidden="true"
            >
              <BarChart data={requirementStatusBars} margin={{ top: 1, right: 1, bottom: 1, left: 1 }} barCategoryGap={3}>
                <YAxis hide domain={[0, 'dataMax']} />
                <ChartTooltip
                  cursor={false}
                  position={{ y: -84 }}
                  allowEscapeViewBox={{ x: true, y: true }}
                  wrapperStyle={{ zIndex: 95 }}
                  content={({ active, payload }) => {
                    const row = payload?.[0]?.payload as (typeof requirementStatusBars)[number] | undefined
                    return (
                      <MiniKpiTip
                        active={active}
                        title={row ? `وضعیت ${row.label}` : undefined}
                        metricLabel="تعداد نیازمندی"
                        color={row?.color ?? 'var(--raw-emerald-500)'}
                        value={row ? `${formatNumber(row.count)} نیازمندی` : undefined}
                      />
                    )
                  }}
                />
                <Bar dataKey="count" maxBarSize={14} radius={[2.6, 2.6, 0, 0]} minPointSize={2} isAnimationActive={false}>
                  {requirementStatusBars.map((d) => (
                    <Cell key={d.key} fill={d.color} fillOpacity={0.85} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>
        </article>

        <article className="rq-kpi">
          <p className="rq-kpi__label">سلامت مجموعه‌داده‌ها</p>
          <p className="rq-kpi__value">
            <span className="rq-kpi__num num rq-kpi__num--danger">
              {formatNumber(RAW_MATERIALS_SUMMARY.datasetsNeedingAttention)}
            </span>
            <span className="rq-kpi__unit">مجموعه نیازمند توجه</span>
          </p>
          <div className="rq-kpi__foot">
            <p className="rq-kpi__caption num">
              از {formatNumber(RAW_MATERIALS_SUMMARY.reportedDatasetsCount)} مجموعه
            </p>
            <ChartContainer
              config={{ pct: { label: 'بیشترین خطا', color: 'var(--raw-red-600)' } }}
              className="rq-mini"
              aria-hidden="true"
            >
              <BarChart data={datasetHealthBars} margin={{ top: 1, right: 1, bottom: 1, left: 1 }} barCategoryGap={3}>
                <YAxis hide domain={[0, 100]} />
                <ChartTooltip
                  cursor={false}
                  position={{ y: -84 }}
                  allowEscapeViewBox={{ x: true, y: true }}
                  wrapperStyle={{ zIndex: 95 }}
                  content={({ active, payload }) => {
                    const row = payload?.[0]?.payload as (typeof datasetHealthBars)[number] | undefined
                    return (
                      <MiniKpiTip
                        active={active}
                        title={row?.label}
                        metricLabel="بیشترین خطا"
                        color={row?.warn ? 'var(--raw-red-600)' : 'var(--raw-amber-500)'}
                        value={row ? `${formatPercent(row.pct, 1)}` : undefined}
                      />
                    )
                  }}
                />
                <Bar dataKey="pct" maxBarSize={14} radius={[2.6, 2.6, 0, 0]} minPointSize={2} isAnimationActive={false}>
                  {datasetHealthBars.map((d) => (
                    <Cell
                      key={d.id}
                      fill={d.warn ? 'var(--raw-red-600)' : 'var(--raw-slate-400)'}
                      fillOpacity={d.warn ? 0.9 : 0.45}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>
        </article>

        <article className="rq-kpi">
          <p className="rq-kpi__label">حجم و تازگی رکوردها</p>
          <p className="rq-kpi__value">
            <span className="rq-kpi__num num">{formatNumber(RAW_MATERIALS_SUMMARY.totalRecords)}</span>
            <span className="rq-kpi__unit">رکورد ثبت‌شده</span>
          </p>
          <div className="rq-kpi__foot">
            <p className="rq-kpi__caption num">
              در {formatNumber(RAW_MATERIALS_SUMMARY.totalDatasetsCount)} مجموعه · تا {RAW_MATERIALS_SUMMARY.lastUpdated}
            </p>
            <ChartContainer
              config={{ trades: { label: 'رکورد ماهانه', color: 'var(--ext-metric-count)' } }}
              className="rq-mini"
              aria-hidden="true"
            >
              <BarChart data={monthlyRecordBars} margin={{ top: 1, right: 1, bottom: 1, left: 1 }} barCategoryGap={1.2}>
                <YAxis hide domain={[0, 'dataMax']} />
                <ChartTooltip
                  cursor={false}
                  position={{ y: -84 }}
                  allowEscapeViewBox={{ x: true, y: true }}
                  wrapperStyle={{ zIndex: 95 }}
                  content={({ active, payload }) => {
                    const row = payload?.[0]?.payload as (typeof monthlyRecordBars)[number] | undefined
                    return (
                      <MiniKpiTip
                        active={active}
                        title={row?.label}
                        metricLabel="رکورد ماهانه"
                        color="var(--ext-metric-count)"
                        value={row ? `${formatNumber(row.trades)} رکورد` : undefined}
                      />
                    )
                  }}
                />
                <Bar dataKey="trades" maxBarSize={8} radius={[2.4, 2.4, 0, 0]} minPointSize={2} isAnimationActive={false}>
                  {monthlyRecordBars.map((d, i) => (
                    <Cell
                      key={d.key}
                      fill="var(--ext-metric-count)"
                      fillOpacity={i === monthlyRecordBars.length - 1 ? 1 : 0.28}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>
        </article>

        <article className="rq-kpi">
          <p className="rq-kpi__label">آمادگی مراحل حوزه</p>
          <p className="rq-kpi__value">
            <span className="rq-kpi__num num">
              {formatNumber(1)} از {formatNumber(2)}
            </span>
            <span className="rq-kpi__unit">مرحله دارای داده</span>
          </p>
          <div className="rq-kpi__foot">
            <p className="rq-kpi__caption">مواد اولیه فعال · انبار بدون داده</p>
          </div>
        </article>
      </section>

      {/* 2. Unified Workspace (Full-Width Toolbar above Aligned Master List + Animated Sticky Inspector) */}
      <div className="rq-section-shell">
        <div className="rq-master-toolbar">
          <div className="rq-tabs" role="tablist" aria-label="نحوه نمایش نیازمندی‌های داده و مجموعه‌داده‌ها">
            <button
              type="button"
              role="tab"
              aria-selected={groupMode === 'requirements'}
              className={`rq-tab ${groupMode === 'requirements' ? 'is-active' : ''}`}
              onClick={() => setGroupMode('requirements')}
            >
              نیازمندی‌های داده
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={groupMode === 'datasets'}
              className={`rq-tab ${groupMode === 'datasets' ? 'is-active' : ''}`}
              onClick={() => {
                setGroupMode('datasets')
                setModalDatasetId(null)
              }}
            >
              مجموعه‌داده‌ها
            </button>
          </div>

          {groupMode === 'requirements' && (
            <div className="rq-master-toolbar__actions">
              <span className="rq-click-hint">برای مشاهده جزئیات روی هر ردیف کلیک کنید</span>
              <Select
                label="وضعیت"
                value={statusFilter}
                onChange={(v) => setStatusFilter(v as StatusFilter)}
                searchable={false}
                options={[
                  { value: 'all', label: 'همه' },
                  { value: 'full', label: `کامل (${formatNumber(counts.full)})` },
                  { value: 'partial', label: `جزئی (${formatNumber(counts.partial)})` },
                  { value: 'missing', label: `موجود نیست (${formatNumber(counts.missing)})` },
                ]}
              />
            </div>
          )}
        </div>

        <div
          className={`rq-workspace ${groupMode === 'datasets' ? 'is-datasets' : ''} ${
            groupMode === 'requirements' && activeReq ? 'has-detail' : ''
          }`}
        >
          <section className="ds-panel rq-master-panel" aria-label="فهرست نیازمندی‌ها و مجموعه‌داده‌ها">
            <div className="rq-master-body">
            {groupMode === 'requirements' ? (
              filteredRequirements.length > 0 ? (
                <div className="rq-req-list" role="list" aria-label="فهرست نیازمندی‌های داده">
                  {filteredRequirements.map((req) => {
                    const meta = STATUS_META[req.status]
                    const isSelected = activeReq?.id === req.id

                    return (
                      <div
                        key={req.id}
                        role="listitem"
                        className={`rq-req-row ${isSelected ? 'is-selected' : ''}`}
                      >
                        <button
                          type="button"
                          className="rq-req-row__hit"
                          aria-label={`انتخاب نیازمندی ${formatNumber(req.id)}: ${req.title}`}
                          aria-expanded={isSelected}
                          aria-current={isSelected ? 'true' : undefined}
                          onClick={() => setSelectedReqId((prev) => (prev === req.id ? null : req.id))}
                        />
                        <span className="rq-req-row__num num">{formatNumber(req.id)}</span>
                        <div className="rq-req-row__main">
                          <div className="rq-req-row__title-line">
                            <h3>{req.title}</h3>
                            <span className={`rq-status-tag ${meta.className}`}>
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="ds-empty">
                  <p>نیازمندی‌ای با فیلتر فعلی یافت نشد.</p>
                  <button
                    type="button"
                    className="ds-btn ds-btn--outline"
                    onClick={() => setStatusFilter('all')}
                  >
                    نمایش همه نیازمندی‌ها
                  </button>
                </div>
              )
            ) : (
              <div className="rq-ds-table-wrap">
                <table className="rq-ds-table" aria-label="جدول مجموعه‌داده‌ها">
                  <thead>
                    <tr>
                      <th scope="col">مجموعه‌داده</th>
                      <th scope="col">رکورد</th>
                      <th scope="col">به‌روزرسانی</th>
                      <th scope="col" className="rq-ds-table__action-col">
                        <span className="visually-hidden">عملیات</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {DATASET_PROFILES.map((ds) => (
                      <tr key={ds.id}>
                        <td>
                          <div className="rq-ds-table__name">
                            <strong>{ds.title}</strong>
                            <span>{ds.summary}</span>
                          </div>
                        </td>
                        <td className="num rq-ds-table__nowrap">
                          <span className="rq-ds-table__count">{formatNumber(ds.recordCount)}</span>
                        </td>
                        <td className="num rq-ds-table__nowrap">
                          <div className="rq-ds-table__date-col">
                            <span className="rq-ds-table__date">{ds.lastUpdated}</span>
                            <span className="rq-ds-table__ago">{formatNumber(ds.daysAgo)} روز پیش</span>
                          </div>
                        </td>
                        <td className="rq-ds-table__action-col">
                          <button
                            type="button"
                            className="rq-ds-table__view-btn"
                            aria-label={`مشاهده جزئیات ${ds.title}`}
                            onClick={() => setModalDatasetId(ds.id)}
                          >
                            <Eye size={14} aria-hidden="true" />
                            <span>مشاهده</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            </div>
          </section>

        {/* Animated Sticky Inspector Panel (Requirements Mode) */}
        {groupMode === 'requirements' && (
          <aside
            className="rq-inspector"
            aria-label="بازبینی دقیق نیازمندی انتخاب‌شده"
            aria-hidden={!activeReq}
          >
            {activeReq && (
              <div key={activeReq.id} className="ds-panel rq-inspector__card">
                <header className="rq-inspector__head">
                  <div className="rq-inspector__title-row">
                    <h3>{activeReq.title}</h3>
                    <div className="rq-inspector__head-actions">
                      <span className={`rq-status-tag ${STATUS_META[activeReq.status].className}`}>
                        {STATUS_META[activeReq.status].label}
                      </span>
                      <button
                        type="button"
                        className="rq-inspector__close"
                        aria-label="بستن پنل جزئیات"
                        title="بستن"
                        onClick={() => setSelectedReqId(null)}
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </header>

                <div className="rq-inspector__block">
                  <h4>وضعیت پوشش و شکاف داده‌ای</h4>
                  <p>{activeReq.description}</p>
                </div>

                <div className="rq-inspector__block">
                  <h4>منابع تأمین داده و معیارهای ارزیابی کیفیت</h4>
                  {activeReq.datasetIds.length > 0 ? (
                    <div className="rq-inspector__datasets">
                      {activeReq.datasetIds.map((dsId) => {
                        const ds = datasetMap.get(dsId)
                        if (!ds) return null
                        const sortedRules = [...ds.rules].sort((a, b) => b.percent - a.percent)
                        const inspKey = `${activeReq.id}:${ds.id}`
                        const isOpen = openInspDatasetKey === inspKey
                        return (
                          <div key={ds.id} className={`rq-insp-ds ${isOpen ? 'is-open' : ''}`}>
                            <button
                              type="button"
                              className="rq-insp-ds__trigger"
                              aria-expanded={isOpen}
                              onClick={() => toggleInspDataset(inspKey)}
                            >
                              <strong>{ds.title}</strong>
                              <ChevronDown
                                size={16}
                                className="rq-insp-ds__chev"
                                aria-hidden="true"
                              />
                            </button>
                            {isOpen && (
                              <div className="rq-insp-ds__body">
                                {sortedRules.length > 0 ? (
                                  <div className="rq-insp-rules">
                                    {sortedRules.slice(0, 4).map((rule) => (
                                      <HorizontalSeverityRow key={rule.id} rule={rule} />
                                    ))}
                                  </div>
                                ) : (
                                  <p className="rq-insp-note">{ds.summary}</p>
                                )}
                                <div className="rq-insp-ds__foot">
                                  <button
                                    type="button"
                                    className="rq-insp-ds__view-btn"
                                    onClick={() => jumpToDataset(ds.id)}
                                  >
                                    <span>مشاهده</span>
                                    <ArrowLeft size={14} aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="rq-insp-empty">
                      در حال حاضر هیچ مجموعه‌داده‌ای برای این نیازمندی به سامانه متصل نیست.
                    </p>
                  )}
                </div>
              </div>
            )}
          </aside>
        )}
        </div>
      </div>

      {modalDataset &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="rq-modal-backdrop"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalDatasetId(null)
            }}
          >
            <div
              className="rq-modal ds-page"
              dir="rtl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="rq-ds-modal-title"
            >
              <header className="rq-modal__head">
                <div className="rq-modal__head-main">
                  <h3 id="rq-ds-modal-title">{modalDataset.title}</h3>
                  <p className="rq-ds-card__summary">{modalDataset.summary}</p>
                  <div className="rq-ds-card__meta num">
                    <span className="rq-ds-card__meta-item">
                      <Database size={13} aria-hidden="true" />
                      {formatNumber(modalDataset.recordCount)} رکورد
                    </span>
                    <span className="rq-ds-card__meta-sep" aria-hidden="true" />
                    <span className="rq-ds-card__meta-item">
                      <Clock size={13} aria-hidden="true" />
                      به‌روزرسانی: {modalDataset.lastUpdated} ({formatNumber(modalDataset.daysAgo)} روز پیش)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="rq-inspector__close"
                  aria-label="بستن جزئیات مجموعه‌داده"
                  title="بستن"
                  onClick={() => setModalDatasetId(null)}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </header>
              <div className="rq-modal__body">
                {renderDatasetDetails(modalDataset, `modal:${modalDataset.id}`)}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
