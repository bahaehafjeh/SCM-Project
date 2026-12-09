import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import type { FeatureCollection, LineString, MultiLineString, Point, Polygon, Position } from 'geojson'
import 'maplibre-gl/dist/maplibre-gl.css'
import * as maplibregl from 'maplibre-gl'
// MapLibre finds its worker next to its own module; Vite's pre-bundled copy has none there, so the
// worker is bundled by Vite (with what it imports) and its address given explicitly, in dev and build
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { Anchor, MousePointerClick } from 'lucide-react'
import { CHOKEPOINTS, ROUTES, routeById } from '../../data/routes'
import type { TradeRoute } from '../../data/routes'
import { buildCorridors } from '../../lib/routes/corridors'
import type { CorridorProps } from '../../lib/routes/corridors'
import { LEVEL_LABEL, cpValue, dependencyOf, routeValue, shareOf } from '../../lib/routes/metrics'
import type { Filters } from '../../lib/routes/metrics'
import type { Layer as LayerKey, View } from '../../lib/routes/url'
import { CAMERA_PADDING, GLOBE_CENTER, MAP_COLORS, MAP_FILES, SKY, WORLD_BOUNDS, baseStyle, chokepointSize, corridorWidth, dataColors } from './mapStyle'
import { fa1, money } from './format'

maplibregl.setWorkerUrl(workerUrl)

const DEG = Math.PI / 180
function isFrontHemisphere(lng: number, lat: number, centerLng: number, centerLat: number, zoom = 1): boolean {
  const phi1 = lat * DEG
  const phi2 = centerLat * DEG
  const dLambda = (lng - centerLng) * DEG
  const cosTheta = Math.sin(phi1) * Math.sin(phi2) + Math.cos(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  const minCos = zoom < 2.2 ? 0.36 : 0.22
  return cosTheta > minCos
}

type Bounds = [[number, number], [number, number]]
const boundsOf = (coords: Position[]): Bounds => {
  const xs = coords.map((c) => c[0])
  const ys = coords.map((c) => c[1])
  return [
    [Math.min(...xs), Math.min(...ys)],
    [Math.max(...xs), Math.max(...ys)],
  ]
}

function wrapLng(lng: number): number {
  let x = lng
  while (x > 180) x -= 360
  while (x < -180) x += 360
  return x
}

function splitAntimeridian(coords: Position[]): LineString | MultiLineString {
  if (coords.length < 2) return { type: 'LineString', coordinates: coords }
  const parts: Position[][] = []
  let cur: Position[] = [[wrapLng(coords[0][0]), coords[0][1]]]

  for (let i = 1; i < coords.length; i++) {
    const x0 = wrapLng(coords[i - 1][0])
    const y0 = coords[i - 1][1]
    let x1 = wrapLng(coords[i][0])
    const y1 = coords[i][1]

    const dx = x1 - x0
    if (Math.abs(dx) > 180) {
      x1 += dx > 180 ? -360 : 360
    }

    if (x1 < -180) {
      const t = (-180 - x0) / (x1 - x0)
      const latCross = y0 + (y1 - y0) * t
      cur.push([-180, latCross])
      if (cur.length >= 2) parts.push(cur)
      cur = [
        [180, latCross],
        [wrapLng(x1), y1],
      ]
    } else if (x1 > 180) {
      const t = (180 - x0) / (x1 - x0)
      const latCross = y0 + (y1 - y0) * t
      cur.push([180, latCross])
      if (cur.length >= 2) parts.push(cur)
      cur = [
        [-180, latCross],
        [wrapLng(x1), y1],
      ]
    } else {
      cur.push([x1, y1])
    }
  }
  if (cur.length >= 2) parts.push(cur)
  if (parts.length <= 1) return { type: 'LineString', coordinates: parts[0] ?? coords }
  return { type: 'MultiLineString', coordinates: parts }
}

/** Unwrap longitudes continuously so antimeridian crossings interpolate without jumping 360° */
function unwrapCoords(coords: Position[]): Position[] {
  if (!coords.length) return []
  const out: Position[] = [[coords[0][0], coords[0][1]]]
  for (let i = 1; i < coords.length; i++) {
    let x = coords[i][0]
    const prevX = out[i - 1][0]
    while (x - prevX > 180) x -= 360
    while (x - prevX < -180) x += 360
    out.push([x, coords[i][1]])
  }
  return out
}

function catmullPoint(
  p0: Position,
  p1: Position,
  p2: Position,
  p3: Position,
  t0: number,
  t1: number,
  t2: number,
  t3: number,
  t: number,
): Position {
  const lerpPt = (a: Position, b: Position, ta: number, tb: number): Position => {
    const d = tb - ta
    if (Math.abs(d) < 1e-9) return a
    const w = (t - ta) / d
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]
  }
  const a1 = lerpPt(p0, p1, t0, t1)
  const a2 = lerpPt(p1, p2, t1, t2)
  const a3 = lerpPt(p2, p3, t2, t3)
  const b1 = lerpPt(a1, a2, t0, t2)
  const b2 = lerpPt(a2, a3, t1, t3)
  const pt = lerpPt(b1, b2, t1, t2)
  return [pt[0], Math.max(-85, Math.min(85, pt[1]))]
}

