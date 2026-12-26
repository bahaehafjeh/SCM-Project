import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { Database, MapPinOff, X } from '../../components/ui/icons'
import { routeById as routeConfigById } from '../../config/routes'
import { PageHeader } from '../../components/PageHeader'
import { AlertToast } from '../../components/overview/AlertRow'
import { COUNTRY_FA, MODE_LABEL, MONTHS, ROUTES, chokepointById, routeById } from '../../data/routes'
import type { Mode } from '../../data/routes'
import { cpValue, filterRoutes, hasRouteFilters } from '../../lib/routes/metrics'
import type { Filters } from '../../lib/routes/metrics'
import { GOOD_SLUG, parseState, serializeState } from '../../lib/routes/url'
import type { RoutesState } from '../../lib/routes/url'
import { FilterCard } from './FilterCard'
import { MapView } from './MapView'
import { ViewBar, ZoomColumn } from './MapControls'
import { MapFooter } from './MapFooter'
import { buildRoutesCards } from './RoutesCards'
import { RoutesTable } from './RoutesTable'
import { fa, gregorianMonth, persianMonth } from './format'
import '../../components/ui/chart.css'
import '../../components/overview/overview.css'
import '../../components/overview/alerts-flow.css'
import './RoutesPage.css'

const webgl = () => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * «نقشه مسیرها»: Full-bleed map canvas with modular frosted-glass Bento cards
 * floating over the map for overview, chokepoint, and route drill-down views.
 */
