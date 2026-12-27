import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import type { Feature, FeatureCollection, LineString, MultiLineString, Point, Polygon, Position } from 'geojson'
import 'maplibre-gl/dist/maplibre-gl.css'
import * as maplibregl from 'maplibre-gl'
// MapLibre finds its worker next to its own module; Vite's pre-bundled copy has none there, so the
// worker is bundled by Vite (with what it imports) and its address given explicitly, in dev and build
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { Anchor, MousePointerClick } from '../../components/ui/icons'
import { CHOKEPOINTS, COUNTRY_FA, ROUTES, routeById } from '../../data/routes'
import type { TradeRoute } from '../../data/routes'
import { LEVEL_LABEL, cpValue, dependencyOf, keptGoods, routeValue, shareOf } from '../../lib/routes/metrics'
import type { Filters } from '../../lib/routes/metrics'
import type { Layer as LayerKey, View } from '../../lib/routes/url'
import { CursorTooltipPortal } from '../../components/ui/FloatingPortal'
import { useIsDarkTheme } from '../../lib/useIsDarkTheme'
import { CAMERA_PADDING, GLOBE_CENTER, MAP_FILES, WORLD_BOUNDS, baseStyle, chokepointSize, corridorWidth, dataColors, iranFillFor, isFrontHemisphere, mapColorsFor, readMapBounds, selectVisibleCountryLabels, skyFor } from './mapStyle'
import type { CountryLabel, MapBoundsBox } from './mapStyle'
import { fa, fa1, money } from './format'

maplibregl.setWorkerUrl(workerUrl)

const DEG = Math.PI / 180
const RAD = 180 / Math.PI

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

