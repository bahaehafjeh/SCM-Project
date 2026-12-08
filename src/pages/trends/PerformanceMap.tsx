import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import type { ExpressionSpecification, SkySpecification, StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { ArrowLeft, ChevronsRight, LocateFixed, Minus, MousePointerClick, Plus } from 'lucide-react'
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
const FOCUS_COUNTRY_COLOR = '#ff4000'

function isFrontHemisphere(lng: number, lat: number, centerLng: number, centerLat: number): boolean {
  const phi1 = lat * DEG
  const phi2 = centerLat * DEG
  const dLambda = (lng - centerLng) * DEG
  const cosTheta = Math.sin(phi1) * Math.sin(phi2) + Math.cos(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  return cosTheta > 0.24
}

function computeBearing(a: [number, number], b: [number, number]): number {
  const phi1 = a[1] * DEG
  const phi2 = b[1] * DEG
  const dLambda = (b[0] - a[0]) * DEG
  const y = Math.sin(dLambda) * Math.cos(phi2)
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  return ((Math.atan2(y, x) * RAD) + 360) % 360
}

/**
 * Computes great-circle points between [lng1, lat1] and [lng2, lat2], splits
 * across the antimeridian (±180°), and returns the raw ordered path for directional flow animation.
 */
function buildGreatCircleTrack(
  from: [number, number],
  to: [number, number],
  steps = 40,
): { segments: [number, number][][]; raw: [number, number][] } {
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
  return { segments: segments.filter((s) => s.length >= 2), raw }
}

function sampleTrackAt(raw: [number, number][], t: number): { coord: [number, number]; bearing: number } {
  const n = raw.length - 1
  if (n <= 0) return { coord: raw[0] ?? [0, 0], bearing: 0 }
  const scaled = Math.max(0, Math.min(1, t)) * n
  const idx = Math.min(n - 1, Math.floor(scaled))
  const frac = scaled - idx
  const a = raw[idx]
  const b = raw[idx + 1]
  let bLng = b[0]
  if (Math.abs(bLng - a[0]) > 180) {
    bLng += bLng < a[0] ? 360 : -360
  }
  let lng = a[0] + (bLng - a[0]) * frac
  if (lng > 180) lng -= 360
  if (lng < -180) lng += 360
  const lat = a[1] + (b[1] - a[1]) * frac
  return { coord: [lng, lat], bearing: computeBearing(a, b) }
}

function createFlowChevronImage(): ImageData {
  const size = 28
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)
  ctx.beginPath()
  ctx.moveTo(14, 4)
  ctx.lineTo(23, 21)
  ctx.lineTo(14, 16)
  ctx.lineTo(5, 21)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)'
  ctx.lineWidth = 3.8
  ctx.stroke()
  ctx.fillStyle = '#1d3173'
  ctx.fill()
  return ctx.getImageData(0, 0, size, size)
}