export function RoutesPage() {
  const route = routeConfigById('trade-routes')
  const [params, setParams] = useSearchParams()
  const s = useMemo(() => parseState(params.toString()), [params])
  const [hoverCp, setHoverCp] = useState<string | null>(null)
  const [tableOpen, setTableOpen] = useState(() => s.view === 'table')
  const [legendCloseSignal, setLegendCloseSignal] = useState(0)
  const [mapFailed, setMapFailed] = useState(() => !webgl())
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 767px)').matches)

  const closeLegend = useCallback(() => setLegendCloseSignal((n) => n + 1), [])

  useEffect(() => {
    closeLegend()
  }, [s.cp, s.route, s.view, s.iran, closeLegend])

  /** Selections go to history (Back returns a level); filters replace */
  const write = useCallback((next: RoutesState, push: boolean) => setParams(serializeState(next), { replace: !push }), [setParams])
  const set = useCallback(
    (patch: Partial<RoutesState>) => {
      const next: RoutesState = { ...s, ...patch }
      const touchesRouteFilter =
        'iran' in patch ||
        'goods' in patch ||
        'origin' in patch ||
        'dest' in patch ||
        'mode' in patch ||
        'lp' in patch ||
        'up' in patch ||
        'via' in patch ||
        'q' in patch ||
        'form' in patch ||
        'from' in patch ||
        'to' in patch ||
        'month' in patch
      if (touchesRouteFilter) {
        if (next.route && !filterRoutes(next).some((r) => r.id === next.route)) {
          next.route = null
        }
        if (next.cp) {
          const cpObj = chokepointById(next.cp)
          if (!cpObj || cpValue(cpObj, next) <= 0) next.cp = null
        }
      }
      write(next, false)
    },
    [s, write],
  )
  const select = useCallback(
    (patch: Partial<RoutesState>) => {
      const next = { ...s, ...patch }
      const r = patch.route ? routeById(patch.route) : undefined
      if (r?.alternative && !next.layers.includes('alt')) next.layers = [...next.layers, 'alt']
      write(next, true)
    },
    [s, write],
  )

  const f: Filters = s
  const routes = useMemo(() => filterRoutes(f), [f])
  const noResult = hasRouteFilters(f) && routes.length === 0
  const mapView = s.view === '3d' ? '3d' : '2d'
  const iranAvailable = ROUTES.some((r) => r.destCountry === 'IR')

  useEffect(() => {
    const b = window.matchMedia('(max-width: 767px)')
    const on = () => setCompact(b.matches)
    b.addEventListener('change', on)
    return () => b.removeEventListener('change', on)
  }, [])

  const closeTable = useCallback(() => {
    setTableOpen(false)
    if (s.view === 'table') set({ view: '2d' })
  }, [s.view, set])

  // Esc closes the table modal first; otherwise goes up one level (route → chokepoint → everything)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (tableOpen) {
        e.preventDefault()
        closeTable()
        return
      }
      const el = e.target as HTMLElement
      if (/input|textarea|select/i.test(el.tagName) || el.closest('[role="dialog"], .rfield__pop, .rfilters.is-open')) return
      if (s.route) select({ route: null })
      else if (s.cp) select({ cp: null })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tableOpen, closeTable, s.route, s.cp, select])

  const onCp = useCallback((id: string) => select({ cp: id, route: null }), [select])
  const onRoute = useCallback((id: string) => select({ route: id }), [select])
  const onClearSelection = useCallback(() => {
    if (s.route) select({ route: null })
    else if (s.cp) select({ cp: null })
  }, [s.route, s.cp, select])
  const onSelectPort = useCallback(
    (portId: string) => {
      if (s.lp.includes(portId)) {
        set({ lp: [] })
        return
      }
      if (s.up.includes(portId)) {
        set({ up: [] })
        return
      }
      const isLoading = ROUTES.some((r) => r.from.id === portId)
      if (isLoading) set({ lp: [portId], up: [] })
      else set({ up: [portId], lp: [] })
    },
    [s.lp, s.up, set],
  )
  const onToggleMode = useCallback(
    (m: Mode) => set({ mode: s.mode.length === 1 && s.mode[0] === m ? [] : [m] }),
    [s.mode, set],
  )
  const backToMap: Partial<RoutesState> = mapFailed ? {} : { view: mapView }
  const onTableRoute = useCallback(
    (id: string) => {
      setTableOpen(false)
      select({ route: id, ...backToMap })
    },
    [select, mapFailed, mapView],
  )
  const removals = noResult ? removalsOf(s) : []
  const emptyOverlay = noResult ? (
    <div className="rempty-backdrop" role="dialog" aria-modal="true" aria-labelledby="rempty-title">
      <div className="rempty">
        <span className="rempty__icon" aria-hidden="true">
          <MapPinOff size={22} />
        </span>
        <strong id="rempty-title">با این فیلترها مسیری نیست</strong>
        <p>هیچ مسیر نمونه‌ای هم‌زمان با {removals.map((r) => `«${r.label}»`).join(' و ')} جور نیست.</p>
        <div className="rempty__actions">
          {removals.map((r) => (
            <button key={r.label} type="button" className="abtn abtn--secondary abtn--sm" onClick={() => set(r.patch)} disabled={r.n === 0}>
              حذف «{r.label}» · {fa(r.n)} مسیر
            </button>
          ))}
          <button
            type="button"
            className="abtn abtn--primary abtn--sm"
            onClick={() =>
              set({
                goods: [],
                origin: [],
                dest: [],
                mode: [],
                lp: [],
                up: [],
                via: [],
                q: null,
                form: [],
                iran: false,
                from: MONTHS[0],
                to: MONTHS[MONTHS.length - 1],
                month: null,
              })
            }
          >
            پاک کردن همه
          </button>
        </div>
      </div>
    </div>
  ) : null

  const { sideCards, bottomCards, bottomMode } = buildRoutesCards({
    s,
    f,
    hoverCp,
    onHoverCp: setHoverCp,
    select,
    set,
    onTable: () => setTableOpen(true),
  })

  return (
    <div className="routes-page routes-page--glass">
      <PageHeader
        title={route.label}
        description="جریان تجارت کالاهای اساسی از کدام گلوگاه‌ها می‌گذرد و کجا وابسته‌ایم."
        meta={
          <div className="rhead">
            <span className="rhead__data">
              <Database size={14} aria-hidden="true" />
              داده: {gregorianMonth(MONTHS[0])} تا {gregorianMonth(MONTHS[MONTHS.length - 1])} · ماه آخر ناقص
            </span>
          </div>
        }
      />

      <FilterCard s={s} set={set} compact={compact} />

      <p className="visually-hidden" aria-live="polite">
        {hasRouteFilters(f) ? `${fa(routes.length)} مسیر` : ''}
      </p>

      {mapFailed ? (
        <section className="routes-table-shell" aria-label="جدول مسیرها">
          <div className="routes-table-shell__head">
            <div className="routes-table-shell__titles">
              <h2 className="ov-panel__title">جدول مسیرها</h2>
            </div>
          </div>
          <RoutesTable f={f} onRoute={onTableRoute} />
          {emptyOverlay}
        </section>
      ) : (
        <section className="routes-canvas" aria-label="نقشه مسیرها">
          <div className={`routes-canvas__map ${mapView === '3d' ? 'is-globe' : ''}`}>
            <MapView
              view={mapView}
              f={f}
              routes={routes}
              cp={s.cp}
              route={s.route}
              layers={s.layers}
              iran={s.iran}
              cardsOpen
              hoverCp={hoverCp}
              onHoverCp={setHoverCp}
              onSelectCp={onCp}
              onSelectRoute={onRoute}
              onSelectPort={onSelectPort}
              onClearSelection={onClearSelection}
              onMapInteract={closeLegend}
              onMapError={() => setMapFailed(true)}
            >
              {(api) => (
                <>
                  {/* Top-left (RTL end): ViewBar + vertical ZoomColumn */}
                  <div className="routes-float-left-stack">
                    <div className="trends-viewbar-wrap">
                      <ViewBar view={mapView} onView={(v) => set({ view: v })} iran={s.iran} onIran={(on) => set({ iran: on })} iranAvailable={iranAvailable} />
                    </div>

                    <div className="routes-zoom-vertical">
                      <ZoomColumn onIn={api.zoomIn} onOut={api.zoomOut} onLocate={api.locate} />
                    </div>
                  </div>

                  {s.iran && <div className="routes-iran-badge">فقط تجارت‌هایی که مقصدشان بندرهای ایران است</div>}
                </>
              )}
            </MapView>

            <div className="routes-legend-mobile">
              <MapFooter layers={s.layers} onLayers={(layers) => set({ layers })} activeModes={s.mode} onToggleMode={onToggleMode} closeSignal={legendCloseSignal} />
            </div>
          </div>

          <div className="routes-overlay-ui">
            <div className="routes-float-side routes-float-side--stack">
              {sideCards}
            </div>

            <div className="routes-bottom-stack">
              <div className="routes-bottom-controls">
                <div className="routes-legend-desktop">
                  <MapFooter layers={s.layers} onLayers={(layers) => set({ layers })} activeModes={s.mode} onToggleMode={onToggleMode} closeSignal={legendCloseSignal} />
                </div>
              </div>

              {bottomCards && <div className={`routes-float-bottom is-${bottomMode}`}>{bottomCards}</div>}
            </div>
          </div>
          {emptyOverlay}
        </section>
      )}

      {!mapFailed &&
        tableOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="routes-tmodal-layer" dir="rtl">
            <div className="routes-tmodal-scrim" aria-hidden="true" onClick={closeTable} />
            <div
              className="routes-tmodal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="routes-tmodal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <header className="routes-tmodal__head">
                <h2 id="routes-tmodal-title" className="ov-panel__title">
                  جدول مسیرها
                </h2>
                <button type="button" className="routes-tmodal__close" aria-label="بستن جدول مسیرها" onClick={closeTable}>
                  <X size={18} aria-hidden="true" />
                </button>
              </header>
              <RoutesTable f={f} onRoute={onTableRoute} />
            </div>
          </div>,
          document.body,
        )}

      <AlertToast />
    </div>
  )
}

