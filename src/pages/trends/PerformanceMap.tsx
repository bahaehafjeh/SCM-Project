import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { ArrowLeft, BarChart2, ChevronDown, ChevronsRight, LocateFixed, Minus, MousePointerClick, Plus, TrendingUp } from '../../components/ui/icons'
import { CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import type { CountrySummary, TradeFlow, TradeTimeHorizon } from '../../data/tradeFlows'
import { COUNTRY_META } from '../../data/tradeFlows'
import { useIsDarkTheme } from '../../lib/useIsDarkTheme'
import { GLOBE_CENTER, MAP_FILES, WORLD_BOUNDS, mapColorsFor, readMapBounds, selectVisibleCountryLabels, skyFor } from '../routes/mapStyle'
import type { CountryLabel, MapBoundsBox } from '../routes/mapStyle'
import { ViewBar } from '../routes/MapControls'
import { NO_DATA_COLOR, NO_DATA_COLOR_DARK, choroplethStepsFor, formatShare, formatUsd, shareColor } from './trendsFormat'

maplibregl.setWorkerUrl(workerUrl)

const DESKTOP_CAMERA_PADDING = { top: 48, bottom: 48, left: 24, right: 410 }
const COMPACT_CAMERA_PADDING = { top: 56, bottom: 56, left: 20, right: 20 }
const DEG = Math.PI / 180
const RAD = 180 / Math.PI
const FOCUS_COUNTRY_COLOR = '#ff4000'
const FOCUS_COUNTRY_COLOR_DARK = '#ea580c'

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

function createFlowChevronImage(dark = false): ImageData {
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
  ctx.strokeStyle = dark ? 'rgba(9, 15, 24, 0.94)' : 'rgba(255, 255, 255, 0.96)'
  ctx.lineWidth = 3.8
  ctx.stroke()
  ctx.fillStyle = dark ? '#93c5fd' : '#1d3173'
  ctx.fill()
  return ctx.getImageData(0, 0, size, size)
}

function performanceMapStyle(view: '2d' | '3d', dark = false): StyleSpecification {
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
        id: 'countries-partner-hover',
        type: 'line',
        source: 'countries',
        filter: ['==', ['get', 'iso'], ''],
        paint: { 'line-color': dark ? '#60a5fa' : '#1d3173', 'line-width': 1.8 },
      },
      {
        id: 'countries-selected',
        type: 'line',
        source: 'countries',
        filter: ['==', ['get', 'iso'], ''],
        paint: { 'line-color': dark ? '#fb923c' : '#912400', 'line-width': 2.2 },
      },
    ],
  }
}