const GLOBE_SKY: SkySpecification = {
  'sky-color': '#eef2f7',
  'horizon-color': '#b4c6dc',
  'fog-color': '#e2e8f0',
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
        paint: { 'line-color': '#912400', 'line-width': 2.2 },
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

  const arcTracks = useMemo(() => {
    const origin = centroids[country.iso3]
    if (!origin) return [] as { iso3: string; share: number; segments: [number, number][][]; raw: [number, number][] }[]
    return visiblePartners.flatMap((p) => {
      const target = centroids[p.iso3]
      if (!target) return []
      const { segments, raw } = flow === 'import' ? buildGreatCircleTrack(target, origin) : buildGreatCircleTrack(origin, target)
      return [{ iso3: p.iso3, share: p.sharePct, segments, raw }]
    })
  }, [centroids, country.iso3, visiblePartners, flow])

  const arcTracksRef = useRef(arcTracks)
  arcTracksRef.current = arcTracks
  const hoverPartnerRef = useRef(hoverPartner)
  hoverPartnerRef.current = hoverPartner

  const arcsGeo = useMemo(() => {
    const anyHover = hoverPartner ? 1 : 0
    const features = arcTracks.map((tr) => ({
      type: 'Feature' as const,
      properties: {
        iso3: tr.iso3,
        share: tr.share,
        hovered: hoverPartner === tr.iso3 ? 1 : 0,
        anyHover,
      },
      geometry: {
        type: 'MultiLineString' as const,
        coordinates: tr.segments,
      },
    }))
    return { type: 'FeatureCollection' as const, features }
  }, [arcTracks, hoverPartner])

  const emptyCollection = useMemo(() => ({ type: 'FeatureCollection' as const, features: [] }), [])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m) return
    if (!m.hasImage('flow-chevron')) {
      m.addImage('flow-chevron', createFlowChevronImage(), { pixelRatio: 2 })
    }

    let raf = 0
    const start = performance.now()
    const SPEED = 0.000032 // calm, unhurried traversal (~31s per arc)

    const tick = (now: number) => {
      const tracks = arcTracksRef.current
      const hov = hoverPartnerRef.current
      const anyHover = hov ? 1 : 0
      const basePhase = ((now - start) * SPEED) % 1

      const arrowFeatures: {
        type: 'Feature'
        properties: { bearing: number; alpha: number; hovered: number; anyHover: number }
        geometry: { type: 'Point'; coordinates: [number, number] }
      }[] = []

      for (let idx = 0; idx < tracks.length; idx++) {
        const tr = tracks[idx]
        const hovered = hov === tr.iso3 ? 1 : 0
        const trackOffset = (idx * 0.19) % 1
        for (let k = 0; k < 2; k++) {
          const tArrow = (basePhase + trackOffset + k * 0.5) % 1
          const { coord, bearing } = sampleTrackAt(tr.raw, tArrow)
          const edgeFade = Math.sin(tArrow * Math.PI)
          arrowFeatures.push({
            type: 'Feature',
            properties: { bearing, alpha: Math.min(1, edgeFade * 1.4), hovered, anyHover },
            geometry: { type: 'Point', coordinates: coord },
          })
        }
      }

      const arrowSrc = m.getSource('partner-flow-arrows') as maplibregl.GeoJSONSource | undefined
      if (arrowSrc) arrowSrc.setData({ type: 'FeatureCollection', features: arrowFeatures })

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [loaded])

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
    if (!isFocus && !partner && !globalSummary) {
      setHoverTip(null)
      onHoverPartner(null)
      return
    }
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
        <div className="trends-legend-track">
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
                  'line-opacity': ['case', ['==', ['get', 'anyHover'], 1], ['case', ['==', ['get', 'hovered'], 1], 0.92, 0.16], 0.58],
                }}
              />
            </Source>
            <Source id="partner-flow-arrows" type="geojson" data={emptyCollection}>
              <Layer
                id="partner-flow-arrows-layer"
                type="symbol"
                layout={{
                  'icon-image': 'flow-chevron',
                  'icon-size': ['case', ['==', ['get', 'hovered'], 1], 0.9, 0.72],
                  'icon-rotate': ['get', 'bearing'],
                  'icon-rotation-alignment': 'map',
                  'icon-pitch-alignment': 'map',
                  'icon-allow-overlap': true,
                  'icon-ignore-placement': true,
                }}
                paint={{
                  'icon-opacity': [
                    '*',
                    ['get', 'alpha'],
                    ['case', ['==', ['get', 'anyHover'], 1], ['case', ['==', ['get', 'hovered'], 1], 1, 0.15], 0.95],
                  ],
                }}
              />
            </Source>
            <Source id="partner-nodes" type="geojson" data={nodesGeo}>
              <Layer
                id="partner-nodes-circle"
                type="circle"
                paint={{
                  'circle-radius': ['case', ['==', ['get', 'isFocus'], 1], 5.5, ['==', ['get', 'hovered'], 1], 5.5, ['interpolate', ['linear'], ['get', 'share'], 1, 3, 30, 4.8]],
                  'circle-color': ['case', ['==', ['get', 'isFocus'], 1], FOCUS_COUNTRY_COLOR, ['==', ['get', 'hovered'], 1], '#1d3173', '#375dd9'],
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

        {hoverTip && (hoverTip.isFocus || hoverTip.partner || hoverTip.globalSummary) && (() => {
          const focusUsd = formatUsd(country.totalValueUsd)
          const partnerUsd = hoverTip.partner ? formatUsd((country.totalValueUsd * hoverTip.partner.sharePct) / 100) : null
          return (
            <div
              className="trends-maptip chart-tip"
              dir="rtl"
              style={{
                left: Math.max(12, Math.min(hoverTip.x + 14, (stageRef.current?.clientWidth ?? 600) - 235)),
                top: Math.max(12, Math.min(hoverTip.y + 12, (stageRef.current?.clientHeight ?? 400) - 150)),
              }}
              role="tooltip"
            >
              <p className="chart-tip__label">
                {hoverTip.partner ? (
                  <span className="trends-maptip__flow">
                    <span>{flow === 'import' ? hoverTip.name : country.nameFa}</span>
                    <ArrowLeft size={13} aria-hidden="true" />
                    <span>{flow === 'import' ? country.nameFa : hoverTip.name}</span>
                  </span>
                ) : (
                  <>
                    {hoverTip.name}
                    {hoverTip.isFocus ? ' (کشور منتخب)' : ''}
                  </>
                )}
              </p>
              {hoverTip.isFocus ? (
                <ul className="chart-tip__list">
                  <li>
                    <span className="chart-tip__ind chart-tip__ind--dot" style={{ background: FOCUS_COUNTRY_COLOR }} aria-hidden="true" />
                    <span className="chart-tip__name">{flow === 'import' ? 'ارزش واردات' : 'ارزش صادرات'}</span>
                    <span className="chart-tip__value">
                      {focusUsd.value} {focusUsd.unit}
                    </span>
                  </li>
                  <li>
                    <span className="chart-tip__name">سهم جهانی</span>
                    <span className="chart-tip__value">{formatShare(country.sharePct)}</span>
                  </li>
                </ul>
              ) : hoverTip.partner && partnerUsd ? (
                <>
                  <ul className="chart-tip__list">
                    <li>
                      <span
                        className="chart-tip__ind chart-tip__ind--dot"
                        style={{ background: shareColor(hoverTip.partner.sharePct, 'value') }}
                        aria-hidden="true"
                      />
                      <span className="chart-tip__name">ارزش تجارت دوجانبه</span>
                      <span className="chart-tip__value">
                        {partnerUsd.value} {partnerUsd.unit}
                      </span>
                    </li>
                    <li>
                      <span className="chart-tip__name">سهم از {country.nameFa}</span>
                      <span className="chart-tip__value">{formatShare(hoverTip.partner.sharePct)}</span>
                    </li>
                  </ul>
                  <p className="chart-tip__foot">
                    <MousePointerClick size={13} aria-hidden="true" /> کلیک برای انتخاب کشور
                  </p>
                </>
              ) : (
                <>
                  <span className="trends-maptip__empty">خارج از شرکای فعال نمایش‌داده‌شده</span>
                  <p className="chart-tip__foot">
                    <MousePointerClick size={13} aria-hidden="true" /> کلیک برای انتخاب کشور
                  </p>
                </>
              )}
            </div>
          )
        })()}

        <div
          className="trends-float-left-stack"
          onMouseEnter={() => {
            setHoverTip(null)
            onHoverPartner(null)
          }}
        >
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

        <div
          className="trends-legend-mobile"
          onMouseEnter={() => {
            setHoverTip(null)
            onHoverPartner(null)
          }}
        >
          {legendBox}
        </div>
      </div>

      <div className="trends-overlay-ui">
        <div
          className="trends-float-side"
          onMouseEnter={() => {
            setHoverTip(null)
            onHoverPartner(null)
          }}
        >
          {side}
        </div>
        <div className="trends-bottom-stack">
          <div
            className="trends-legend-desktop"
            onMouseEnter={() => {
              setHoverTip(null)
              onHoverPartner(null)
            }}
          >
            {legendBox}
          </div>
          <div
            className="trends-float-bottom"
            onMouseEnter={() => {
              setHoverTip(null)
              onHoverPartner(null)
            }}
          >
            {bottom}
          </div>
        </div>
      </div>
    </section>
  )
}