/** For each active route filter: what removing it would bring back */
function removalsOf(s: RoutesState): { label: string; patch: Partial<RoutesState>; n: number }[] {
  const out: { label: string; patch: Partial<RoutesState> }[] = []
  const names = (k: 'origin' | 'dest') => s[k].map((c) => COUNTRY_FA[c] ?? c).join('، ')
  const goodName = (slug: string) => Object.entries(GOOD_SLUG).find(([, v]) => v === slug)?.[0] ?? slug
  if (s.goods.length) out.push({ label: `کالا: ${s.goods.map(goodName).join('، ')}`, patch: { goods: [] } })
  if (s.origin.length) out.push({ label: `مبدأ: ${names('origin')}`, patch: { origin: [] } })
  if (s.dest.length) out.push({ label: `مقصد: ${names('dest')}`, patch: { dest: [] } })
  if (s.mode.length) out.push({ label: `روش حمل: ${s.mode.map((m: Mode) => MODE_LABEL[m]).join('، ')}`, patch: { mode: [] } })
  if (s.via.length) out.push({ label: `گلوگاه: ${s.via.map((v) => chokepointById(v)?.short ?? v).join('، ')}`, patch: { via: [] } })
  if (s.lp.length) out.push({ label: 'بندر بارگیری', patch: { lp: [] } })
  if (s.up.length) out.push({ label: 'بندر تخلیه', patch: { up: [] } })
  if (s.q) out.push({ label: `چارک ${fa(s.q)}`, patch: { q: null } })
  if (s.form.length) out.push({ label: 'شکل محموله', patch: { form: [] } })
  if (s.month) out.push({ label: `ماه: ${persianMonth(s.month)}`, patch: { month: null } })
  else if (s.from !== MONTHS[0] || s.to !== MONTHS[MONTHS.length - 1])
    out.push({ label: 'بازهٔ زمانی', patch: { from: MONTHS[0], to: MONTHS[MONTHS.length - 1] } })
  if (s.iran) out.push({ label: 'به مقصد بنادر ایران', patch: { iran: false } })
  return out.map((x) => ({ ...x, n: filterRoutes({ ...s, ...x.patch }).length }))
}
