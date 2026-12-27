import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  Download,
  Eye,
  LayoutDashboard,
  RefreshCw,
} from '../components/ui/icons'
import {
  DataStatePanel,
  UI_STATE_GROUPS,
  UI_STATE_SPECS,
  type UIStateGroup,
  type UIStateId,
} from '../components/ui/StateViews'
import '../components/overview/overview.css'
import '../components/overview/alerts-flow.css'
import './SystemStatesPage.css'

interface SampleRow {
  id: string
  commodity: string
  valueMusd: string
  weightKt: string | null
  port: string
  status: string
  statusTone: 'ok' | 'warn' | 'muted'
  unloadingDate: string | null
}

const SAMPLE_ROWS: SampleRow[] = [
  {
    id: 'soy-oil',
    commodity: 'روغن خام سویا',
    valueMusd: '۲۴٫۶',
    weightKt: '۱۸٫۴',
    port: 'بندر امام خمینی',
    status: 'تأییدشده',
    statusTone: 'ok',
    unloadingDate: '۱۴۰۴/۱۱/۲۸',
  },
  {
    id: 'corn',
    commodity: 'ذرت دامی',
    valueMusd: '۴۱٫۲',
    weightKt: null,
    port: 'بندر شهید رجایی',
    status: 'نیازمند بررسی',
    statusTone: 'warn',
    unloadingDate: '۱۴۰۴/۱۲/۰۱',
  },
  {
    id: 'wheat',
    commodity: 'گندم خوراکی',
    valueMusd: '۵۸٫۹',
    weightKt: '۱۱۲٫۵',
    port: 'بندر انزلی',
    status: 'تأییدشده',
    statusTone: 'ok',
    unloadingDate: null,
  },
  {
    id: 'soy-meal',
    commodity: 'کنجاله سویا',
    valueMusd: '۱۹٫۸',
    weightKt: '۳۴٫۰',
    port: 'بندر امام خمینی',
    status: 'در حال ترخیص',
    statusTone: 'muted',
    unloadingDate: '۱۴۰۴/۱۲/۰۲',
  },
]

