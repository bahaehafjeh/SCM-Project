import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import type { ExpressionSpecification, SkySpecification, StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { ChevronsRight, LocateFixed, Minus, Plus } from 'lucide-react'
import type { CountrySummary, TradeFlow } from '../../data/tradeFlows'
import { COUNTRY_META } from '../../data/tradeFlows'
import { GLOBE_CENTER, MAP_COLORS, MAP_FILES, WORLD_BOUNDS } from '../routes/mapStyle'
import { ViewBar } from '../routes/MapControls'
import { CHOROPLETH_STEPS, NO_DATA_COLOR, formatShare, formatUsd, shareColor } from './trendsFormat'

maplibregl.setWorkerUrl(workerUrl)

const DESKTOP_CAMERA_PADDING = { top: 64, bottom: 260, left: 24, right: 320 }
const COMPACT_CAMERA_PADDING = { top: 56, bottom: 56, left: 20, right: 20 }
const DEG = Math.PI / 180
const RAD = 180 / Math.PI
const FOCUS_COUNTRY_COLOR = '#1d3173'

function isFrontHemisphere(lng: number, lat: number, centerLng: number, centerLat: number): boolean {
  const phi1 = lat * DEG
  const phi2 = centerLat * DEG
  const dLambda = (lng - centerLng) * DEG
  const cosTheta = Math.sin(phi1) * Math.sin(phi2) + Math.cos(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  return cosTheta > 0.24
}

/**
 * Computes great-circle points between [lng1, lat1] and [lng2, lat2] and splits
 * across the antimeridian (±180°) so neither 2D Mercator nor 3D Globe draws seam streaks.
 */
function buildGreatCircleSegments(from: [number, number], to: [number, number], steps = 36): [number, number][][] {
  const lon1 = from[0] * DEG
  const lat1 = from[1] * DEG
  const lon2 = to[0] * DEG
  const lat2 = to[1] * DEG

  const x1 = Math.cos(lat1) * Math.cos(lon1)
  const y1 = Math.cos(lat1) * Math.sin(lon1)
  const z1 = Math.sin(lat1)

  const x2 = Math.cos(lat2) * Math.cos(lon2)
  const y2 = Math.cos(lat2) * Math.sin(lon2)
  const z2 = Math.sin(lat2)

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2))
  const omega = Math.acos(dot)
  const raw: [number, number][] = []

  if (omega < 1e-4) {
    raw.push(from, to)
  } else {
    const sinOmega = Math.sin(omega)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const a = Math.sin((1 - t) * omega) / sinOmega
      const b = Math.sin(t * omega) / sinOmega
      const x = a * x1 + b * x2
      const y = a * y1 + b * y2
      const z = a * z1 + b * z2
      const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD
      const lng = Math.atan2(y, x) * RAD
      raw.push([lng, lat])
    }
  }

  const segments: [number, number][][] = [[]]
  for (let i = 0; i < raw.length; i++) {
    const pt = raw[i]
    const seg = segments[segments.length - 1]
    if (seg.length > 0) {
      const prev = seg[seg.length - 1]
      if (Math.abs(pt[0] - prev[0]) > 180) {
        segments.push([pt])
        continue
      }
    }
    seg.push(pt)
  }
  return segments.filter((s) => s.length >= 2)
}

const GLOBE_SKY: SkySpecification = {
  'sky-color': '#edf3f8',
  'horizon-color': '#93bbe0',
  'fog-color': '#dce9f4',
  'sky-horizon-blend': 0.25,
  'horizon-fog-blend': 0.25,
  'atmosphere-blend': 0.12,
}