/**
 * Smooth route polylines with Centripetal Catmull-Rom (alpha = 0.5).
 * Unlike corner-cutting Chaikin, this passes exactly through every shared waypoint so
 * split corridor stretches meet seamlessly at junctions without gaps or detached stubs.
 */
function smoothCoords(coords: Position[], stepsPerSeg = 6): Position[] {
  if (coords.length < 2) return coords
  const pts = unwrapCoords(coords)
  if (pts.length === 2) {
    const [a, b] = pts
    const out: Position[] = [a]
    for (let s = 1; s < stepsPerSeg; s++) {
      const w = s / stepsPerSeg
      out.push([a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w])
    }
    out.push(b)
    return out
  }

  const head: Position = [2 * pts[0][0] - pts[1][0], Math.max(-85, Math.min(85, 2 * pts[0][1] - pts[1][1]))]
  const last = pts[pts.length - 1]
  const prev = pts[pts.length - 2]
  const tail: Position = [2 * last[0] - prev[0], Math.max(-85, Math.min(85, 2 * last[1] - prev[1]))]

  const ext = [head, ...pts, tail]
  const distSqrt = (a: Position, b: Position) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])))

  const out: Position[] = [pts[0]]
  for (let i = 1; i < ext.length - 2; i++) {
    const p0 = ext[i - 1]
    const p1 = ext[i]
    const p2 = ext[i + 1]
    const p3 = ext[i + 2]
    const t0 = 0
    const t1 = t0 + distSqrt(p0, p1)
    const t2 = t1 + distSqrt(p1, p2)
    const t3 = t2 + distSqrt(p2, p3)
    for (let s = 1; s < stepsPerSeg; s++) {
      const t = t1 + ((t2 - t1) * s) / stepsPerSeg
      out.push(catmullPoint(p0, p1, p2, p3, t0, t1, t2, t3, t))
    }
    out.push(p2)
  }
  return out
}

/** A white arrow for the selected route's direction (no glyphs needed) */
function arrowImage(): ImageData {
  const s = 24
  const c = document.createElement('canvas')
  c.width = s
  c.height = s
  const g = c.getContext('2d')!
  g.strokeStyle = '#ffffff'
  g.lineWidth = 3
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(8, 6)
  g.lineTo(16, 12)
  g.lineTo(8, 18)
  g.stroke()
  return g.getImageData(0, 0, s, s)
}

export interface MapViewProps {
  view: Exclude<View, 'table'>
  f: Filters
  routes: TradeRoute[]
  cp: string | null
  route: string | null
  layers: LayerKey[]
  iran: boolean
  cardsOpen?: boolean
  hoverCp: string | null
  onHoverCp: (id: string | null) => void
  onSelectCp: (id: string) => void
  onSelectRoute: (id: string) => void
  onMapError: () => void
  metric?: 'value' | 'weight'
  /** Overlays drawn over the map (controls, time-lapse, banners) with the map's own handle */
  children?: (api: { zoomIn: () => void; zoomOut: () => void; locate: () => void }) => ReactNode
}

/**
 * The map (routes-map-prompt §5): local base map, corridors (never one line per route), alternatives,
 * the selected route, chokepoint and port markers. Layers keep their order by always being mounted;
 * selection dims other corridors through feature-state, without rebuilding the layer.
 */