function SampleTable({
  state,
  selectedIds,
  onToggleRow,
  compact = false,
}: {
  state: UIStateId
  selectedIds: string[]
  onToggleRow?: (id: string) => void
  compact?: boolean
}) {
  const isDisabled = state === 'disabled'
  const isPartial = state === 'partial-data'
  const rows = compact ? SAMPLE_ROWS.slice(0, 3) : SAMPLE_ROWS

  return (
    <div className="sys-states__table-wrap">
      <table className={`sys-states__table ${compact ? 'sys-states__table--compact' : ''}`}>
        <thead>
          <tr>
            <th className="sys-states__check-cell" aria-label="انتخاب" />
            <th>کالا</th>
            <th>ارزش (میلیون دلار)</th>
            <th>وزن (هزار تن)</th>
            {!compact && <th>بندر مبدا</th>}
            {!compact && <th>تاریخ تخلیه</th>}
            <th>وضعیت</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const checked =
              state === 'selected'
                ? selectedIds.length > 0
                  ? selectedIds.includes(row.id)
                  : row.id === 'soy-oil' || row.id === 'wheat'
                : selectedIds.includes(row.id)
            const showMissingWeight = isPartial && row.weightKt === null
            const showMissingDate = isPartial && row.unloadingDate === null

            return (
              <tr
                key={row.id}
                className={`${checked ? 'is-selected' : ''} ${isDisabled ? 'is-disabled' : ''}`}
                onClick={() => {
                  if (!isDisabled && onToggleRow) onToggleRow(row.id)
                }}
              >
                <td className="sys-states__check-cell">
                  <input
                    type="checkbox"
                    className="sys-states__checkbox"
                    checked={checked}
                    disabled={isDisabled}
                    aria-label={`انتخاب ${row.commodity}`}
                    onChange={() => {
                      if (!isDisabled && onToggleRow) onToggleRow(row.id)
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                </td>
                <td>{row.commodity}</td>
                <td className="sys-states__num">{row.valueMusd}</td>
                <td className="sys-states__num">
                  {showMissingWeight ? (
                    <span className="stview-missing-tag">ثبت‌نشده</span>
                  ) : (
                    row.weightKt ?? '۴۲٫۰'
                  )}
                </td>
                {!compact && <td>{row.port}</td>}
                {!compact && (
                  <td className="sys-states__num">
                    {showMissingDate ? (
                      <span className="stview-missing-tag">ثبت‌نشده</span>
                    ) : (
                      row.unloadingDate ?? '۱۴۰۴/۱۱/۳۰'
                    )}
                  </td>
                )}
                <td>
                  <span
                    className={`sys-states__status-text ${
                      row.statusTone === 'warn'
                        ? 'sys-states__status-text--warn'
                        : row.statusTone === 'muted'
                          ? 'sys-states__status-text--muted'
                          : ''
                    }`}
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function nowPersianStamp() {
  try {
    const time = new Date().toLocaleTimeString('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
    })
    return `۱۴۰۴/۱۲/۰۳ · ساعت ${time}`
  } catch {
    return '۱۴۰۴/۱۲/۰۳ · هم‌اکنون'
  }
}

export function SystemStatesPage() {
  const [viewMode, setViewMode] = useState<'interactive' | 'gallery'>('interactive')
  const [group, setGroup] = useState<'all' | UIStateGroup>('all')
  const [activeState, setActiveState] = useState<UIStateId>('default')
  const [selectedIds, setSelectedIds] = useState<string[]>(['soy-oil', 'wheat'])
  const [lastUpdated, setLastUpdated] = useState('۱۴۰۴/۱۲/۰۳ · ساعت ۰۹:۴۰')
  const [exportProgress, setExportProgress] = useState<number>(64)
  const [accessRequested, setAccessRequested] = useState(false)

  const timersRef = useRef<number[]>([])

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id)
    }
    timersRef.current = []
  }

  useEffect(() => {
    return () => {
      clearTimers()
    }
  }, [])

  const schedule = (fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id)
      fn()
    }, delayMs)
    timersRef.current.push(id)
  }

  const visibleSpecs = useMemo(() => {
    if (group === 'all') return UI_STATE_SPECS
    return UI_STATE_SPECS.filter((s) => s.group === group)
  }, [group])

  const activeSpec =
    UI_STATE_SPECS.find((s) => s.id === activeState) ?? UI_STATE_SPECS[0]

  const selectState = (next: UIStateId) => {
    clearTimers()
    setAccessRequested(false)
    setActiveState(next)
    if (next === 'exporting') {
      setExportProgress(64)
    }
    if (next === 'selected' && selectedIds.length === 0) {
      setSelectedIds(['soy-oil', 'wheat'])
    }
  }

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const runLoadingToLoaded = () => {
    clearTimers()
    setAccessRequested(false)
    setActiveState('loading')
    schedule(() => {
      setLastUpdated(nowPersianStamp())
      setActiveState('loaded')
    }, 750)
  }

  const runUpdatingToLoaded = () => {
    clearTimers()
    setAccessRequested(false)
    setActiveState('updating')
    schedule(() => {
      setLastUpdated(nowPersianStamp())
      setActiveState('loaded')
    }, 750)
  }

  const runExportFlow = () => {
    clearTimers()
    setAccessRequested(false)
    setActiveState('exporting')
    setExportProgress(20)
    schedule(() => setExportProgress(65), 420)
    schedule(() => setExportProgress(100), 860)
    schedule(() => {
      setLastUpdated(nowPersianStamp())
      setActiveState('loaded')
    }, 1250)
  }

  const handleRequestAccess = () => {
    setAccessRequested(true)
  }

  const handleGroupChange = (nextGroup: 'all' | UIStateGroup) => {
    setGroup(nextGroup)
    if (nextGroup !== 'all') {
      const stillVisible = UI_STATE_SPECS.some(
        (s) => s.id === activeState && s.group === nextGroup,
      )
      if (!stillVisible) {
        const first = UI_STATE_SPECS.find((s) => s.group === nextGroup)
        if (first) selectState(first.id)
      }
    }
  }

  return (
    <div className="sys-states">
      <div className="sys-states__toolbar">
        <div className="sys-states__seg" role="tablist" aria-label="حالت نمایش وضعیت‌ها">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'interactive'}
            className={`sys-states__seg-btn ${viewMode === 'interactive' ? 'is-active' : ''}`}
            onClick={() => setViewMode('interactive')}
          >
            <Eye size={15} variant="Linear" aria-hidden="true" />
            <span>نمای تعاملی</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'gallery'}
            className={`sys-states__seg-btn ${viewMode === 'gallery' ? 'is-active' : ''}`}
            onClick={() => setViewMode('gallery')}
          >
            <LayoutDashboard size={15} variant="Linear" aria-hidden="true" />
            <span>نمای کامل همه ۱۵ وضعیت</span>
          </button>
        </div>

        <div className="sys-states__filters" role="group" aria-label="فیلتر دسته‌بندی وضعیت‌ها">
          {UI_STATE_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={group === g.id}
              className={`abtn abtn--sm stview-abtn ${group === g.id ? 'is-selected' : 'abtn--secondary'}`}
              onClick={() => handleGroupChange(g.id)}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'interactive' ? (
        <>
          <div className="sys-states__chips" role="group" aria-label="انتخاب وضعیت">
            {visibleSpecs.map((spec) => (
              <button
                key={spec.id}
                type="button"
                aria-pressed={activeState === spec.id}
                className={`sys-states__chip ${activeState === spec.id ? 'is-active' : ''}`}
                onClick={() => selectState(spec.id)}
              >
                <div className="sys-states__chip-top">
                  <span className="sys-states__chip-label">{spec.labelFa}</span>
                  <span
                    className={`sys-states__dot sys-states__dot--${spec.tone}`}
                    aria-hidden="true"
                  />
                </div>
                <span className="sys-states__chip-en latin">{spec.nameEn}</span>
              </button>
            ))}
          </div>

          <section className="sys-states__preview-card" aria-label="پیش‌نمایش زنده وضعیت">
            <header className="sys-states__preview-head">
              <div className="sys-states__preview-info">
                <div className="sys-states__preview-title">
                  <h3>{activeSpec.labelFa}</h3>
                  <span className="sys-states__code-tag latin">{activeSpec.nameEn}</span>
                </div>
                <div className="sys-states__meta-row">
                  <span className="sys-states__meta-item">
                    تعریف: <strong>{activeSpec.definition}</strong>
                  </span>
                  <span className="sys-states__meta-item">
                    رفتار پیشنهادی: <strong>{activeSpec.behavior}</strong>
                  </span>
                </div>
              </div>

              <div className="sys-states__preview-actions">
                <button
                  type="button"
                  className="abtn abtn--secondary abtn--sm stview-abtn"
                  onClick={runUpdatingToLoaded}
                >
                  <RefreshCw size={15} variant="Linear" aria-hidden="true" />
                  <span>به‌روزرسانی</span>
                </button>
                <button
                  type="button"
                  className="abtn abtn--primary abtn--sm stview-abtn"
                  onClick={runExportFlow}
                >
                  <Download size={15} variant="Linear" aria-hidden="true" />
                  <span>خروجی CSV</span>
                </button>
              </div>
            </header>

            <DataStatePanel
              state={activeState}
              lastUpdated={lastUpdated}
              exportProgress={exportProgress}
              onRetry={runLoadingToLoaded}
              onResetFilters={() => selectState('loaded')}
              onRefresh={runUpdatingToLoaded}
              onExportRetry={runExportFlow}
              onRequestAccess={handleRequestAccess}
            >
              <div className="sys-states__table-bar">
                <div className="sys-states__table-summary">
                  <span>
                    تعداد رکورد: <strong>{SAMPLE_ROWS.length.toLocaleString('fa-IR')}</strong>
                  </span>
                  <span>
                    انتخاب‌شده:{' '}
                    <strong>
                      {(activeState === 'selected' && selectedIds.length === 0
                        ? 2
                        : selectedIds.length
                      ).toLocaleString('fa-IR')}
                    </strong>
                  </span>
                </div>

                <div className="sys-states__table-actions">
                  <button
                    type="button"
                    className="abtn abtn--secondary abtn--sm stview-abtn"
                    disabled={activeState === 'disabled'}
                    onClick={runUpdatingToLoaded}
                  >
                    <RefreshCw size={15} variant="Linear" aria-hidden="true" />
                    <span>تازه‌سازی جدول</span>
                  </button>
                  <button
                    type="button"
                    className={`abtn abtn--sm stview-abtn ${
                      activeState === 'selected' ? 'abtn--primary' : 'abtn--secondary'
                    }`}
                    disabled={activeState === 'disabled'}
                    onClick={runExportFlow}
                  >
                    <Download size={15} variant="Linear" aria-hidden="true" />
                    <span>دریافت خروجی</span>
                  </button>
                </div>
              </div>

              <SampleTable
                state={activeState}
                selectedIds={selectedIds}
                onToggleRow={toggleRow}
              />
            </DataStatePanel>

            {accessRequested && activeState === 'no-access' && (
              <div className="sys-states__notice" role="status" aria-live="polite">
                <CheckCircle2 size={18} variant="Linear" aria-hidden="true" />
                <span>درخواست دسترسی برای مدیر سامانه ثبت شد و پس از بررسی اعلام می‌شود.</span>
              </div>
            )}
          </section>
        </>
      ) : (
        <div className="sys-states__gallery" aria-label="گالری کامل وضعیت‌های رابط">
          {visibleSpecs.map((spec) => (
            <article key={spec.id} className="sys-states__gallery-card">
              <header className="sys-states__gallery-head">
                <div className="sys-states__gallery-title">
                  <div className="sys-states__gallery-name">
                    <span
                      className={`sys-states__dot sys-states__dot--${spec.tone}`}
                      aria-hidden="true"
                    />
                    <span>{spec.labelFa}</span>
                    <span className="sys-states__code-tag latin">{spec.nameEn}</span>
                  </div>
                  <div className="sys-states__gallery-sub">
                    {spec.definition} · رفتار پیشنهادی: {spec.behavior}
                  </div>
                </div>

                <button
                  type="button"
                  className="abtn abtn--ghost abtn--sm stview-abtn"
                  onClick={() => {
                    selectState(spec.id)
                    setViewMode('interactive')
                  }}
                >
                  <Eye size={15} variant="Linear" aria-hidden="true" />
                  <span>پیش‌نمایش تعاملی</span>
                </button>
              </header>

              <DataStatePanel
                state={spec.id}
                compact
                lastUpdated={lastUpdated}
                exportProgress={spec.id === 'exporting' ? 64 : exportProgress}
                onRetry={() => {
                  selectState(spec.id)
                  setViewMode('interactive')
                  runLoadingToLoaded()
                }}
                onResetFilters={() => {
                  selectState('loaded')
                  setViewMode('interactive')
                }}
                onRefresh={() => {
                  selectState(spec.id)
                  setViewMode('interactive')
                  runUpdatingToLoaded()
                }}
                onExportRetry={() => {
                  selectState(spec.id)
                  setViewMode('interactive')
                  runExportFlow()
                }}
                onRequestAccess={() => {
                  selectState('no-access')
                  setAccessRequested(true)
                  setViewMode('interactive')
                }}
              >
                <SampleTable
                  state={spec.id}
                  compact
                  selectedIds={spec.id === 'selected' ? ['soy-oil', 'wheat'] : []}
                />
              </DataStatePanel>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
