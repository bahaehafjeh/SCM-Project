import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { BarChart2, ChevronDown, ChevronsRight, LocateFixed, Minus, MousePointerClick, Plus, TrendingUp } from '../../components/ui/icons'
import { CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import type { CalcBasis, CountrySummary, TradeFlow, TradeTimeHorizon } from '../../data/tradeFlows'
import { COUNTRY_META } from '../../data/tradeFlows'
import { useIsDarkTheme } from '../../lib/useIsDarkTheme'
import { GLOBE_CENTER, MAP_FILES, WORLD_BOUNDS, mapColorsFor, readMapBounds, selectVisibleCountryLabels, skyFor } from '../routes/mapStyle'
import type { CountryLabel, MapBoundsBox } from '../routes/mapStyle'
import { ViewBar } from '../routes/MapControls'
import { NO_DATA_COLOR, NO_DATA_COLOR_DARK, choroplethStepsFor, formatShare, formatUsd, formatWeight, shareColor } from './trendsFormat'

maplibregl.setWorkerUrl(workerUrl)

const DESKTOP_CAMERA_PADDING = { top: 48, bottom: 48, left: 24, right: 410 }
const COMPACT_CAMERA_PADDING = { top: 56, bottom: 56, left: 20, right: 20 }

function choroplethStyle(view: '2d' | '3d', dark = false): StyleSpecification {
  const palette = mapColorsFor(dark)
  const noData = dark ? NO_DATA_COLOR_DARK : NO_DATA_COLOR
  return {
    version: 8,
    projection: { type: view === '3d' ? 'globe' : 'mercator' },
    ...(view === '3d' ? { sky: skyFor(dark) } : {}),
    sources: {
      countries: { type: 'geojson', data: MAP_FILES.countries },
      land: { type: 'geojson', data: MAP_FILES.land },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': palette.ocean } },
      { id: 'land-base', type: 'fill', source: 'land', paint: { 'fill-color': noData } },
      {
        id: 'countries-fill',
        type: 'fill',
        source: 'countries',
        paint: {
          'fill-color': noData,
          'fill-opacity': 0.96,
        },
      },
      {
        id: 'countries-border',
        type: 'line',
        source: 'countries',
        paint: { 'line-color': palette.border, 'line-width': dark ? 0.7 : 0.6 },
      },
      {
        id: 'coast',
        type: 'line',
        source: 'land',
        paint: { 'line-color': palette.coast, 'line-width': dark ? 0.8 : 0.65 },
      },
      {
        id: 'countries-selected',
        type: 'line',
        source: 'countries',
        filter: ['==', ['get', 'iso'], ''],
        paint: { 'line-color': dark ? '#f1f5f9' : '#1e293b', 'line-width': 2.2 },
      },
    ],
  }
}

export function TrendsMap({
  view,
  onView,
  flow,
  basis,
  horizon = '12m',
  countries,
  byIso,
  selectedCountry,
  onSelectCountry,
  side,
  trendCard,
  growthCard,
}: {
  view: '2d' | '3d'
  onView: (v: '2d' | '3d') => void
  flow: TradeFlow
  basis: CalcBasis
  horizon?: TradeTimeHorizon
  countries: CountrySummary[]
  byIso: Record<string, CountrySummary>
  selectedCountry: string | null
  onSelectCountry: (iso3: string | null) => void
  side?: ReactNode
  trendCard?: ReactNode
  growthCard?: ReactNode
}) {
  const mapRef = useRef<MapRef>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [mapFailed, setMapFailed] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [center, setCenter] = useState<[number, number]>([GLOBE_CENTER.longitude, GLOBE_CENTER.latitude])
  const [bounds, setBounds] = useState<MapBoundsBox | null>(null)
  const [legendOpen, setLegendOpen] = useState(false)
  const [activeStackId, setActiveStackId] = useState<'trend' | 'growth' | null>(null)
  const [labels, setLabels] = useState<CountryLabel[]>([])
  const [centroids, setCentroids] = useState<Record<string, [number, number]>>({})
  const [hover, setHover] = useState<{ x: number; y: number; iso: string; name: string; summary?: CountrySummary } | null>(null)

  const isDark = useIsDarkTheme()
  const style = useMemo(() => choroplethStyle(view, isDark), []) // eslint-disable-line react-hooks/exhaustive-deps

  const getPad = () => {
    if (typeof window === 'undefined' || window.innerWidth < 1100) return COMPACT_CAMERA_PADDING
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
        const ordered = geo.features
          .map((x) => x.properties)
          .filter((x) => names[x.iso])
          .sort((a, b) => b.pop - a.pop)
        setLabels(ordered.map((x) => ({ iso: x.iso, name: names[x.iso], lng: x.lx, lat: x.ly, pop: x.pop })))
      })
      .catch(() => setLabels([]))
  }, [])

  useEffect(() => {
    setLegendOpen(false)
  }, [selectedCountry, view])

  useEffect(() => {
    if (!legendOpen) return
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (!target?.closest?.('.trends-legend-box')) {
        setLegendOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegendOpen(false)
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [legendOpen])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m) return
    m.setProjection({ type: view === '3d' ? 'globe' : 'mercator' })
    m.setSky(view === '3d' ? skyFor(isDark) : {})
  }, [view, isDark, loaded])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m) return
    const palette = mapColorsFor(isDark)
    const noData = isDark ? NO_DATA_COLOR_DARK : NO_DATA_COLOR
    if (m.getLayer('ocean')) m.setPaintProperty('ocean', 'background-color', palette.ocean)
    if (m.getLayer('land-base')) m.setPaintProperty('land-base', 'fill-color', noData)
    if (m.getLayer('countries-border')) {
      m.setPaintProperty('countries-border', 'line-color', palette.border)
      m.setPaintProperty('countries-border', 'line-width', isDark ? 0.7 : 0.6)
    }
    if (m.getLayer('coast')) {
      m.setPaintProperty('coast', 'line-color', palette.coast)
      m.setPaintProperty('coast', 'line-width', isDark ? 0.8 : 0.65)
    }
    if (m.getLayer('countries-selected')) {
      m.setPaintProperty('countries-selected', 'line-color', isDark ? '#f1f5f9' : '#1e293b')
    }
  }, [loaded, isDark])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m || !m.getLayer('countries-fill')) return
    const noData = isDark ? NO_DATA_COLOR_DARK : NO_DATA_COLOR
    if (countries.length === 0) {
      m.setPaintProperty('countries-fill', 'fill-color', noData)
      return
    }
    const pairs: string[] = []
    for (const c of countries) {
      pairs.push(c.iso3, shareColor(c.sharePct, basis, isDark))
    }
    const expr = ['match', ['get', 'iso'], ...pairs, noData] as unknown as ExpressionSpecification
    m.setPaintProperty('countries-fill', 'fill-color', expr)
  }, [loaded, countries, basis, isDark])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m || !m.getLayer('countries-selected')) return
    m.setFilter('countries-selected', ['==', ['get', 'iso'], selectedCountry ?? ''])
    if (selectedCountry && centroids[selectedCountry]) {
      m.flyTo({ center: centroids[selectedCountry], zoom: Math.max(m.getZoom(), 2.3), padding: getPad(), duration: 750 })
    }
  }, [loaded, selectedCountry, centroids])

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
  }, [loaded, view])

  const resolveCountryIso = (e: MapLayerMouseEvent): { iso: string; name?: string } | null => {
    const direct = e.features?.find((f) => {
      const iso = String((f.properties as { iso?: string })?.iso ?? '')
      return Boolean(iso && byIso[iso])
    }) ?? e.features?.[0]
    if (direct) {
      const iso = String((direct.properties as { iso?: string })?.iso ?? '')
      if (iso && byIso[iso]) {
        return { iso, name: (direct.properties as { name?: string })?.name }
      }
    }
    const m = mapRef.current?.getMap()
    if (!m || !m.getLayer('countries-fill')) return null
    const pad = 4
    const hits = m.queryRenderedFeatures(
      [
        [e.point.x - pad, e.point.y - pad],
        [e.point.x + pad, e.point.y + pad],
      ],
      { layers: ['countries-fill'] },
    )
    const match = hits.find((f) => {
      const iso = String((f.properties as { iso?: string })?.iso ?? '')
      return Boolean(iso && byIso[iso])
    })
    if (!match) return null
    return {
      iso: String((match.properties as { iso?: string })?.iso ?? ''),
      name: (match.properties as { name?: string })?.name,
    }
  }

  const onMove = (e: MapLayerMouseEvent) => {
    const resolved = resolveCountryIso(e)
    if (!resolved) return setHover(null)
    const summary = byIso[resolved.iso]
    if (!summary) return setHover(null)
    const faName = summary.nameFa ?? COUNTRY_META[resolved.iso] ?? String(resolved.name ?? resolved.iso)
    setHover({ x: e.point.x, y: e.point.y, iso: resolved.iso, name: faName, summary })
  }

  const onClick = (e: MapLayerMouseEvent) => {
    setLegendOpen(false)
    const resolved = resolveCountryIso(e)
    if (!resolved) {
      onSelectCountry(null)
      return
    }
    if (byIso[resolved.iso]) {
      onSelectCountry(selectedCountry === resolved.iso ? null : resolved.iso)
    }
  }

  const legendSteps = choroplethStepsFor(basis, isDark)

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
      <div ref={stageRef} className={`trends-canvas__map ${view === '3d' ? 'is-globe' : ''}`} style={{ ['--map-label' as string]: mapColorsFor(isDark).countryLabel }}>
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
              setBounds(readMapBounds(m))
            }}
            onMove={(e) => {
              setCenter([e.viewState.longitude, e.viewState.latitude])
              setZoom(e.viewState.zoom)
              setBounds(readMapBounds(e.target))
            }}
            onDragStart={() => setLegendOpen(false)}
            onWheel={() => setLegendOpen(false)}
            onError={(e) => {
              if (/webgl/i.test(String(e.error?.message ?? ''))) setMapFailed(true)
            }}
            onMouseMove={onMove}
            onMouseLeave={() => setHover(null)}
            onClick={onClick}
            style={{ position: 'absolute', inset: 0 }}
          >
            <Source id="hover-outline" type="geojson" data={{ type: 'FeatureCollection', features: [] }}>
              <Layer
                id="hover-outline-line"
                type="line"
                paint={{
                  'line-color': basis === 'weight' ? (isDark ? '#fb923c' : '#d93600') : (isDark ? '#60a5fa' : '#375dd9'),
                  'line-width': 1.6,
                }}
              />
            </Source>
            {selectVisibleCountryLabels(labels, { view, zoom, center, bounds }).map((l) => {
              const isDarkFill = (byIso[l.iso]?.sharePct ?? 0) >= 20
              return (
                <Marker key={l.iso} longitude={l.lng} latitude={l.lat} anchor="center" opacityWhenCovered={view === '3d' ? '0' : undefined} style={{ pointerEvents: 'none' }}>
                  <span className={`rmap__country ${isDarkFill ? 'is-dark-fill' : ''}`}>{l.name}</span>
                </Marker>
              )
            })}
          </Map>
        )}

        {hover && hover.summary && (() => {
          const rect = stageRef.current?.getBoundingClientRect()
          if (!rect) return null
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
            <CursorTooltipPortal x={rect.left + hover.x} y={rect.top + hover.y} className="trends-page">
              <div className="trends-maptip chart-tip" role="tooltip">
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
            </CursorTooltipPortal>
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

      {/* Floating glass side panel with expandable charts directly underneath & map legend */}
      <div className="trends-overlay-ui">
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
              <span>{horizon === '7y' ? 'روند سالانه' : 'روند ماهانه'}</span>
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
              <span>{horizon === '7y' ? 'رشد سالانه' : 'رشد ماهانه'}</span>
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
      </div>
    </section>
  )
}