export function MapView(p: MapViewProps) {
  const mapRef = useRef<MapRef>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const pickRef = useRef<HTMLDivElement>(null)
  const hoveredFidsRef = useRef<number[]>([])
  const [loaded, setLoaded] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [center, setCenter] = useState<[number, number]>([GLOBE_CENTER.longitude, GLOBE_CENTER.latitude])
  const [labels, setLabels] = useState<{ iso: string; name: string; lng: number; lat: number }[]>([])
  const [hover, setHover] = useState<{ x: number; y: number; c: CorridorProps } | null>(null)
  const [cpTip, setCpTip] = useState<{ cp: (typeof CHOKEPOINTS)[number]; x: number; y: number } | null>(null)
  const [pick, setPick] = useState<{ x: number; y: number; routes: string[] } | null>(null)
  const colors = useMemo(dataColors, [])
  // The projection the map starts with is part of the style; later switches wait for the style (below)
  const style = useMemo(
    () => ({
      ...baseStyle(p.iran),
      projection: { type: p.view === '3d' ? 'globe' : 'mercator' },
      ...(p.view === '3d' ? { sky: SKY } : {}),
    }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const selected = p.route ? routeById(p.route) : undefined

  const getPad = () => {
    const w = wrapRef.current?.clientWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1200)
    const h = wrapRef.current?.clientHeight ?? 680
    if (typeof window !== 'undefined' && window.innerWidth >= 1100 && p.cardsOpen !== false) {
      const sidePad = Math.min(416, Math.round(w * 0.44))
      const endPad = Math.min(72, Math.round(w * 0.08))
      const topPad = Math.min(64, Math.round(h * 0.1))
      const bottomPad = Math.min(44, Math.round(h * 0.08))
      return { top: topPad, bottom: bottomPad, left: endPad, right: sidePad }
    }
    return CAMERA_PADDING
  }

  // ── Data ──
  const metric = p.metric ?? 'value'
  const amountOf = (r: TradeRoute) => (metric === 'weight' ? (r.value > 0 ? (routeValue(r, p.f) / r.value) * r.tonnes : 0) : routeValue(r, p.f))
  const corridors = useMemo(() => {
    const fc = buildCorridors(p.routes, amountOf)
    const max = Math.max(0, ...fc.features.map((x) => x.properties.value))
    const byId = new globalThis.Map(ROUTES.map((r) => [r.id, r]))
    return {
      type: 'FeatureCollection',
      features: fc.features.map((x, i) => {
        const modes = new Set(x.properties.routes.map((id) => byId.get(id)!.mode))
        const mode = modes.size === 1 ? [...modes][0] : 'sea'
        const color = colors.mode[mode]
        const auraColor =
          mode === 'mixed' ? '#f59e0b' : mode === 'road' ? '#10b981' : mode === 'unknown' ? '#94a3b8' : '#38bdf8'
        const coreColor =
          mode === 'mixed' ? '#fef3c7' : mode === 'road' ? '#d1fae5' : mode === 'unknown' ? '#f1f5f9' : '#f0f9ff'
        const curved = smoothCoords(x.geometry.coordinates)
        const geometry = p.view === '2d' ? splitAntimeridian(curved) : { type: 'LineString', coordinates: curved }
        return {
          ...x,
          id: i,
          geometry,
          properties: {
            ...x.properties,
            fid: i,
            w: corridorWidth(x.properties.value, max),
            color,
            auraColor,
            coreColor,
            routesJson: JSON.stringify(x.properties.routes),
          },
        }
      }),
    } as FeatureCollection<LineString | MultiLineString>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.routes, p.f, metric, p.view])
  const zones: FeatureCollection<Polygon> = useMemo(() => ({ type: 'FeatureCollection', features: CHOKEPOINTS.map((c) => ({ type: 'Feature', properties: { id: c.id, color: colors.level[dependencyOf(c).level] }, geometry: c.zone })) }), [colors])
  const alternatives: FeatureCollection<LineString | MultiLineString> = useMemo(() => {
    const src = selected ? [selected] : p.routes
    return {
      type: 'FeatureCollection',
      features: p.layers.includes('alt')
        ? src
            .filter((r) => r.alternative)
            .map((r) => {
              const curved = smoothCoords(r.alternative!.geometry.coordinates)
              return {
                type: 'Feature',
                properties: { id: r.id },
                geometry: p.view === '2d' ? splitAntimeridian(curved) : { type: 'LineString', coordinates: curved },
              }
            })
        : [],
    }
  }, [selected, p.routes, p.layers, p.view])
  const selectedFc: FeatureCollection<LineString | MultiLineString> = useMemo(() => {
    const curved = selected ? smoothCoords(selected.geometry.coordinates) : null
    return {
      type: 'FeatureCollection',
      features: curved
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: p.view === '2d' ? splitAntimeridian(curved) : { type: 'LineString', coordinates: curved },
            },
          ]
        : [],
    }
  }, [selected, p.view])
  const routeNodes: FeatureCollection<Point> = useMemo(() => {
    const activeRoutes = selected ? [selected] : p.cp ? p.routes.filter((r) => r.chokepoints.includes(p.cp!)) : p.routes
    const uniq = new globalThis.Map<string, Position>()
    for (const r of activeRoutes) {
      uniq.set(r.from.id, [wrapLng(r.from.lngLat[0]), r.from.lngLat[1]])
      uniq.set(r.to.id, [wrapLng(r.to.lngLat[0]), r.to.lngLat[1]])
    }
    return {
      type: 'FeatureCollection',
      features: [...uniq.entries()].map(([id, coords]) => ({
        type: 'Feature',
        properties: { id },
        geometry: { type: 'Point', coordinates: coords },
      })),
    }
  }, [selected, p.cp, p.routes])

  // ── Country names: the 24 most populous, in Persian, from the local base map ──
  useEffect(() => {
    Promise.all([fetch(MAP_FILES.countries).then((r) => r.json()), fetch(MAP_FILES.names).then((r) => r.json())])
      .then(([geo, names]: [{ features: { properties: { iso: string; pop: number; lx: number; ly: number } }[] }, Record<string, string>]) => {
        const top = geo.features
          .map((x) => x.properties)
          .filter((x) => names[x.iso])
          .sort((a, b) => b.pop - a.pop)
          .slice(0, 24)
        setLabels(top.map((x) => ({ iso: x.iso, name: names[x.iso], lng: x.lx, lat: x.ly })))
      })
      .catch(() => setLabels([]))
  }, [])

  // ── 2D ↔ 3D: the same map, centre and zoom; only once the style is loaded (switching earlier throws) ──
  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m) return
    m.setProjection({ type: p.view === '3d' ? 'globe' : 'mercator' })
    m.setSky(p.view === '3d' ? SKY : {})
  }, [p.view, loaded])

  // ── «به سمت ایران»: fill Iran ──
  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (loaded && m?.getLayer('iran')) m.setLayoutProperty('iran', 'visibility', p.iran ? 'visible' : 'none')
  }, [p.iran, loaded])

  // ── Dim corridors that have nothing to do with the selection ──
  useEffect(() => {
    hoveredFidsRef.current = []
    const m = mapRef.current?.getMap()
    if (!loaded || !m?.getSource('corridors')) return
    for (const x of corridors.features) {
      const routes: string[] = JSON.parse(String(x.properties!.routesJson))
      const related = selected ? routes.includes(selected.id) : p.cp ? routes.some((id) => routeById(id)?.chokepoints.includes(p.cp!)) : true
      m.setFeatureState({ source: 'corridors', id: x.properties!.fid as number }, { dim: !related, hover: false })
    }
  }, [loaded, corridors, p.cp, selected])

  // Close multi-route picker on outside click or Escape
  useEffect(() => {
    if (!pick) return
    const onDown = (e: PointerEvent) => {
      if (!pickRef.current?.contains(e.target as Node)) setPick(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPick(null)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [pick])

  const geoFilterKey = `${p.iran}|${p.f.origin.join(',')}|${p.f.dest.join(',')}|${p.f.lp.join(',')}|${p.f.up.join(',')}|${p.f.via.join(',')}|${p.f.goods.join(',')}|${p.f.mode.join(',')}|${p.f.form.join(',')}`
  const hasGeoFilter =
    p.iran ||
    p.f.origin.length > 0 ||
    p.f.dest.length > 0 ||
    p.f.lp.length > 0 ||
    p.f.up.length > 0 ||
    p.f.via.length > 0 ||
    p.f.goods.length > 0 ||
    p.f.mode.length > 0 ||
    p.f.form.length > 0

  const focusCoords = (coords: Position[], duration: number, alreadyUnwrapped = false) => {
    const m = mapRef.current
    if (!m || !coords.length) return
    const pad = getPad()
    const unwrapped = alreadyUnwrapped ? coords : unwrapCoords(coords)
    const [[minX, minY], [maxX, maxY]] = boundsOf(unwrapped)
    const crossesAntimeridian = unwrapped.some((pt) => pt[0] < -180 || pt[0] > 180)

    if (p.view === '3d') {
      const midLng = wrapLng((minX + maxX) / 2)
      const midLat = Math.max(-55, Math.min(55, (minY + maxY) / 2))
      const lngSpan = (maxX - minX) * Math.max(0.35, Math.cos(midLat * DEG))
      const span = Math.max(lngSpan, maxY - minY)
      const targetZoom = span >= 135 ? 1.35 : span >= 95 ? 1.7 : span >= 55 ? 2.2 : span >= 28 ? 2.85 : 3.6
      m.flyTo({ center: [midLng, midLat], zoom: targetZoom, padding: pad, duration })
      return
    }

    if (crossesAntimeridian) {
      m.fitBounds(
        [
          [-175, Math.max(-60, minY - 8)],
          [175, Math.min(72, maxY + 8)],
        ],
        { padding: pad, duration, maxZoom: 2.3 },
      )
      return
    }

    m.fitBounds(
      [
        [minX, minY],
        [maxX, maxY],
      ],
      { padding: pad, duration, maxZoom: 5.2 },
    )
  }

  const focusCamera = (duration = p.view === '3d' ? 950 : 600) => {
    const m = mapRef.current
    if (!m) return
    const pad = getPad()
    if (selected) {
      const coords = [
        ...selected.geometry.coordinates,
        ...(p.layers.includes('alt') && selected.alternative ? selected.alternative.geometry.coordinates : []),
      ]
      focusCoords(coords, duration)
      return
    }
    if (p.cp) {
      const c = CHOKEPOINTS.find((x) => x.id === p.cp)
      if (c) {
        const cpZoom =
          p.view === '3d'
            ? c.id === 'cape'
              ? 2.8
              : 3.45
            : c.id === 'cape'
              ? 3.7
              : 4.35
        m.flyTo({ center: c.lngLat, zoom: cpZoom, padding: pad, duration })
        return
      }
    }
    if (hasGeoFilter && p.routes.length > 0 && p.routes.length < ROUTES.length) {
      const coords = p.routes.flatMap((r) => unwrapCoords(r.geometry.coordinates))
      const [[minX, minY], [maxX, maxY]] = boundsOf(coords)
      if (maxX - minX < 180 && maxY - minY < 100) {
        focusCoords(coords, duration, true)
        return
      }
    }
    if (p.view === '3d') {
      m.flyTo({ center: [GLOBE_CENTER.longitude, GLOBE_CENTER.latitude], zoom: GLOBE_CENTER.zoom, padding: pad, duration })
    } else {
      m.fitBounds(WORLD_BOUNDS, { padding: pad, duration })
    }
  }

  // ── Camera: the selection or active geo filter, else the whole world; never on panel collapse ──
  useEffect(() => {
    if (!loaded) return
    focusCamera()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, p.view, p.cp, p.route, geoFilterKey])

  // The container changes width when the panel opens or closes: resize, do not re-fit
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => mapRef.current?.resize())
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const setCorridorHover = (fids: number[]) => {
    const prev = hoveredFidsRef.current
    if (prev.length === fids.length && prev.every((id, idx) => id === fids[idx])) return
    const m = mapRef.current?.getMap()
    if (loaded && m?.getSource('corridors')) {
      for (const id of prev) {
        if (!fids.includes(id)) m.setFeatureState({ source: 'corridors', id }, { hover: false })
      }
      for (const id of fids) {
        if (!prev.includes(id)) m.setFeatureState({ source: 'corridors', id }, { hover: true })
      }
    }
    hoveredFidsRef.current = fids
  }

  const isRelatedFeature = (feat: NonNullable<MapLayerMouseEvent['features']>[number]) => {
    const routes: string[] = JSON.parse(String((feat.properties as { routesJson: string }).routesJson))
    return selected ? routes.includes(selected.id) : p.cp ? routes.some((id) => routeById(id)?.chokepoints.includes(p.cp!)) : true
  }

  const onMove = (e: MapLayerMouseEvent) => {
    const features = e.features ?? []
    if (!features.length) {
      setCorridorHover([])
      setHover(null)
      return
    }
    const chosen =
      features.find((feat) => feat.layer.id === 'corridors' && isRelatedFeature(feat)) ??
      features.find((feat) => feat.layer.id === 'corridors') ??
      features.find((feat) => isRelatedFeature(feat)) ??
      features[0]
    const props = chosen.properties as unknown as CorridorProps & { routesJson: string; fid: number }
    const fid = typeof props.fid === 'number' ? props.fid : Number(chosen.id ?? -1)
    const routesList: string[] = JSON.parse(props.routesJson)
    const nextFids =
      routesList.length === 1
        ? corridors.features
            .filter((f) => (f.properties as { routes: string[] }).routes.includes(routesList[0]))
            .map((f) => Number(f.id))
            .filter((id) => Number.isFinite(id) && id >= 0)
        : Number.isFinite(fid) && fid >= 0
          ? [fid]
          : []
    setCorridorHover(nextFids)
    setHover({ x: e.point.x, y: e.point.y, c: { ...props, routes: routesList } })
  }
  const onClick = (e: MapLayerMouseEvent) => {
    const features = e.features ?? []
    if (!features.length) return setPick(null)
    const exact = features.filter((feat) => feat.layer.id === 'corridors')
    const pool = exact.length ? exact : features
    const uniqRoutes = [...new Set(pool.flatMap((feat) => JSON.parse(String((feat.properties as { routesJson: string }).routesJson)) as string[]))]
    const sorted = uniqRoutes.sort((a, b) => (routeById(b)?.value ?? 0) - (routeById(a)?.value ?? 0))
    if (sorted.length === 1) {
      setPick(null)
      p.onSelectRoute(sorted[0])
    } else {
      setPick({ x: e.point.x, y: e.point.y, routes: sorted })
    }
  }

  const api = {
    zoomIn: () => mapRef.current?.zoomIn(),
    zoomOut: () => mapRef.current?.zoomOut(),
    locate: () => focusCamera(650),
  }

  const order = selected ? selected.chokepoints : []
  const ports = selected ? [selected.from, selected.to] : p.layers.includes('ports') ? [...new globalThis.Map(p.routes.flatMap((r) => [r.from, r.to]).map((x) => [x.id, x])).values()] : []

  return (
    <div ref={wrapRef} className={`rmap ${p.view === '3d' ? 'is-globe' : ''}`} style={{ ['--map-label' as string]: MAP_COLORS.countryLabel }}>
      <Map
        ref={mapRef}
        mapLib={maplibregl}
        initialViewState={
          p.view === '3d'
            ? { ...GLOBE_CENTER, padding: getPad() }
            : { bounds: WORLD_BOUNDS, fitBoundsOptions: { padding: getPad() } }
        }
        mapStyle={style}
        interactiveLayerIds={['corridors', 'corridors-hit']}
        renderWorldCopies={false}
        cursor={hover || cpTip ? 'pointer' : 'grab'}
        attributionControl={false}
        onLoad={(e) => {
          const m = e.target
          if (!m.hasImage('route-arrow')) m.addImage('route-arrow', arrowImage())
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
          if (/webgl/i.test(String(e.error?.message ?? ''))) p.onMapError()
        }}
        onMouseMove={onMove}
        onMouseLeave={() => {
          setCorridorHover([])
          setHover(null)
        }}
        onClick={onClick}
        style={{ position: 'absolute', inset: 0 }}
      >
        <Source id="zones" type="geojson" data={zones}>
          <Layer id="zones-fill" type="fill" layout={{ visibility: p.layers.includes('zones') ? 'visible' : 'none' }} paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': 0.12 }} />
          <Layer id="zones-line" type="line" layout={{ visibility: p.layers.includes('zones') ? 'visible' : 'none' }} paint={{ 'line-color': ['get', 'color'], 'line-width': 1, 'line-dasharray': [3, 2], 'line-opacity': 0.7 }} />
        </Source>
        <Source id="corridors" type="geojson" data={corridors} promoteId="fid">
          <Layer
            id="corridors-hit"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round', visibility: p.layers.includes('main') ? 'visible' : 'none' }}
            paint={{
              'line-color': '#000000',
              'line-width': ['+', ['get', 'w'], 22],
              'line-opacity': 0.01,
            }}
          />
          <Layer
            id="corridors-aura"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round', visibility: p.layers.includes('main') ? 'visible' : 'none' }}
            paint={{
              'line-color': ['get', 'auraColor'],
              'line-width': [
                '*',
                ['+', ['*', ['get', 'w'], 0.9], 3.2],
                [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  1.85,
                  ['boolean', ['feature-state', 'dim'], false],
                  0.6,
                  1,
                ],
              ],
              'line-blur': 5,
              'line-opacity': [
                'case',
                ['boolean', ['feature-state', 'hover'], false],
                0.65,
                ['boolean', ['feature-state', 'dim'], false],
                0,
                p.cp || selected ? 0.32 : 0.12,
              ],
            }}
          />
          <Layer
            id="corridors"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round', visibility: p.layers.includes('main') ? 'visible' : 'none' }}
            paint={{
              'line-color': ['get', 'color'],
              'line-width': [
                '*',
                ['+', ['*', ['get', 'w'], 0.34], 1.15],
                [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  1.45,
                  ['boolean', ['feature-state', 'dim'], false],
                  0.88,
                  1,
                ],
              ],
              'line-blur': 0,
              'line-opacity': [
                'case',
                ['boolean', ['feature-state', 'hover'], false],
                1,
                ['boolean', ['feature-state', 'dim'], false],
                0.22,
                0.88,
              ],
            }}
          />
        </Source>
        <Source id="alternatives" type="geojson" data={alternatives}>
          <Layer
            id="alternatives-aura"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': colors.alternative, 'line-width': 6, 'line-blur': 4, 'line-opacity': 0.22 }}
          />
          <Layer
            id="alternatives"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': colors.alternative, 'line-width': 1.75, 'line-dasharray': [2, 2], 'line-opacity': 0.88 }}
          />
        </Source>
        <Source id="route-nodes" type="geojson" data={routeNodes}>
          <Layer
            id="route-nodes-glow"
            type="circle"
            layout={{ visibility: p.layers.includes('main') || selected ? 'visible' : 'none' }}
            paint={{ 'circle-radius': 6.5, 'circle-color': '#f59e0b', 'circle-blur': 0.9, 'circle-opacity': 0.45 }}
          />
          <Layer
            id="route-nodes-mid"
            type="circle"
            layout={{ visibility: p.layers.includes('main') || selected ? 'visible' : 'none' }}
            paint={{ 'circle-radius': 3.2, 'circle-color': '#fde68a', 'circle-blur': 0.3, 'circle-opacity': 0.88 }}
          />
          <Layer
            id="route-nodes-core"
            type="circle"
            layout={{ visibility: p.layers.includes('main') || selected ? 'visible' : 'none' }}
            paint={{ 'circle-radius': 1.6, 'circle-color': '#ffffff', 'circle-opacity': 1 }}
          />
        </Source>
        <Source id="selected" type="geojson" data={selectedFc}>
          <Layer id="selected-aura" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': '#f59e0b', 'line-width': 18, 'line-blur': 10, 'line-opacity': 0.72 }} />
          <Layer id="selected-halo" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': '#fbbf24', 'line-width': 7.5, 'line-blur': 3.5, 'line-opacity': 0.65 }} />
          <Layer id="selected-line" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': colors.selected, 'line-width': 2.5, 'line-opacity': 1 }} />
          <Layer id="selected-arrows" type="symbol" layout={{ 'symbol-placement': 'line', 'symbol-spacing': 80, 'icon-image': 'route-arrow', 'icon-size': 0.5, 'icon-allow-overlap': true, 'icon-rotation-alignment': 'map' }} />
        </Source>

        {/* Country names: HTML with the app's own font (no glyphs to build) */}
        {zoom >= (p.view === '3d' ? 1.05 : 1.15) &&
          p.layers.includes('names') &&
          labels
            .filter((l) => p.view === '2d' || isFrontHemisphere(l.lng, l.lat, center[0], center[1], zoom))
            .map((l) => (
              <Marker key={l.iso} longitude={l.lng} latitude={l.lat} anchor="center" opacityWhenCovered="0" style={{ pointerEvents: 'none' }}>
                <span className="rmap__country">{l.name}</span>
              </Marker>
            ))}

        {ports
          .filter((port) => p.view === '2d' || isFrontHemisphere(port.lngLat[0], port.lngLat[1], center[0], center[1], zoom))
          .map((port) => (
            <Marker key={port.id} longitude={port.lngLat[0]} latitude={port.lngLat[1]} anchor="center" opacityWhenCovered="0">
              <span className="rport" title={`${port.name} · ${port.code}`}>
                <span className="rport__icon">
                  <Anchor size={12} aria-hidden="true" />
                </span>
                <span className="rport__name">{port.name}</span>
              </span>
            </Marker>
          ))}

        {CHOKEPOINTS.filter((c) => p.view === '2d' || isFrontHemisphere(c.lngLat[0], c.lngLat[1], center[0], center[1], zoom)).map((c) => {
          const v = cpValue(c, p.f)
          const d = dependencyOf(c)
          const share = shareOf(c, p.f)
          const size = chokepointSize(v)
          const on = p.cp === c.id && !selected
          const n = order.indexOf(c.id)
          const dim = (selected && n < 0) || (!selected && p.cp && !on)
          return (
            <Marker key={c.id} longitude={c.lngLat[0]} latitude={c.lngLat[1]} anchor="center" opacityWhenCovered="0">
              <button
                type="button"
                className={`rcp rcp--${d.level} ${on ? 'is-on' : ''} ${p.hoverCp === c.id ? 'is-hover' : ''} ${dim ? 'is-dim' : ''}`}
                style={{ width: size, height: size, ['--lvl' as string]: colors.level[d.level] }}
                aria-label={`${c.name}، سهم ${fa1(share)} درصد، وابستگی ${LEVEL_LABEL[d.level]}`}
                aria-pressed={on}
                onMouseEnter={() => {
                  const pt = mapRef.current?.project(c.lngLat)
                  setHover(null)
                  setCpTip(pt ? { cp: c, x: pt.x, y: pt.y } : null)
                  p.onHoverCp(c.id)
                }}
                onMouseLeave={() => {
                  setCpTip(null)
                  p.onHoverCp(null)
                }}
                onFocus={() => {
                  const pt = mapRef.current?.project(c.lngLat)
                  setHover(null)
                  setCpTip(pt ? { cp: c, x: pt.x, y: pt.y } : null)
                  p.onHoverCp(c.id)
                }}
                onBlur={() => {
                  setCpTip(null)
                  p.onHoverCp(null)
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  setCpTip(null)
                  p.onSelectCp(c.id)
                }}
              >
                <span className="rcp__dot" aria-hidden="true" />
                {n >= 0 && (
                  <span className="rcp__n" aria-hidden="true">
                    {fa1(n + 1)}
                  </span>
                )}
              </button>
            </Marker>
          )
        })}
      </Map>

      {/* Chokepoint marker tooltip matching standard map chart-tip */}
      {cpTip && !pick && (
        <div
          className="rtip chart-tip"
          dir="rtl"
          style={{
            left: Math.max(12, Math.min(cpTip.x + 14, (wrapRef.current?.clientWidth ?? 600) - 248)),
            top: Math.max(12, Math.min(cpTip.y + 12, (wrapRef.current?.clientHeight ?? 400) - 140)),
          }}
          role="tooltip"
        >
          <p className="chart-tip__label">{cpTip.cp.name}</p>
          <ul className="chart-tip__list">
            <li>
              <span
                className="chart-tip__ind chart-tip__ind--dot"
                style={{ background: colors.level[dependencyOf(cpTip.cp).level] }}
                aria-hidden="true"
              />
              <span className="chart-tip__name">ارزش عبوری</span>
              <span className="chart-tip__value">{money(cpValue(cpTip.cp, p.f))}</span>
            </li>
            <li>
              <span className="chart-tip__name">سهم و مواجهه</span>
              <span className="chart-tip__value">
                {fa1(shareOf(cpTip.cp, p.f))}٪ · {LEVEL_LABEL[dependencyOf(cpTip.cp).level]}
              </span>
            </li>
          </ul>
          <p className="chart-tip__foot">
            <MousePointerClick size={13} aria-hidden="true" /> کلیک برای جزئیات گلوگاه
          </p>
        </div>
      )}

      {/* Corridor tooltip (§12), clamped cleanly inside stage */}
      {hover && !cpTip && !pick && (
        <div
          className="rtip chart-tip"
          dir="rtl"
          style={{
            left: Math.max(12, Math.min(hover.x + 12, (wrapRef.current?.clientWidth ?? 600) - 248)),
            top: Math.max(12, Math.min(hover.y + 12, (wrapRef.current?.clientHeight ?? 400) - 140)),
          }}
          role="tooltip"
        >
          <p className="chart-tip__label">{corridorName(hover.c)}</p>
          <ul className="chart-tip__list">
            <li>
              <span className="chart-tip__name">{metric === 'weight' ? 'حجم مسیر' : 'ارزش مسیر'}</span>
              <span className="chart-tip__value">
                {metric === 'weight' ? `${fa1(hover.c.value)} م‌تن` : money(hover.c.value)}
              </span>
            </li>
            <li>
              <span className="chart-tip__name">تعداد مسیر و کالا</span>
              <span className="chart-tip__value">
                {fa1(hover.c.routes.length)} مسیر · {hover.c.mainGood}
              </span>
            </li>
          </ul>
          <p className="chart-tip__foot">
            <MousePointerClick size={13} aria-hidden="true" /> کلیک برای دیدن مسیرها
          </p>
        </div>
      )}
      {/* Several routes on one stretch: pick one */}
      {pick && (
        <div
          ref={pickRef}
          className="rpick"
          style={{
            left: Math.max(12, Math.min(pick.x + 8, (wrapRef.current?.clientWidth ?? 600) - 270)),
            top: Math.max(12, Math.min(pick.y + 8, (wrapRef.current?.clientHeight ?? 400) - 220)),
          }}
          role="menu"
          aria-label="مسیرهای این کریدور"
          onClick={(e) => e.stopPropagation()}
        >
          <p className="rpick__head">انتخاب مسیر ({fa1(pick.routes.length)})</p>
          <div className="rpick__list">
            {pick.routes.map((id) => {
              const r = routeById(id)!
              const isCurrent = p.route === id
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitem"
                  className={isCurrent ? 'is-current' : ''}
                  onClick={() => (setPick(null), p.onSelectRoute(id))}
                >
                  <span className="rpick__info">
                    <span className="rpick__title">
                      {r.from.name.replace('بندر ', '')} ← {r.to.name.replace('بندر ', '')}
                    </span>
                    <span className="rpick__good">{r.goods[0]?.name}</span>
                  </span>
                  <span className="rpick__v">{metric === 'weight' ? `${fa1(amountOf(r))} م‌تن` : money(routeValue(r, p.f))}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      {p.children?.(api)}
    </div>
  )
}

/** A corridor's name: from its first route's ends when it is one route, else «n مسیر» */
function corridorName(c: CorridorProps): string {
  const r = routeById(c.routes[0])
  if (c.routes.length === 1 && r) return `${r.from.name} ← ${r.to.name}`
  return `کریدور ${fa1(c.routes.length)} مسیر`
}