const ptKey = (pt: Position) => `${pt[0].toFixed(2)},${pt[1].toFixed(2)}`
const segKey = (a: Position, b: Position) => {
  const ka = ptKey(a)
  const kb = ptKey(b)
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`
}

/**
 * Assign each active route a balanced integer lane slot (0, +1, -1, +2, -2, ...) when it shares
 * sea/road waypoints with other active routes, so overlapping routes separate cleanly across shared
 * channels while tapering smoothly back to the exact single port dot at both endpoints.
 */
function computeRouteSlots(routes: TradeRoute[], valueOf: (r: TradeRoute) => number): globalThis.Map<string, number> {
  const segOwners = new globalThis.Map<string, string[]>()
  for (const r of routes) {
    const c = r.geometry.coordinates
    for (let i = 0; i < c.length - 1; i++) {
      const k = segKey(c[i], c[i + 1])
      const list = segOwners.get(k)
      if (list) {
        if (!list.includes(r.id)) list.push(r.id)
      } else {
        segOwners.set(k, [r.id])
      }
    }
  }

  const neighbors = new globalThis.Map<string, Set<string>>()
  for (const r of routes) neighbors.set(r.id, new Set())
  for (const owners of segOwners.values()) {
    if (owners.length < 2) continue
    for (let i = 0; i < owners.length; i++) {
      for (let j = i + 1; j < owners.length; j++) {
        neighbors.get(owners[i])!.add(owners[j])
        neighbors.get(owners[j])!.add(owners[i])
      }
    }
  }

  // Balanced centered slot order: 0, +1, -1, +2, -2, ...
  const slotAt = (k: number) => (k === 0 ? 0 : k % 2 === 1 ? Math.ceil(k / 2) : -k / 2)
  const ordered = [...routes].sort((a, b) => valueOf(b) - valueOf(a))
  const slots = new globalThis.Map<string, number>()

  for (const r of ordered) {
    const used = new Set<number>()
    for (const nb of neighbors.get(r.id) ?? []) {
      const s = slots.get(nb)
      if (s !== undefined) used.add(s)
    }
    let k = 0
    while (used.has(slotAt(k))) k++
    slots.set(r.id, Math.max(-3, Math.min(3, slotAt(k))))
  }

  return slots
}

const smooth01 = (x: number) => {
  const c = Math.max(0, Math.min(1, x))
  return c * c * (3 - 2 * c)
}

/**
 * Shift interior vertices perpendicularly by a lane slot while tapering smoothly to 0 at both
 * start and end ports so all routes sharing a port converge onto one single endpoint dot.
 */
function applyTaperedOffset(coords: Position[], slot: number): Position[] {
  const n = coords.length
  if (slot === 0 || n < 3) return coords

  const cum: number[] = [0]
  let total = 0
  for (let i = 1; i < n; i++) {
    const midLat = (coords[i][1] + coords[i - 1][1]) * 0.5
    const cosLat = Math.max(0.25, Math.cos(midLat * DEG))
    const dx = (coords[i][0] - coords[i - 1][0]) * cosLat
    const dy = coords[i][1] - coords[i - 1][1]
    total += Math.hypot(dx, dy)
    cum.push(total)
  }
  if (total < 1e-4) return coords

  const overallDx = coords[n - 1][0] - coords[0][0]
  const overallDy = coords[n - 1][1] - coords[0][1]
  const flip = (Math.abs(overallDx) >= Math.abs(overallDy) ? overallDx < 0 : overallDy < 0) ? -1 : 1
  const baseAmp = Math.min(0.45, Math.max(0.1, total * 0.02)) * slot * flip
  const ramp = Math.min(total * 0.25, 7.5)

  const out: Position[] = [coords[0]]
  for (let i = 1; i < n - 1; i++) {
    const dStart = cum[i]
    const dEnd = total - cum[i]
    const taper = smooth01(dStart / ramp) * smooth01(dEnd / ramp)
    if (taper <= 1e-4) {
      out.push(coords[i])
      continue
    }
    const cosLat = Math.max(0.25, Math.cos(coords[i][1] * DEG))
    const tx = (coords[i + 1][0] - coords[i - 1][0]) * cosLat
    const ty = coords[i + 1][1] - coords[i - 1][1]
    const len = Math.hypot(tx, ty)
    if (len < 1e-6) {
      out.push(coords[i])
      continue
    }
    const nx = -ty / len
    const ny = tx / len
    const amp = baseAmp * taper
    const lng = coords[i][0] + (nx * amp) / cosLat
    const lat = Math.max(-85, Math.min(85, coords[i][1] + ny * amp))
    out.push([lng, lat])
  }
  out.push(coords[n - 1])
  return out
}

function computeBearing(a: [number, number], b: [number, number]): number {
  const phi1 = a[1] * DEG
  const phi2 = b[1] * DEG
  const dLambda = (b[0] - a[0]) * DEG
  const y = Math.sin(dLambda) * Math.cos(phi2)
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  return ((Math.atan2(y, x) * RAD) + 360) % 360
}

interface SampledTrack {
  pts: [number, number][]
  cum: number[]
  total: number
}

function buildSampledTrack(coords: Position[]): SampledTrack {
  const pts: [number, number][] = coords.map((c) => [c[0], c[1]])
  const cum: number[] = [0]
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0]
    const dy = pts[i][1] - pts[i - 1][1]
    total += Math.hypot(dx, dy)
    cum.push(total)
  }
  return { pts, cum, total }
}

function sampleRouteTrack(track: SampledTrack, t: number): { coord: [number, number]; bearing: number } {
  const { pts, cum, total } = track
  if (pts.length < 2 || total <= 1e-6) {
    const p0 = pts[0] ?? [0, 0]
    return { coord: [wrapLng(p0[0]), p0[1]], bearing: 0 }
  }
  const target = Math.max(0, Math.min(1, t)) * total
  let lo = 0
  let hi = cum.length - 2
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (cum[mid] <= target) lo = mid
    else hi = mid - 1
  }
  const segLen = cum[lo + 1] - cum[lo]
  const frac = segLen > 1e-9 ? (target - cum[lo]) / segLen : 0
  const a = pts[lo]
  const b = pts[lo + 1]
  const lng = wrapLng(a[0] + (b[0] - a[0]) * frac)
  const lat = a[1] + (b[1] - a[1]) * frac
  return { coord: [lng, lat], bearing: computeBearing([wrapLng(a[0]), a[1]], [wrapLng(b[0]), b[1]]) }
}

/** Minimal crisp directional chevron matching PerformanceMap's flow arrows */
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
  ctx.fillStyle = dark ? '#fb923c' : '#9a3412'
  ctx.fill()
  return ctx.getImageData(0, 0, size, size)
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
  onSelectPort?: (portId: string) => void
  onClearSelection?: () => void
  onMapInteract?: () => void
  onMapError: () => void
  metric?: 'value' | 'weight'
  /** Overlays drawn over the map (controls, time-lapse, banners) with the map's own handle */
  children?: (api: { zoomIn: () => void; zoomOut: () => void; locate: () => void }) => ReactNode
}

interface RouteFeatureProps {
  fid: number
  routeId: string
  value: number
  w: number
  color: string
  auraColor: string
  mainGood: string
}

/**
 * The map: each active trade route is drawn as its own direct, individually hoverable & clickable line
 * with lateral lane separation where routes share corridors — zero multi-route ambiguity.
 */
export function MapView(p: MapViewProps) {
  const mapRef = useRef<MapRef>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const hoveredFidsRef = useRef<number[]>([])
  const [loaded, setLoaded] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [center, setCenter] = useState<[number, number]>([GLOBE_CENTER.longitude, GLOBE_CENTER.latitude])
  const [bounds, setBounds] = useState<MapBoundsBox | null>(null)
  const [labels, setLabels] = useState<CountryLabel[]>([])
  const [hover, setHover] = useState<{ x: number; y: number; routeId: string; amount: number } | null>(null)
  const [cpTip, setCpTip] = useState<{ cp: (typeof CHOKEPOINTS)[number]; x: number; y: number } | null>(null)
  const isDark = useIsDarkTheme()
  const colors = useMemo(dataColors, [])
  // The projection the map starts with is part of the style; later switches wait for the style (below)
  const style = useMemo(
    () => ({
      ...baseStyle(p.iran, isDark),
      projection: { type: p.view === '3d' ? 'globe' : 'mercator' },
      ...(p.view === '3d' ? { sky: skyFor(isDark) } : {}),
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

  // ── Data: 1 individual GeoJSON feature per TradeRoute ──
  const metric = p.metric ?? 'value'
  const amountOf = (r: TradeRoute) => (metric === 'weight' ? (r.value > 0 ? (routeValue(r, p.f) / r.value) * r.tonnes : 0) : routeValue(r, p.f))

  const routeSlots = useMemo(() => {
    const active = p.routes.filter((r) => amountOf(r) > 0)
    return computeRouteSlots(active, amountOf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.routes, p.f, metric])

  const corridors: FeatureCollection<LineString | MultiLineString, RouteFeatureProps> = useMemo(() => {
    const active = p.routes
      .map((r) => ({ r, val: amountOf(r) }))
      .filter((x) => x.val > 0)
    const max = Math.max(0, ...active.map((x) => x.val))
    // Sort descending by value so larger routes render beneath smaller routes (smaller ones remain visible & clickable)
    const ordered = [...active].sort((a, b) => b.val - a.val)

    const features: Feature<LineString | MultiLineString, RouteFeatureProps>[] = ordered.map(({ r, val }, i) => {
      const mode = r.mode
      const color = colors.mode[mode]
      const auraColor =
        mode === 'mixed' ? '#f59e0b' : mode === 'road' ? '#10b981' : mode === 'unknown' ? '#94a3b8' : '#6387ff'
      const curved = applyTaperedOffset(smoothCoords(r.geometry.coordinates), routeSlots.get(r.id) ?? 0)
      const geometry = p.view === '2d' ? splitAntimeridian(curved) : { type: 'LineString' as const, coordinates: curved }
      const activeGoods = keptGoods(r, p.f)
      const mainGood = [...(activeGoods.length ? activeGoods : r.goods)].sort((a, b) => b.value - a.value)[0]?.name ?? ''
      return {
        type: 'Feature',
        id: i,
        geometry,
        properties: {
          fid: i,
          routeId: r.id,
          value: val,
          w: corridorWidth(val, max),
          color,
          auraColor,
          mainGood,
        },
      }
    })
    return { type: 'FeatureCollection', features }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.routes, p.f, metric, p.view, routeSlots, colors])

  const visibleChokepoints = useMemo(
    () => CHOKEPOINTS.filter((c) => cpValue(c, p.f) > 0 || p.cp === c.id),
    [p.f, p.cp],
  )

  const zones: FeatureCollection<Polygon> = useMemo(
    () => ({
      type: 'FeatureCollection',
      features: visibleChokepoints.map((c) => ({
        type: 'Feature',
        properties: { id: c.id, color: colors.level[dependencyOf(c).level] },
        geometry: c.zone,
      })),
    }),
    [colors, visibleChokepoints],
  )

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
                properties: { id: r.id, routeId: r.id, value: amountOf(r) },
                geometry: p.view === '2d' ? splitAntimeridian(curved) : { type: 'LineString', coordinates: curved },
              }
            })
        : [],
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, p.routes, p.layers, p.view, p.f, metric])

  const selectedCurved = useMemo(
    () => (selected ? applyTaperedOffset(smoothCoords(selected.geometry.coordinates), routeSlots.get(selected.id) ?? 0) : null),
    [selected, routeSlots],
  )

  const selectedTrack = useMemo(
    () => (selectedCurved ? buildSampledTrack(selectedCurved) : null),
    [selectedCurved],
  )

  const selectedTrackRef = useRef<SampledTrack | null>(selectedTrack)
  selectedTrackRef.current = selectedTrack

  const emptyFlowArrows = useMemo<FeatureCollection<Point>>(
    () => ({ type: 'FeatureCollection', features: [] }),
    [],
  )

  const selectedFc: FeatureCollection<LineString | MultiLineString> = useMemo(() => {
    return {
      type: 'FeatureCollection',
      features: selectedCurved
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: p.view === '2d' ? splitAntimeridian(selectedCurved) : { type: 'LineString', coordinates: selectedCurved },
            },
          ]
        : [],
    }
  }, [selectedCurved, p.view])

  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m) return
    if (!m.hasImage('route-flow-chevron')) {
      m.addImage('route-flow-chevron', createFlowChevronImage(isDark), { pixelRatio: 2 })
    }
    const arrowSrc = m.getSource('selected-flow-arrows') as maplibregl.GeoJSONSource | undefined
    if (!selectedTrack) {
      arrowSrc?.setData({ type: 'FeatureCollection', features: [] })
      return
    }
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      const staticPts = [0.24, 0.5, 0.76].map((t) => {
        const { coord, bearing } = sampleRouteTrack(selectedTrack, t)
        return {
          type: 'Feature' as const,
          properties: { bearing, alpha: 0.95 },
          geometry: { type: 'Point' as const, coordinates: coord },
        }
      })
      arrowSrc?.setData({ type: 'FeatureCollection', features: staticPts })
      return
    }

    let raf = 0
    const start = performance.now()
    const SPEED = 0.000048
    const COUNT = 3

    const tick = (now: number) => {
      const tr = selectedTrackRef.current
      const src = m.getSource('selected-flow-arrows') as maplibregl.GeoJSONSource | undefined
      if (!tr || !src) return
      const phase = ((now - start) * SPEED) % 1
      const features = Array.from({ length: COUNT }, (_, k) => {
        const t = (phase + k / COUNT) % 1
        const { coord, bearing } = sampleRouteTrack(tr, t)
        const edgeFade = Math.sin(t * Math.PI)
        return {
          type: 'Feature' as const,
          properties: { bearing, alpha: Math.min(1, edgeFade * 1.45) },
          geometry: { type: 'Point' as const, coordinates: coord },
        }
      })
      src.setData({ type: 'FeatureCollection', features })
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [loaded, selectedTrack])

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

  // ── Country names: all countries from local base map, progressively revealed on zoom ──
  useEffect(() => {
    Promise.all([fetch(MAP_FILES.countries).then((r) => r.json()), fetch(MAP_FILES.names).then((r) => r.json())])
      .then(([geo, names]: [{ features: { properties: { iso: string; pop: number; lx: number; ly: number } }[] }, Record<string, string>]) => {
        const ordered = geo.features
          .map((x) => x.properties)
          .filter((x) => names[x.iso])
          .sort((a, b) => b.pop - a.pop)
        setLabels(ordered.map((x) => ({ iso: x.iso, name: names[x.iso], lng: x.lx, lat: x.ly, pop: x.pop })))
      })
      .catch(() => setLabels([]))
  }, [])

  // ── 2D ↔ 3D: the same map, centre and zoom ──
  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m) return
    m.setProjection({ type: p.view === '3d' ? 'globe' : 'mercator' })
    m.setSky(p.view === '3d' ? skyFor(isDark) : {})
  }, [p.view, isDark, loaded])

  // ── Live theme switch for base cartography & flow arrows ──
  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (!loaded || !m) return
    const palette = mapColorsFor(isDark)
    if (m.getLayer('ocean')) m.setPaintProperty('ocean', 'background-color', palette.ocean)
    if (m.getLayer('land')) m.setPaintProperty('land', 'fill-color', palette.land)
    if (m.getLayer('countries-base')) m.setPaintProperty('countries-base', 'fill-color', palette.land)
    if (m.getLayer('iran')) {
      m.setPaintProperty('iran', 'fill-color', iranFillFor(isDark))
      m.setPaintProperty('iran', 'fill-opacity', isDark ? 0.55 : 0.85)
    }
    if (m.getLayer('borders')) {
      m.setPaintProperty('borders', 'line-color', palette.border)
      m.setPaintProperty('borders', 'line-width', isDark ? 0.7 : 0.6)
    }
    if (m.getLayer('coast')) {
      m.setPaintProperty('coast', 'line-color', palette.coast)
      m.setPaintProperty('coast', 'line-width', isDark ? 0.8 : 0.65)
    }
    if (m.hasImage('route-flow-chevron')) m.removeImage('route-flow-chevron')
    m.addImage('route-flow-chevron', createFlowChevronImage(isDark), { pixelRatio: 2 })
  }, [isDark, loaded])

  // ── «به سمت ایران»: fill Iran ──
  useEffect(() => {
    const m = mapRef.current?.getMap()
    if (loaded && m?.getLayer('iran')) m.setLayoutProperty('iran', 'visibility', p.iran ? 'visible' : 'none')
  }, [p.iran, loaded])

  // ── Dim routes that have nothing to do with the selection ──
  useEffect(() => {
    hoveredFidsRef.current = []
    const m = mapRef.current?.getMap()
    if (!loaded || !m?.getSource('corridors')) return
    for (const x of corridors.features) {
      const routeId = x.properties.routeId
      const related = selected ? routeId === selected.id : p.cp ? routeById(routeId)?.chokepoints.includes(p.cp!) ?? false : true
      m.setFeatureState({ source: 'corridors', id: x.properties.fid }, { dim: !related, hover: false })
    }
  }, [loaded, corridors, p.cp, selected])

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

  // Dismiss map hover tooltips whenever the pointer moves onto overlay cards, controls, topbar, or sidebar
  useEffect(() => {
    if (!hover && !cpTip) return
    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (!target?.closest?.('.maplibregl-canvas, .rcp')) {
        setCorridorHover([])
        setHover(null)
        setCpTip(null)
      }
    }
    document.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => document.removeEventListener('pointermove', onPointerMove)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!hover, !!cpTip])

  const geoFilterKey = `${p.iran}|${p.f.origin.join(',')}|${p.f.dest.join(',')}|${p.f.lp.join(',')}|${p.f.up.join(',')}|${p.f.via.join(',')}|${p.f.goods.join(',')}|${p.f.mode.join(',')}|${p.f.form.join(',')}|${p.f.q ?? ''}`
  const hasGeoFilter =
    p.iran ||
    p.f.origin.length > 0 ||
    p.f.dest.length > 0 ||
    p.f.lp.length > 0 ||
    p.f.up.length > 0 ||
    p.f.via.length > 0 ||
    p.f.goods.length > 0 ||
    p.f.mode.length > 0 ||
    p.f.form.length > 0 ||
    p.f.q !== null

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
      if (p.f.via.length === 1) {
        const c = CHOKEPOINTS.find((x) => x.id === p.f.via[0])
        if (c) {
          m.flyTo({ center: c.lngLat, zoom: p.view === '3d' ? 3.1 : 3.8, padding: pad, duration })
          return
        }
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

  const isRelatedFeature = (feat: NonNullable<MapLayerMouseEvent['features']>[number]) => {
    const routeId = String((feat.properties as { routeId?: string }).routeId ?? '')
    return selected ? routeId === selected.id : p.cp ? routeById(routeId)?.chokepoints.includes(p.cp!) ?? false : true
  }

  const pickHoveredFeature = (features: NonNullable<MapLayerMouseEvent['features']>) =>
    features.find((feat) => feat.layer.id === 'corridors' && isRelatedFeature(feat)) ??
    features.find((feat) => feat.layer.id === 'corridors') ??
    features.find((feat) => isRelatedFeature(feat)) ??
    features[0]

  const toViewportPt = (pt: { x: number; y: number }) => {
    const rect = wrapRef.current?.getBoundingClientRect()
    return {
      x: (rect?.left ?? 0) + pt.x,
      y: (rect?.top ?? 0) + pt.y,
    }
  }

  const onMove = (e: MapLayerMouseEvent) => {
    const features = e.features ?? []
    if (!features.length) {
      setCorridorHover([])
      setHover(null)
      return
    }
    const chosen = pickHoveredFeature(features)
    const props = chosen.properties as unknown as RouteFeatureProps
    const fid = typeof props.fid === 'number' ? props.fid : Number(chosen.id ?? -1)
    setCorridorHover(Number.isFinite(fid) && fid >= 0 ? [fid] : [])
    const vp = toViewportPt(e.point)
    setHover({ x: vp.x, y: vp.y, routeId: props.routeId, amount: Number(props.value) })
  }

  const onClick = (e: MapLayerMouseEvent) => {
    p.onMapInteract?.()
    const features = e.features ?? []
    if (!features.length) {
      setHover(null)
      setCpTip(null)
      if (p.route || p.cp) p.onClearSelection?.()
      return
    }
    const chosen = pickHoveredFeature(features)
    const routeId = String((chosen.properties as { routeId?: string; id?: string }).routeId ?? (chosen.properties as { id?: string }).id ?? '')
    if (routeId) {
      setHover(null)
      p.onSelectRoute(routeId)
    }
  }

  const api = {
    zoomIn: () => mapRef.current?.zoomIn(),
    zoomOut: () => mapRef.current?.zoomOut(),
    locate: () => focusCamera(650),
  }

  const order = selected ? selected.chokepoints : []
  const portRoutes = p.cp ? p.routes.filter((r) => r.chokepoints.includes(p.cp!)) : p.routes
  const allVisiblePorts = [...new globalThis.Map(portRoutes.flatMap((r) => [r.from, r.to]).map((x) => [x.id, x])).values()]
  const ports = selected
    ? [selected.from, selected.to]
    : p.layers.includes('ports')
      ? allVisiblePorts
      : p.f.lp.length > 0 || p.f.up.length > 0
        ? allVisiblePorts.filter((port) => p.f.lp.includes(port.id) || p.f.up.includes(port.id))
        : []
  const hoveredRoute = hover ? routeById(hover.routeId) : undefined

  return (
    <div ref={wrapRef} className={`rmap ${p.view === '3d' ? 'is-globe' : ''}`} style={{ ['--map-label' as string]: mapColorsFor(isDark).countryLabel }}>
      <Map
        ref={mapRef}
        mapLib={maplibregl}
        initialViewState={
          p.view === '3d'
            ? { ...GLOBE_CENTER, padding: getPad() }
            : { bounds: WORLD_BOUNDS, fitBoundsOptions: { padding: getPad() } }
        }
        mapStyle={style}
        interactiveLayerIds={['corridors', 'corridors-hit', 'alternatives']}
        renderWorldCopies={false}
        cursor={hover || cpTip ? 'pointer' : 'grab'}
        attributionControl={false}
        onLoad={(e) => {
          const m = e.target
          if (!m.hasImage('route-flow-chevron')) m.addImage('route-flow-chevron', createFlowChevronImage(isDark), { pixelRatio: 2 })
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
        onDragStart={() => p.onMapInteract?.()}
        onWheel={() => p.onMapInteract?.()}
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
              'line-width': ['+', ['get', 'w'], 8],
              'line-opacity': 0.01,
            }}
          />
          <Layer
            id="corridors-casing"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round', visibility: p.layers.includes('main') ? 'visible' : 'none' }}
            paint={{
              'line-color': '#ffffff',
              'line-width': [
                'case',
                ['boolean', ['feature-state', 'hover'], false],
                5.0,
                ['+', ['*', ['get', 'w'], 0.22], 2.2],
              ],
              'line-opacity': [
                'case',
                ['boolean', ['feature-state', 'hover'], false],
                0.88,
                ['boolean', ['feature-state', 'dim'], false],
                0.12,
                0.55,
              ],
            }}
            filter={selected ? ['!=', ['get', 'routeId'], selected.id] : ['literal', true]}
          />
          <Layer
            id="corridors"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round', visibility: p.layers.includes('main') ? 'visible' : 'none' }}
            filter={selected ? ['!=', ['get', 'routeId'], selected.id] : ['literal', true]}
            paint={{
              'line-color': ['get', 'color'],
              'line-width': [
                'case',
                ['boolean', ['feature-state', 'hover'], false],
                3.0,
                ['boolean', ['feature-state', 'dim'], false],
                1.1,
                ['+', ['*', ['get', 'w'], 0.18], 1.0],
              ],
              'line-opacity': [
                'case',
                ['boolean', ['feature-state', 'hover'], false],
                0.94,
                ['boolean', ['feature-state', 'dim'], false],
                0.16,
                0.62,
              ],
            }}
          />
        </Source>
        <Source id="alternatives" type="geojson" data={alternatives}>
          <Layer
            id="alternatives-casing"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': '#ffffff', 'line-width': 3.2, 'line-opacity': 0.52 }}
          />
          <Layer
            id="alternatives"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': colors.alternative, 'line-width': 1.5, 'line-dasharray': [2.2, 2], 'line-opacity': 0.85 }}
          />
        </Source>
        <Source id="route-nodes" type="geojson" data={routeNodes}>
          <Layer
            id="route-nodes-core"
            type="circle"
            layout={{ visibility: p.layers.includes('main') && !p.layers.includes('ports') && !selected ? 'visible' : 'none' }}
            paint={{
              'circle-radius': 2.5,
              'circle-color': '#375dd9',
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 1.2,
              'circle-opacity': 0.78,
            }}
          />
        </Source>
        <Source id="selected" type="geojson" data={selectedFc}>
          <Layer
            id="selected-casing"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': '#ffffff', 'line-width': 5.2, 'line-opacity': 0.9 }}
          />
          <Layer
            id="selected-line"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': colors.selected, 'line-width': 2.8, 'line-opacity': 0.94 }}
          />
        </Source>
        <Source id="selected-flow-arrows" type="geojson" data={emptyFlowArrows}>
          <Layer
            id="selected-flow-arrows-layer"
            type="symbol"
            layout={{
              'icon-image': 'route-flow-chevron',
              'icon-size': 0.85,
              'icon-rotate': ['get', 'bearing'],
              'icon-rotation-alignment': 'map',
              'icon-pitch-alignment': 'map',
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            }}
            paint={{
              'icon-opacity': ['get', 'alpha'],
            }}
          />
        </Source>

        {/* Country names: HTML with the app's own font */}
        {p.layers.includes('names') &&
          selectVisibleCountryLabels(labels, { view: p.view, zoom, center, bounds }).map((l) => (
            <Marker key={l.iso} longitude={l.lng} latitude={l.lat} anchor="center" opacityWhenCovered={p.view === '3d' ? '0' : undefined} style={{ pointerEvents: 'none' }}>
              <span className="rmap__country">{l.name}</span>
            </Marker>
          ))}

        {ports
          .filter((port) => p.view === '2d' || isFrontHemisphere(port.lngLat[0], port.lngLat[1], center[0], center[1], zoom))
          .map((port) => {
            const isPortActive = p.f.lp.includes(port.id) || p.f.up.includes(port.id)
            return (
              <Marker key={port.id} longitude={port.lngLat[0]} latitude={port.lngLat[1]} anchor="center" opacityWhenCovered="0">
                <button
                  type="button"
                  className={`rport ${isPortActive ? 'is-active' : ''}`}
                  title={`${port.name} · ${port.code} — کلیک برای فیلتر روی این بندر`}
                  aria-pressed={isPortActive}
                  onClick={(e) => {
                    e.stopPropagation()
                    setHover(null)
                    setCpTip(null)
                    p.onSelectPort?.(port.id)
                  }}
                >
                  <span className="rport__icon">
                    <Anchor size={9} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <span className="rport__name">{port.name}</span>
                </button>
              </Marker>
            )
          })}

        {visibleChokepoints.filter((c) => p.view === '2d' || isFrontHemisphere(c.lngLat[0], c.lngLat[1], center[0], center[1], zoom)).map((c) => {
          const v = cpValue(c, p.f)
          const d = dependencyOf(c)
          const share = shareOf(c, p.f)
          const size = chokepointSize(v)
          const on = (p.cp === c.id || (!p.cp && p.f.via.includes(c.id))) && !selected
          const n = order.indexOf(c.id)
          const dim = (selected && n < 0) || (!selected && p.cp && !on)
          return (
            <Marker key={c.id} longitude={c.lngLat[0]} latitude={c.lngLat[1]} anchor="center" opacityWhenCovered="0">
              <button
                type="button"
                className={`rcp rcp--${d.level} ${on ? 'is-on' : ''} ${n >= 0 ? 'is-ordered' : ''} ${p.hoverCp === c.id ? 'is-hover' : ''} ${dim ? 'is-dim' : ''}`}
                style={{ width: n >= 0 ? 22 : size, height: n >= 0 ? 22 : size, ['--lvl' as string]: colors.level[d.level] }}
                aria-label={`${c.name}، سهم ${fa1(share)} درصد، وابستگی ${LEVEL_LABEL[d.level]}`}
                aria-pressed={on}
                onMouseEnter={() => {
                  const pt = mapRef.current?.project(c.lngLat)
                  setHover(null)
                  if (pt) {
                    const vp = toViewportPt(pt)
                    setCpTip({ cp: c, x: vp.x, y: vp.y })
                  } else {
                    setCpTip(null)
                  }
                  p.onHoverCp(c.id)
                }}
                onMouseLeave={() => {
                  setCpTip(null)
                  p.onHoverCp(null)
                }}
                onFocus={() => {
                  const pt = mapRef.current?.project(c.lngLat)
                  setHover(null)
                  if (pt) {
                    const vp = toViewportPt(pt)
                    setCpTip({ cp: c, x: vp.x, y: vp.y })
                  } else {
                    setCpTip(null)
                  }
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
                {n >= 0 ? (
                  <span className="rcp__n" aria-hidden="true">
                    {fa1(n + 1)}
                  </span>
                ) : (
                  <span className="rcp__dot" aria-hidden="true" />
                )}
              </button>
            </Marker>
          )
        })}
      </Map>

      {/* Chokepoint marker tooltip — portaled to body above all cards & panels */}
      {cpTip && (
        <CursorTooltipPortal x={cpTip.x} y={cpTip.y} className="routes-page routes-page--glass">
          <div className="rtip chart-tip" role="tooltip">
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
                <span className="chart-tip__name">سهم از ارزش عبوری</span>
                <span className="chart-tip__value">{fa1(shareOf(cpTip.cp, p.f))}٪</span>
              </li>
              <li>
                <span className="chart-tip__name">میزان مواجهه با ریسک</span>
                <span className="chart-tip__value">
                  {fa(dependencyOf(cpTip.cp).score)}٪ · {LEVEL_LABEL[dependencyOf(cpTip.cp).level]}
                </span>
              </li>
            </ul>
            <p className="chart-tip__foot">
              <MousePointerClick size={13} aria-hidden="true" /> کلیک برای جزئیات گلوگاه
            </p>
          </div>
        </CursorTooltipPortal>
      )}

      {/* Individual route tooltip — portaled to body above all cards & panels */}
      {hover && hoveredRoute && !cpTip && (
        <CursorTooltipPortal x={hover.x} y={hover.y} className="routes-page routes-page--glass">
          <div className="rtip chart-tip" role="tooltip">
            <div className="rtip__head">
              <p className="chart-tip__label">
                {hoveredRoute.from.name.replace(/^بندر\s/, '')} ← {hoveredRoute.to.name.replace(/^بندر\s/, '')}
              </p>
              <p className="rtip__route-sub">
                از {COUNTRY_FA[hoveredRoute.originCountry] ?? hoveredRoute.originCountry} به{' '}
                {COUNTRY_FA[hoveredRoute.destCountry] ?? hoveredRoute.destCountry}
              </p>
            </div>
            <ul className="chart-tip__list">
              <li>
                <span className="chart-tip__name">{metric === 'weight' ? 'حجم مسیر' : 'ارزش مسیر'}</span>
                <span className="chart-tip__value">
                  {metric === 'weight' ? `${fa1(hover.amount)} م‌تن` : money(hover.amount)}
                </span>
              </li>
              <li>
                <span className="chart-tip__name">کالای اصلی</span>
                <span className="chart-tip__value">
                  {(() => {
                    const activeGoods = keptGoods(hoveredRoute, p.f)
                    return [...(activeGoods.length ? activeGoods : hoveredRoute.goods)].sort((a, b) => b.value - a.value)[0]?.name ?? '—'
                  })()}
                </span>
              </li>
            </ul>
            <p className="chart-tip__foot">
              <MousePointerClick size={13} aria-hidden="true" /> کلیک برای جزئیات این مسیر
            </p>
          </div>
        </CursorTooltipPortal>
      )}

      {p.children?.(api)}
    </div>
  )
}