export function PerformanceMap({
  view,
  onView,
  flow,
  horizon = '12m',
  country,
  byIso,
  visiblePartners,
  hoverPartner,
  onHoverPartner,
  onSelectCountry,
  side,
  trendCard,
  scatterCard,
}: {
  view: '2d' | '3d'
  onView: (v: '2d' | '3d') => void
  flow: TradeFlow
  horizon?: TradeTimeHorizon
  country: CountrySummary
  byIso: Record<string, CountrySummary>
  visiblePartners: CountrySummary['partners']
  hoverPartner: string | null
  onHoverPartner: (iso3: string | null) => void
  onSelectCountry: (iso3: string, switchFlow?: boolean) => void
  side?: ReactNode
  trendCard?: ReactNode
  scatterCard?: ReactNode
}) {
  const mapRef = useRef<MapRef>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [mapFailed, setMapFailed] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [center, setCenter] = useState<[number, number]>([GLOBE_CENTER.longitude, GLOBE_CENTER.latitude])
  const [bounds, setBounds] = useState<MapBoundsBox | null>(null)
  const [legendOpen, setLegendOpen] = useState(false)
  const [activeStackId, setActiveStackId] = useState<'trend' | 'scatter' | null>(null)
  const [labels, setLabels] = useState<CountryLabel[]>([])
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

  const isDark = useIsDarkTheme()
  const style = useMemo(() => performanceMapStyle(view, isDark), []) // eslint-disable-line react-hooks/exhaustive-deps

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
  }, [country.iso3, view])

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
    if (m.getLayer('countries-partner-hover')) {
      m.setPaintProperty('countries-partner-hover', 'line-color', isDark ? '#60a5fa' : '#1d3173')
    }
    if (m.getLayer('countries-selected')) {
      m.setPaintProperty('countries-selected', 'line-color', isDark ? '#fb923c' : '#912400')
    }
    if (m.hasImage('flow-chevron')) m.removeImage('flow-chevron')
    m.addImage('flow-chevron', createFlowChevronImage(isDark), { pixelRatio: 2 })
  }, [loaded, isDark])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m || !m.getLayer('countries-fill')) return
    const noData = isDark ? NO_DATA_COLOR_DARK : NO_DATA_COLOR
    const pairs: string[] = [country.iso3, isDark ? FOCUS_COUNTRY_COLOR_DARK : FOCUS_COUNTRY_COLOR]
    for (const p of visiblePartners) {
      if (p.iso3 === country.iso3) continue
      pairs.push(p.iso3, shareColor(p.sharePct, 'value', isDark))
    }
    const expr = ['match', ['get', 'iso'], ...pairs, noData] as unknown as ExpressionSpecification
    m.setPaintProperty('countries-fill', 'fill-color', expr)
  }, [loaded, country.iso3, visiblePartners, isDark])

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
      m.addImage('flow-chevron', createFlowChevronImage(isDark), { pixelRatio: 2 })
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


  const resetCamera = () => {
    const m = mapRef.current
    if (!m) return
    if (view === '3d') m.flyTo({ center: [GLOBE_CENTER.longitude, GLOBE_CENTER.latitude], zoom: GLOBE_CENTER.zoom, padding: getPad(), duration: 600 })
    else m.fitBounds(WORLD_BOUNDS, { padding: getPad(), duration: 600 })
  }

  const resolveCountryIso = (e: MapLayerMouseEvent): { iso: string; name?: string } | null => {
    const score = (iso: string) => {
      if (!iso) return 0
      if (iso === country.iso3) return 3
      if (partnerMap[iso]) return 4
      if (byIso[iso]) return 2
      return 0
    }
    const pickBest = (feats: readonly { properties?: Record<string, unknown> | null }[]) => {
      let best: { iso: string; name?: string; s: number } | null = null
      for (const f of feats) {
        const iso = String((f.properties as { iso?: string } | null)?.iso ?? '')
        const s = score(iso)
        if (s > 0 && (!best || s > best.s)) {
          best = { iso, name: (f.properties as { name?: string } | null)?.name, s }
        }
      }
      return best ? { iso: best.iso, name: best.name } : null
    }
    const direct = e.features ? pickBest(e.features) : null
    if (direct) return direct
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
    return pickBest(hits)
  }

  const onMove = (e: MapLayerMouseEvent) => {
    const resolved = resolveCountryIso(e)
    if (!resolved) {
      setHoverTip(null)
      onHoverPartner(null)
      return
    }
    const partner = partnerMap[resolved.iso]
    const isFocus = resolved.iso === country.iso3
    const globalSummary = byIso[resolved.iso]
    if (!isFocus && !partner && !globalSummary) {
      setHoverTip(null)
      onHoverPartner(null)
      return
    }
    const faName =
      partner?.nameFa ?? globalSummary?.nameFa ?? COUNTRY_META[resolved.iso] ?? String(resolved.name ?? resolved.iso)
    onHoverPartner(partner ? resolved.iso : null)
    setHoverTip({ x: e.point.x, y: e.point.y, iso: resolved.iso, name: faName, isFocus, partner, globalSummary })
  }

  const onClick = (e: MapLayerMouseEvent) => {
    setLegendOpen(false)
    const resolved = resolveCountryIso(e)
    if (!resolved || resolved.iso === country.iso3) return
    if (byIso[resolved.iso]) {
      onSelectCountry(resolved.iso)
    } else if (partnerMap[resolved.iso]) {
      onSelectCountry(resolved.iso, true)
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
                {[...choroplethStepsFor('value', isDark)].reverse().map((step) => (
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
      <div ref={stageRef} className={`trends-canvas__map ${view === '3d' ? 'is-globe' : ''}`} style={{ ['--map-label' as string]: mapColorsFor(isDark).countryLabel }}>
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
                  'line-color': isDark ? '#090f18' : '#ffffff',
                  'line-width': ['case', ['==', ['get', 'hovered'], 1], 5.2, ['interpolate', ['linear'], ['get', 'share'], 1, 2.8, 40, 4.8]],
                  'line-opacity': ['case', ['==', ['get', 'anyHover'], 1], ['case', ['==', ['get', 'hovered'], 1], 0.88, 0.14], isDark ? 0.7 : 0.55],
                }}
              />
              <Layer
                id="partner-arcs-line"
                type="line"
                layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                paint={{
                  'line-color': ['case', ['==', ['get', 'hovered'], 1], isDark ? '#93c5fd' : '#1d3173', isDark ? '#60a5fa' : '#375dd9'],
                  'line-width': ['case', ['==', ['get', 'hovered'], 1], 3.1, ['interpolate', ['linear'], ['get', 'share'], 1, 1.3, 15, 2.1, 40, 3]],
                  'line-opacity': ['case', ['==', ['get', 'anyHover'], 1], ['case', ['==', ['get', 'hovered'], 1], 0.96, 0.16], isDark ? 0.76 : 0.58],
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


            {selectVisibleCountryLabels(labels, { view, zoom, center, bounds }).map((l) => {
              const p = partnerMap[l.iso]
              const isDarkFill = l.iso === country.iso3 || (p?.sharePct ?? 0) >= 20
              return (
                <Marker key={l.iso} longitude={l.lng} latitude={l.lat} anchor="center" opacityWhenCovered={view === '3d' ? '0' : undefined} style={{ pointerEvents: 'none' }}>
                  <span className={`rmap__country ${isDarkFill ? 'is-dark-fill' : ''}`}>{l.name}</span>
                </Marker>
              )
            })}
          </Map>
        )}

        {hoverTip && (hoverTip.isFocus || hoverTip.partner || hoverTip.globalSummary) && (() => {
          const rect = stageRef.current?.getBoundingClientRect()
          if (!rect) return null
          const focusUsd = formatUsd(country.totalValueUsd)
          const partnerUsd = hoverTip.partner ? formatUsd((country.totalValueUsd * hoverTip.partner.sharePct) / 100) : null
          return (
            <CursorTooltipPortal x={rect.left + hoverTip.x} y={rect.top + hoverTip.y} className="trends-page">
              <div className="trends-maptip chart-tip" role="tooltip">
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
            </CursorTooltipPortal>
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
          className="trends-float-side trends-float-side--stack"
          onMouseEnter={() => {
            setHoverTip(null)
            onHoverPartner(null)
          }}
        >
          <div className="trends-float-side__stack-card">{side}</div>

          <div className="trends-stack-launcher" role="tablist" aria-label="نمودارهای زیر کارت">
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
              aria-selected={activeStackId === 'scatter'}
              className={`trends-stack-tab ${activeStackId === 'scatter' ? 'is-active' : ''}`}
              onClick={() => setActiveStackId((cur) => (cur === 'scatter' ? null : 'scatter'))}
            >
              <BarChart2 size={14} aria-hidden="true" />
              <span>شرکا و رشد بازار</span>
              <ChevronDown size={13} className="trends-stack-tab__chev" aria-hidden="true" />
            </button>
          </div>

          {activeStackId && (
            <div className="trends-stack-panel">
              {activeStackId === 'trend' ? trendCard : scatterCard}
            </div>
          )}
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
        </div>
      </div>
    </section>
  )
}