function performanceMapStyle(view: '2d' | '3d'): StyleSpecification {
  return {
    version: 8,
    projection: { type: view === '3d' ? 'globe' : 'mercator' },
    ...(view === '3d' ? { sky: GLOBE_SKY } : {}),
    sources: {
      countries: { type: 'geojson', data: MAP_FILES.countries },
      land: { type: 'geojson', data: MAP_FILES.land },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': '#cbe6f7' } },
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
        paint: { 'line-color': '#0f172a', 'line-width': 2.2 },
      },
      {
        id: 'countries-partner-hover',
        type: 'line',
        source: 'countries',
        filter: ['==', ['get', 'iso'], ''],
        paint: { 'line-color': '#1d3173', 'line-width': 1.8 },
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

export function PerformanceMap({
  view,
  onView,
  flow,
  country,
  byIso,
  visiblePartners,
  hoverPartner,
  onHoverPartner,
  onSelectCountry,
  side,
  bottom,
}: {
  view: '2d' | '3d'
  onView: (v: '2d' | '3d') => void
  flow: TradeFlow
  country: CountrySummary
  byIso: Record<string, CountrySummary>
  visiblePartners: CountrySummary['partners']
  hoverPartner: string | null
  onHoverPartner: (iso3: string | null) => void
  onSelectCountry: (iso3: string) => void
  side?: ReactNode
  bottom?: ReactNode
}) {
  const mapRef = useRef<MapRef>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [mapFailed, setMapFailed] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [center, setCenter] = useState<[number, number]>([GLOBE_CENTER.longitude, GLOBE_CENTER.latitude])
  const [legendOpen, setLegendOpen] = useState(false)
  const [labels, setLabels] = useState<{ iso: string; name: string; lng: number; lat: number }[]>([])
  const [centroids, setCentroids] = useState<Record<string, [number, number]>>({})
  const [hoverTip, setHoverTip] = useState<{
    x: number
    y: number
    iso: string
    name: string
    isFocus: boolean
    partner?: CountrySummary['partners'][number]
    globalSummary?: CountrySummary
  } | null>(null)

  const style = useMemo(() => performanceMapStyle(view), []) // eslint-disable-line react-hooks/exhaustive-deps

  const partnerMap = useMemo(() => Object.fromEntries(visiblePartners.map((p) => [p.iso3, p])), [visiblePartners])

  const getPad = () => (typeof window !== 'undefined' && window.innerWidth >= 1100 ? DESKTOP_CAMERA_PADDING : COMPACT_CAMERA_PADDING)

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
    const pairs: string[] = [country.iso3, FOCUS_COUNTRY_COLOR]
    for (const p of visiblePartners) {
      if (p.iso3 === country.iso3) continue
      pairs.push(p.iso3, shareColor(p.sharePct, 'value'))
    }
    const expr = ['match', ['get', 'iso'], ...pairs, NO_DATA_COLOR] as unknown as ExpressionSpecification
    m.setPaintProperty('countries-fill', 'fill-color', expr)
  }, [loaded, country.iso3, visiblePartners])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m || !m.getLayer('countries-selected')) return
    m.setFilter('countries-selected', ['==', ['get', 'iso'], country.iso3])
    if (centroids[country.iso3]) {
      m.flyTo({ center: centroids[country.iso3], zoom: Math.max(m.getZoom(), 2.15), padding: getPad(), duration: 750 })
    }
  }, [loaded, country.iso3, centroids])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m || !m.getLayer('countries-partner-hover')) return
    m.setFilter('countries-partner-hover', ['==', ['get', 'iso'], hoverPartner ?? ''])
  }, [loaded, hoverPartner])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(() => mapRef.current?.resize())
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const arcsGeo = useMemo(() => {
    const origin = centroids[country.iso3]
    if (!origin) return { type: 'FeatureCollection' as const, features: [] }
    const anyHover = hoverPartner ? 1 : 0
    const features = visiblePartners.flatMap((p) => {
      const target = centroids[p.iso3]
      if (!target) return []
      const hovered = hoverPartner === p.iso3 ? 1 : 0
      const segs = flow === 'import' ? buildGreatCircleSegments(target, origin) : buildGreatCircleSegments(origin, target)
      return [
        {
          type: 'Feature' as const,
          properties: {
            iso3: p.iso3,
            share: p.sharePct,
            hovered,
            anyHover,
          },
          geometry: {
            type: 'MultiLineString' as const,
            coordinates: segs,
          },
        },
      ]
    })
    return { type: 'FeatureCollection' as const, features }
  }, [centroids, country.iso3, visiblePartners, hoverPartner, flow])

  const nodesGeo = useMemo(() => {
    const origin = centroids[country.iso3]
    const anyHover = hoverPartner ? 1 : 0
    const features: {
      type: 'Feature'
      properties: { iso3: string; share: number; hovered: number; anyHover: number; isFocus: number }
      geometry: { type: 'Point'; coordinates: [number, number] }
    }[] = []

    if (origin) {
      features.push({
        type: 'Feature',
        properties: { iso3: country.iso3, share: 50, hovered: 0, anyHover, isFocus: 1 },
        geometry: { type: 'Point', coordinates: origin },
      })
    }

    for (const p of visiblePartners) {
      const pt = centroids[p.iso3]
      if (!pt) continue
      features.push({
        type: 'Feature',
        properties: {
          iso3: p.iso3,
          share: p.sharePct,
          hovered: hoverPartner === p.iso3 ? 1 : 0,
          anyHover,
          isFocus: 0,
        },
        geometry: { type: 'Point', coordinates: pt },
      })
    }

    return { type: 'FeatureCollection' as const, features }
  }, [centroids, country.iso3, visiblePartners, hoverPartner])

  const resetCamera = () => {
    const m = mapRef.current
    if (!m) return
    if (view === '3d') m.flyTo({ center: [GLOBE_CENTER.longitude, GLOBE_CENTER.latitude], zoom: GLOBE_CENTER.zoom, padding: getPad(), duration: 600 })
    else m.fitBounds(WORLD_BOUNDS, { padding: getPad(), duration: 600 })
  }

  const onMove = (e: MapLayerMouseEvent) => {
    const feat = e.features?.[0]
    if (!feat) {
      setHoverTip(null)
      onHoverPartner(null)
      return
    }
    const iso = String((feat.properties as { iso?: string })?.iso ?? '')
    if (!iso) {
      setHoverTip(null)
      onHoverPartner(null)
      return
    }
    const partner = partnerMap[iso]
    const isFocus = iso === country.iso3
    const globalSummary = byIso[iso]
    const faName = partner?.nameFa ?? globalSummary?.nameFa ?? COUNTRY_META[iso] ?? String((feat.properties as { name?: string })?.name ?? iso)
    onHoverPartner(partner ? iso : null)
    setHoverTip({ x: e.point.x, y: e.point.y, iso, name: faName, isFocus, partner, globalSummary })
  }

  const onClick = (e: MapLayerMouseEvent) => {
    const feat = e.features?.[0]
    if (!feat) return
    const iso = String((feat.properties as { iso?: string })?.iso ?? '')
    if (iso && iso !== country.iso3 && byIso[iso]) {
      onSelectCountry(iso)
    }
  }

  const flowLabel = flow === 'import' ? 'واردات' : 'صادرات'

  const legendBox = (
    <div className={`trends-legend-box ${legendOpen ? 'is-open' : ''}`}>
      <div className="trends-legend-collapse" aria-hidden={!legendOpen}>
        <div className="trends-legend-panel" aria-label="راهنمای نقشه شرکای تجاری">
          <span className="trends-legend__title">سهم شرکا در {flowLabel}</span>
          <span className="trends-legend__focus">
            <span className="trends-legend__swatch--focus" aria-hidden="true" />
            کشور منتخب
          </span>
          <div className="trends-legend__scale">
            <div className="trends-legend__steps">
              {[...CHOROPLETH_STEPS].reverse().map((step) => (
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
            سایر
          </span>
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
    <section className="trends-canvas" aria-label={`نقشه شرکای تجاری ${country.nameFa}`}>
      <div ref={stageRef} className={`trends-canvas__map ${view === '3d' ? 'is-globe' : ''}`} style={{ ['--map-label' as string]: MAP_COLORS.countryLabel }}>
        {mapFailed ? (
          <div className="trends-map-fallback">نقشه در این مرورگر در دسترس نیست؛ می‌توانید از فهرست شرکا و نمودارها استفاده کنید.</div>
        ) : (
          <Map
            ref={mapRef}
            mapLib={maplibregl}
            initialViewState={view === '3d' ? GLOBE_CENTER : { bounds: WORLD_BOUNDS, fitBoundsOptions: { padding: getPad() } }}
            mapStyle={style}
            interactiveLayerIds={['countries-fill']}
            renderWorldCopies={false}
            cursor={hoverTip && (hoverTip.partner || hoverTip.globalSummary) && !hoverTip.isFocus ? 'pointer' : 'grab'}
            attributionControl={false}
            onLoad={(e) => {
              const c = e.target.getCenter()
              setLoaded(true)
              setZoom(e.target.getZoom())
              setCenter([c.lng, c.lat])
            }}
            onMove={(e) => setCenter([e.viewState.longitude, e.viewState.latitude])}
            onZoom={(e) => setZoom(e.viewState.zoom)}
            onError={(e) => {
              if (/webgl/i.test(String(e.error?.message ?? ''))) setMapFailed(true)
            }}
            onMouseMove={onMove}
            onMouseLeave={() => {
              setHoverTip(null)
              onHoverPartner(null)
            }}
            onClick={onClick}
            style={{ position: 'absolute', inset: 0 }}
          >
            <Source id="partner-arcs" type="geojson" data={arcsGeo}>
              <Layer
                id="partner-arcs-casing"
                type="line"
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{
                  'line-color': '#ffffff',
                  'line-width': ['case', ['==', ['get', 'hovered'], 1], 5.2, ['interpolate', ['linear'], ['get', 'share'], 1, 2.8, 40, 4.8]],
                  'line-opacity': ['case', ['==', ['get', 'anyHover'], 1], ['case', ['==', ['get', 'hovered'], 1], 0.88, 0.14], 0.55],
                }}
              />
              <Layer
                id="partner-arcs-line"
                type="line"
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{
                  'line-color': ['case', ['==', ['get', 'hovered'], 1], '#1d3173', '#375dd9'],
                  'line-width': ['case', ['==', ['get', 'hovered'], 1], 3.1, ['interpolate', ['linear'], ['get', 'share'], 1, 1.3, 15, 2.1, 40, 3]],
                  'line-opacity': ['case', ['==', ['get', 'anyHover'], 1], ['case', ['==', ['get', 'hovered'], 1], 0.98, 0.2], 0.78],
                }}
              />
            </Source>
            <Source id="partner-nodes" type="geojson" data={nodesGeo}>
              <Layer
                id="partner-nodes-circle"
                type="circle"
                paint={{
                  'circle-radius': ['case', ['==', ['get', 'isFocus'], 1], 5.5, ['==', ['get', 'hovered'], 1], 5.5, ['interpolate', ['linear'], ['get', 'share'], 1, 3, 30, 4.8]],
                  'circle-color': ['case', ['==', ['get', 'isFocus'], 1], '#1d3173', ['==', ['get', 'hovered'], 1], '#1d3173', '#375dd9'],
                  'circle-stroke-color': '#ffffff',
                  'circle-stroke-width': 1.5,
                  'circle-opacity': ['case', ['==', ['get', 'isFocus'], 1], 1, ['==', ['get', 'anyHover'], 1], ['case', ['==', ['get', 'hovered'], 1], 1, 0.35], 0.92],
                }}
              />
            </Source>

            {zoom >= (view === '3d' ? 1.05 : 1.15) &&
              labels
                .filter((l) => view === '2d' || isFrontHemisphere(l.lng, l.lat, center[0], center[1]))
                .map((l) => {
                  const p = partnerMap[l.iso]
                  const isDarkFill = l.iso === country.iso3 || (p?.sharePct ?? 0) >= 20
                  return (
                    <Marker key={l.iso} longitude={l.lng} latitude={l.lat} anchor="center" style={{ pointerEvents: 'none' }}>
                      <span className={`rmap__country ${isDarkFill ? 'is-dark-fill' : ''}`}>{l.name}</span>
                    </Marker>
                  )
                })}
          </Map>
        )}

        {hoverTip && (
          <div
            className="trends-maptip chart-tip"
            dir="rtl"
            style={{
              left: Math.max(12, Math.min(hoverTip.x + 14, (stageRef.current?.clientWidth ?? 600) - 230)),
              top: Math.max(12, Math.min(hoverTip.y + 12, (stageRef.current?.clientHeight ?? 400) - 150)),
            }}
            role="tooltip"
          >
            <p className="chart-tip__label">
              {hoverTip.name}
              {hoverTip.isFocus ? ' (کشور منتخب)' : ''}
            </p>
            {hoverTip.isFocus ? (
              <>
                <ul className="chart-tip__list">
                  <li>
                    <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: FOCUS_COUNTRY_COLOR }} aria-hidden="true" />
                    <span className="chart-tip__name">{formatUsd(country.totalValueUsd).unit}</span>
                    <span className="chart-tip__value">{formatUsd(country.totalValueUsd).value}</span>
                  </li>
                </ul>
                <div className="chart-tip__summary">
                  <span className="chart-tip__summary-name">سهم جهانی</span>
                  <span className="chart-tip__summary-value">{formatShare(country.sharePct)}</span>
                </div>
              </>
            ) : hoverTip.partner ? (
              <>
                <ul className="chart-tip__list">
                  <li>
                    <span
                      className="chart-tip__ind chart-tip__ind--dot"
                      style={{ background: shareColor(hoverTip.partner.sharePct, 'value') }}
                      aria-hidden="true"
                    />
                    <span className="chart-tip__name">{formatUsd((country.totalValueUsd * hoverTip.partner.sharePct) / 100).unit}</span>
                    <span className="chart-tip__value">{formatUsd((country.totalValueUsd * hoverTip.partner.sharePct) / 100).value}</span>
                  </li>
                </ul>
                <div className="chart-tip__summary">
                  <span className="chart-tip__summary-name">سهم از {country.nameFa}</span>
                  <span className="chart-tip__summary-value">{formatShare(hoverTip.partner.sharePct)}</span>
                </div>
                <p className="chart-tip__foot">کلیک برای انتخاب کشور</p>
              </>
            ) : hoverTip.globalSummary ? (
              <>
                <span className="trends-maptip__empty">خارج از شرکای فعال نمایش‌داده‌شده</span>
                <p className="chart-tip__foot">کلیک برای انتخاب کشور</p>
              </>
            ) : (
              <span className="trends-maptip__empty">بدون داده در این فیلتر</span>
            )}
          </div>
        )}

        <div className="trends-float-left-stack">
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

        <div className="trends-legend-mobile">{legendBox}</div>
      </div>

      <div className="trends-overlay-ui">
        <div className="trends-float-side">{side}</div>
        <div className="trends-bottom-stack">
          <div className="trends-legend-desktop">{legendBox}</div>
          <div className="trends-float-bottom">{bottom}</div>
        </div>
      </div>
    </section>
  )
}
