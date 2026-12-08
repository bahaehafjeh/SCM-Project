import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import type { ExpressionSpecification, SkySpecification, StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { BarChart2, ChevronDown, ChevronsDown, ChevronsRight, LocateFixed, Minus, MousePointerClick, Plus, TrendingUp } from 'lucide-react'
import type { CalcBasis, CountrySummary, TradeFlow } from '../../data/tradeFlows'
import { COUNTRY_META } from '../../data/tradeFlows'
import { GLOBE_CENTER, MAP_COLORS, MAP_FILES, WORLD_BOUNDS } from '../routes/mapStyle'
import { ViewBar } from '../routes/MapControls'
import { CHOROPLETH_STEPS, CHOROPLETH_STEPS_WEIGHT, NO_DATA_COLOR, formatShare, formatUsd, formatWeight, shareColor } from './trendsFormat'

maplibregl.setWorkerUrl(workerUrl)

const DESKTOP_CAMERA_PADDING = { top: 64, bottom: 260, left: 24, right: 376 }
const TOP_CHARTS_CAMERA_PADDING = { top: 270, bottom: 36, left: 24, right: 200 }
const SIDE_STACK_CAMERA_PADDING = { top: 48, bottom: 48, left: 24, right: 410 }
const COMPACT_CAMERA_PADDING = { top: 56, bottom: 56, left: 20, right: 20 }
const DEG = Math.PI / 180

function isFrontHemisphere(lng: number, lat: number, centerLng: number, centerLat: number, zoom = 1): boolean {
  const phi1 = lat * DEG
  const phi2 = centerLat * DEG
  const dLambda = (lng - centerLng) * DEG
  const cosTheta = Math.sin(phi1) * Math.sin(phi2) + Math.cos(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  const minCos = zoom < 2.2 ? 0.36 : 0.22
  return cosTheta > minCos
}

const GLOBE_SKY: SkySpecification = {
  'sky-color': '#eef2f7',
  'horizon-color': '#b4c6dc',
  'fog-color': '#e2e8f0',
  'sky-horizon-blend': 0.25,
  'horizon-fog-blend': 0.25,
  'atmosphere-blend': 0.12,
}

function choroplethStyle(view: '2d' | '3d'): StyleSpecification {
  return {
    version: 8,
    projection: { type: view === '3d' ? 'globe' : 'mercator' },
    ...(view === '3d' ? { sky: GLOBE_SKY } : {}),
    sources: {
      countries: { type: 'geojson', data: MAP_FILES.countries },
      land: { type: 'geojson', data: MAP_FILES.land },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': '#dfe7f0' } },
      { id: 'land-base', type: 'fill', source: 'land', paint: { 'fill-color': NO_DATA_COLOR } },
      {
        id: 'countries-fill',
        type: 'fill',
        source: 'countries',
        paint: {
          'fill-color': NO_DATA_COLOR,
          'fill-opacity': 0.96,
        },
      },
      {
        id: 'countries-border',
        type: 'line',
        source: 'countries',
        paint: { 'line-color': '#cbd5e1', 'line-width': 0.6 },
      },
      {
        id: 'countries-selected',
        type: 'line',
        source: 'countries',
        filter: ['==', ['get', 'iso'], ''],
        paint: { 'line-color': '#1e293b', 'line-width': 2.2 },
      },
      {
        id: 'coast',
        type: 'line',
        source: 'land',
        paint: { 'line-color': '#b7c7d6', 'line-width': 0.65 },
      },
    ],
  }
}

export function TrendsMap({
  view,
  onView,
  flow,
  basis,
  countries,
  byIso,
  selectedCountry,
  onSelectCountry,
  side,
  bottom,
  trendCard,
  growthCard,
  layoutMode = 'default',
}: {
  view: '2d' | '3d'
  onView: (v: '2d' | '3d') => void
  flow: TradeFlow
  basis: CalcBasis
  countries: CountrySummary[]
  byIso: Record<string, CountrySummary>
  selectedCountry: string | null
  onSelectCountry: (iso3: string | null) => void
  side?: ReactNode
  bottom?: ReactNode
  trendCard?: ReactNode
  growthCard?: ReactNode
  layoutMode?: 'default' | 'top-charts' | 'side-stack' | 'bottom-dock'
}) {
  const mapRef = useRef<MapRef>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [mapFailed, setMapFailed] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [center, setCenter] = useState<[number, number]>([GLOBE_CENTER.longitude, GLOBE_CENTER.latitude])
  const [legendOpen, setLegendOpen] = useState(false)
  const [chartsOpen, setChartsOpen] = useState(true)
  const [dockOpen, setDockOpen] = useState(true)
  const [dockSettled, setDockSettled] = useState(true)
  const [activeStackId, setActiveStackId] = useState<'trend' | 'growth' | null>(null)
  const [labels, setLabels] = useState<{ iso: string; name: string; lng: number; lat: number }[]>([])
  const [centroids, setCentroids] = useState<Record<string, [number, number]>>({})
  const [hover, setHover] = useState<{ x: number; y: number; iso: string; name: string; summary?: CountrySummary } | null>(null)

  const style = useMemo(() => choroplethStyle(view), []) // eslint-disable-line react-hooks/exhaustive-deps

  const getPad = () => {
    if (typeof window === 'undefined' || window.innerWidth < 1100) return COMPACT_CAMERA_PADDING
    if (layoutMode === 'top-charts') return TOP_CHARTS_CAMERA_PADDING
    if (layoutMode === 'side-stack') return SIDE_STACK_CAMERA_PADDING
    return DESKTOP_CAMERA_PADDING
  }

  useEffect(() => {
    Promise.all([fetch(MAP_FILES.countries).then((r) => r.json()), fetch(MAP_FILES.names).then((r) => r.json())])
      .then(([geo, names]: [{ features: { properties: { iso: string; pop: number; lx: number; ly: number } }[] }, Record<string, string>]) => {
        const cents: Record<string, [number, number]> = {}
        for (const f of geo.features) {
          cents[f.properties.iso] = [f.properties.lx, f.properties.ly]
        }
        setCentroids(cents)
        const top = geo.features
          .map((x) => x.properties)
          .filter((x) => names[x.iso])
          .sort((a, b) => b.pop - a.pop)
          .slice(0, 24)
        setLabels(top.map((x) => ({ iso: x.iso, name: names[x.iso], lng: x.lx, lat: x.ly })))
      })
      .catch(() => setLabels([]))
  }, [])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m) return
    m.setProjection({ type: view === '3d' ? 'globe' : 'mercator' })
    m.setSky(view === '3d' ? GLOBE_SKY : {})
  }, [view, loaded])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m || !m.getLayer('countries-fill')) return
    if (countries.length === 0) {
      m.setPaintProperty('countries-fill', 'fill-color', NO_DATA_COLOR)
      return
    }
    const pairs: string[] = []
    for (const c of countries) {
      pairs.push(c.iso3, shareColor(c.sharePct, basis))
    }
    const expr = ['match', ['get', 'iso'], ...pairs, NO_DATA_COLOR] as unknown as ExpressionSpecification
    m.setPaintProperty('countries-fill', 'fill-color', expr)
  }, [loaded, countries, basis])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m || !m.getLayer('countries-selected')) return
    m.setFilter('countries-selected', ['==', ['get', 'iso'], selectedCountry ?? ''])
    if (selectedCountry && centroids[selectedCountry]) {
      m.flyTo({ center: centroids[selectedCountry], zoom: Math.max(m.getZoom(), 2.3), padding: getPad(), duration: 750 })
    }
  }, [loaded, selectedCountry, centroids])

  useEffect(() => {
    if (!dockOpen) {
      setDockSettled(false)
      return
    }
    const timer = window.setTimeout(() => setDockSettled(true), 400)
    return () => window.clearTimeout(timer)
  }, [dockOpen])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(() => mapRef.current?.resize())
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const resetCamera = () => {
    const m = mapRef.current
    if (!m) return
    if (view === '3d') m.flyTo({ center: [GLOBE_CENTER.longitude, GLOBE_CENTER.latitude], zoom: GLOBE_CENTER.zoom, padding: getPad(), duration: 600 })
    else m.fitBounds(WORLD_BOUNDS, { padding: getPad(), duration: 600 })
  }

  useEffect(() => {
    const m = mapRef.current
    if (!loaded || !m || selectedCountry) return
    const pad = getPad()
    if (view === '3d') {
      m.flyTo({ center: [GLOBE_CENTER.longitude, GLOBE_CENTER.latitude], zoom: GLOBE_CENTER.zoom, padding: pad, duration: 550 })
    } else {
      m.fitBounds(WORLD_BOUNDS, { padding: pad, duration: 550 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, layoutMode, view])

  const onMove = (e: MapLayerMouseEvent) => {
    const feat = e.features?.[0]
    if (!feat) return setHover(null)
    const iso = String((feat.properties as { iso?: string })?.iso ?? '')
    if (!iso) return setHover(null)
    const summary = byIso[iso]
    if (!summary) return setHover(null)
    const faName = summary.nameFa ?? COUNTRY_META[iso] ?? String((feat.properties as { name?: string })?.name ?? iso)
    setHover({ x: e.point.x, y: e.point.y, iso, name: faName, summary })
  }

  const onClick = (e: MapLayerMouseEvent) => {
    const feat = e.features?.[0]
    if (!feat) {
      onSelectCountry(null)
      return
    }
    const iso = String((feat.properties as { iso?: string })?.iso ?? '')
    if (iso && byIso[iso]) {
      onSelectCountry(selectedCountry === iso ? null : iso)
    }
  }

  const legendSteps = basis === 'weight' ? CHOROPLETH_STEPS_WEIGHT : CHOROPLETH_STEPS

  const legendBox = (
    <div className={`trends-legend-box ${legendOpen ? 'is-open' : ''} ${basis === 'weight' ? 'is-weight' : ''}`}>
      <div className="trends-legend-collapse" aria-hidden={!legendOpen}>
        <div className="trends-legend-track">
          <div className="trends-legend-panel" aria-label="راهنمای نقشه سهم جهانی">
            <span className="trends-legend__title">
              {basis === 'value'
                ? `سهم از ارزش ${flow === 'import' ? 'واردات' : 'صادرات'} جهانی`
                : `سهم از وزن ${flow === 'import' ? 'واردات' : 'صادرات'} جهانی`}
            </span>
            <div className="trends-legend__scale">
              <div className="trends-legend__steps">
                {[...legendSteps].reverse().map((step) => (
                  <span key={step.label} className="trends-legend__step" style={{ background: step.color }} />
                ))}
              </div>
              <div className="trends-legend__ticks">
                <span>۰</span>
                <span>۱</span>
                <span>۵</span>
                <span>۱۰</span>
                <span>۲۰</span>
                <span>۵۰</span>
                <span>۱۰۰٪</span>
              </div>
            </div>
            <span className="trends-legend__nodata">
              <span className="trends-legend__swatch--nodata" aria-hidden="true" />
              بدون داده
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="trends-legend-toggle"
        aria-expanded={legendOpen}
        onClick={() => setLegendOpen((o) => !o)}
      >
        <ChevronsRight size={14} className="trends-legend-toggle__arrows" aria-hidden="true" />
        <span>راهنمای نقشه</span>
      </button>
    </div>
  )

  return (
    <section className="trends-canvas" aria-label="نقشه جریان تجارت">
      <div ref={stageRef} className={`trends-canvas__map ${view === '3d' ? 'is-globe' : ''}`} style={{ ['--map-label' as string]: MAP_COLORS.countryLabel }}>
        {mapFailed ? (
          <div className="trends-map-fallback">نقشه در این مرورگر در دسترس نیست؛ می‌توانید از فهرست کشورها و نمودارها استفاده کنید.</div>
        ) : (
          <Map
            ref={mapRef}
            mapLib={maplibregl}
            initialViewState={
              view === '3d'
                ? { ...GLOBE_CENTER, padding: getPad() }
                : { bounds: WORLD_BOUNDS, fitBoundsOptions: { padding: getPad() } }
            }
            mapStyle={style}
            interactiveLayerIds={['countries-fill']}
            renderWorldCopies={false}
            cursor={hover?.summary ? 'pointer' : 'grab'}
            attributionControl={false}
            onLoad={(e) => {
              const m = e.target
              m.setTransformConstrain((lngLat, z) => {
                const isGlobe = m.getProjection()?.type === 'globe'
                return {
                  center: new maplibregl.LngLat(
                    isGlobe ? lngLat.lng : Math.max(-175, Math.min(175, lngLat.lng)),
                    Math.max(isGlobe ? -82 : -72, Math.min(isGlobe ? 82 : 72, lngLat.lat)),
                  ),
                  zoom: Math.max(0.85, Math.min(8, z)),
                }
              })
              const c = m.getCenter()
              setLoaded(true)
              setZoom(m.getZoom())
              setCenter([c.lng, c.lat])
            }}
            onMove={(e) => setCenter([e.viewState.longitude, e.viewState.latitude])}
            onZoom={(e) => setZoom(e.viewState.zoom)}
            onError={(e) => {
              if (/webgl/i.test(String(e.error?.message ?? ''))) setMapFailed(true)
            }}
            onMouseMove={onMove}
            onMouseLeave={() => setHover(null)}
            onClick={onClick}
            style={{ position: 'absolute', inset: 0 }}
          >
            <Source id="hover-outline" type="geojson" data={{ type: 'FeatureCollection', features: [] }}>
              <Layer id="hover-outline-line" type="line" paint={{ 'line-color': basis === 'weight' ? '#d93600' : '#375dd9', 'line-width': 1.5 }} />
            </Source>
            {zoom >= (view === '3d' ? 1.05 : 1.15) &&
              labels
                .filter((l) => view === '2d' || isFrontHemisphere(l.lng, l.lat, center[0], center[1], zoom))
                .map((l) => {
                  const isDarkFill = (byIso[l.iso]?.sharePct ?? 0) >= 20
                  return (
                    <Marker key={l.iso} longitude={l.lng} latitude={l.lat} anchor="center" opacityWhenCovered="0" style={{ pointerEvents: 'none' }}>
                      <span className={`rmap__country ${isDarkFill ? 'is-dark-fill' : ''}`}>{l.name}</span>
                    </Marker>
                  )
                })}
          </Map>
        )}

        {hover && hover.summary && (() => {
          const metricLabel =
            basis === 'value'
              ? flow === 'import'
                ? 'ارزش واردات'
                : 'ارزش صادرات'
              : flow === 'import'
                ? 'وزن واردات'
                : 'وزن صادرات'
          const formatted =
            basis === 'value'
              ? formatUsd(hover.summary.totalValueUsd)
              : formatWeight(hover.summary.totalWeightTonnes)
          return (
            <div
              className="trends-maptip chart-tip"
              dir="rtl"
              style={{
                left: Math.max(12, Math.min(hover.x + 14, (stageRef.current?.clientWidth ?? 600) - 230)),
                top: Math.max(12, Math.min(hover.y + 12, (stageRef.current?.clientHeight ?? 400) - 140)),
              }}
              role="tooltip"
            >
              <p className="chart-tip__label">{hover.name}</p>
              <ul className="chart-tip__list">
                <li>
                  <span className="chart-tip__name">{metricLabel}</span>
                  <span className="chart-tip__value">
                    {formatted.value} {formatted.unit}
                  </span>
                </li>
                <li>
                  <span className="chart-tip__name">سهم از {flow === 'import' ? 'واردات' : 'صادرات'}</span>
                  <span className="chart-tip__value">{formatShare(hover.summary.sharePct)}</span>
                </li>
              </ul>
              <p className="chart-tip__foot">
                <MousePointerClick size={13} aria-hidden="true" /> کلیک برای مشاهده جزئیات
              </p>
            </div>
          )
        })()}

        {/* Top-left (RTL end): 2D/3D bar, with vertical zoom & reset column directly below it */}
        <div className="trends-float-left-stack" onMouseEnter={() => setHover(null)}>
          <div className="trends-viewbar-wrap">
            <ViewBar view={view} onView={(v) => onView(v === '3d' ? '3d' : '2d')} iran={false} onIran={() => {}} iranAvailable={false} showIran={false} showTable={false} />
          </div>

          <div className="trends-zoom-vertical" role="group" aria-label="کنترل‌های بزرگ‌نمایی نقشه">
            <button type="button" className="trends-icon-btn" onClick={() => mapRef.current?.zoomIn()} aria-label="بزرگ‌نمایی" title="بزرگ‌نمایی">
              <Plus size={15} aria-hidden="true" />
            </button>
            <button type="button" className="trends-icon-btn" onClick={() => mapRef.current?.zoomOut()} aria-label="کوچک‌نمایی" title="کوچک‌نمایی">
              <Minus size={15} aria-hidden="true" />
            </button>
            <button type="button" className="trends-icon-btn" onClick={resetCamera} aria-label="بازگشت به نمای جهان" title="بازگشت به نمای جهان">
              <LocateFixed size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mobile/tablet inline map legend fallback inside map box */}
        <div className="trends-legend-mobile" onMouseEnter={() => setHover(null)}>
          {legendBox}
        </div>
      </div>

      {/* Floating glass side panel & bottom dock (horizontal legend + charts) */}
      <div className="trends-overlay-ui">
        {layoutMode === 'top-charts' ? (
          <>
            <div className="trends-float-side trends-float-side--with-charts" onMouseEnter={() => setHover(null)}>
              <div className="trends-float-side__main">{side}</div>

              <div className={`trends-side-charts-wrap ${chartsOpen ? 'is-open' : ''} ${basis === 'weight' ? 'is-weight' : ''}`}>
                <button
                  type="button"
                  className="trends-side-charts-toggle"
                  aria-expanded={chartsOpen}
                  aria-label={chartsOpen ? 'بستن نمودارهای روند و رشد ماهانه' : 'نمایش نمودارهای روند و رشد ماهانه'}
                  title={chartsOpen ? 'بستن نمودارهای روند و رشد' : 'نمایش نمودارهای روند و رشد'}
                  onClick={() => setChartsOpen((o) => !o)}
                >
                  <ChevronsRight size={15} className="trends-side-charts-toggle__arrows" aria-hidden="true" />
                </button>

                <div className="trends-side-charts-collapse" aria-hidden={!chartsOpen}>
                  <div className="trends-side-charts-grid">{bottom}</div>
                </div>
              </div>
            </div>

            <div className="trends-bottom-stack">
              <div className="trends-legend-desktop" onMouseEnter={() => setHover(null)}>
                {legendBox}
              </div>
            </div>
          </>
        ) : layoutMode === 'side-stack' ? (
          <>
            <div className="trends-float-side trends-float-side--stack" onMouseEnter={() => setHover(null)}>
              <div className="trends-float-side__stack-card">{side}</div>

              <div className={`trends-stack-launcher ${basis === 'weight' ? 'is-weight' : ''}`} role="tablist" aria-label="نمودارهای زیر کارت">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeStackId === 'trend'}
                  className={`trends-stack-tab ${activeStackId === 'trend' ? 'is-active' : ''}`}
                  onClick={() => setActiveStackId((cur) => (cur === 'trend' ? null : 'trend'))}
                >
                  <TrendingUp size={14} aria-hidden="true" />
                  <span>روند ماهانه</span>
                  <ChevronDown size={13} className="trends-stack-tab__chev" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeStackId === 'growth'}
                  className={`trends-stack-tab ${activeStackId === 'growth' ? 'is-active' : ''}`}
                  onClick={() => setActiveStackId((cur) => (cur === 'growth' ? null : 'growth'))}
                >
                  <BarChart2 size={14} aria-hidden="true" />
                  <span>رشد ماهانه</span>
                  <ChevronDown size={13} className="trends-stack-tab__chev" aria-hidden="true" />
                </button>
              </div>

              {activeStackId && (
                <div className="trends-stack-panel">
                  {activeStackId === 'trend' ? trendCard : growthCard}
                </div>
              )}
            </div>

            <div className="trends-bottom-stack">
              <div className="trends-legend-desktop" onMouseEnter={() => setHover(null)}>
                {legendBox}
              </div>
            </div>
          </>
        ) : layoutMode === 'bottom-dock' ? (
          <>
            <div className="trends-float-side" onMouseEnter={() => setHover(null)}>
              {side}
            </div>
            <div className="trends-bottom-stack">
              <div className="trends-legend-desktop" onMouseEnter={() => setHover(null)}>
                {legendBox}
              </div>
              <div
                className={`trends-dock ${dockOpen ? 'is-open' : ''} ${dockSettled ? 'is-settled' : ''}`}
                onMouseEnter={() => setHover(null)}
              >
                <div className="trends-dock-tray">
                  <button
                    type="button"
                    className="trends-dock__handle"
                    aria-expanded={dockOpen}
                    aria-label={dockOpen ? 'بستن پنل نمودارهای پایین' : 'باز کردن پنل نمودارهای پایین'}
                    title={dockOpen ? 'بستن نمودارهای پایین' : 'نمایش نمودارهای پایین'}
                    onClick={() => setDockOpen((o) => !o)}
                  >
                    <ChevronsDown size={15} className="trends-dock__chevrons" aria-hidden="true" />
                  </button>
                  <div
                    className="trends-dock-collapse"
                    aria-hidden={!dockOpen}
                    onTransitionEnd={(e) => {
                      if (e.target === e.currentTarget && dockOpen) setDockSettled(true)
                    }}
                  >
                    <div className="trends-dock-track">
                      <div className="trends-dock-grid">{bottom}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="trends-float-side" onMouseEnter={() => setHover(null)}>
              {side}
            </div>
            <div className="trends-bottom-stack">
              <div className="trends-legend-desktop" onMouseEnter={() => setHover(null)}>
                {legendBox}
              </div>
              <div className="trends-float-bottom" onMouseEnter={() => setHover(null)}>
                {bottom}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
