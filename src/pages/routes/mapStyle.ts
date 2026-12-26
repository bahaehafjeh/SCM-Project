import type { SkySpecification, StyleSpecification } from 'maplibre-gl'
import type { Mode } from '../../data/routes'
import type { Level } from '../../lib/routes/metrics'

/**
 * Map colours and style, in one place (routes-map-prompt §5-2). The base-map colours have no design
 * token, so they are written here and nowhere else; everything else reads the design tokens, resolved
 * at run time because WebGL paint cannot read CSS variables.
 */
export const MAP_COLORS = {
  ocean: '#dfe7f0',
  land: '#f4f6f9',
  coast: '#b7c7d6',
  border: '#cbd5e1',
  countryLabel: '#8A96A3',
  horizon: '#b4c6dc',
} as const

export const MAP_COLORS_DARK = {
  ocean: '#090f18',
  land: '#161f2b',
  coast: '#3c4e66',
  border: '#2c3a4e',
  countryLabel: '#cbd5e1',
  horizon: '#1e314d',
} as const

export const mapColorsFor = (dark: boolean) => (dark ? MAP_COLORS_DARK : MAP_COLORS)

export const iranFillFor = (dark: boolean) => (dark ? '#3b82f6' : token('--brand-shades-900', '#1e3a8a'))

/** A design token's value (custom properties resolve their var() chains when computed) */
export function token(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/** Token-backed colours of the data layers */
export const dataColors = () => ({
  corridor: token('--raw-blue-600', '#416dff'),
  selected: token('--raw-orange-500', '#f97316'),
  alternative: token('--raw-violet-500', '#8b5cf6'),
  iran: token('--brand-shades-900', '#1e3a8a'),
  level: {
    high: token('--raw-red-600', '#dc2626'),
    medium: token('--raw-yellow-500', '#eab308'),
    low: token('--raw-neutral-400', '#a3a3a3'),
  } satisfies Record<Level, string>,
  mode: {
    sea: token('--raw-blue-600', '#416dff'),
    road: token('--raw-emerald-600', '#059669'),
    mixed: token('--raw-amber-500', '#f59e0b'),
    unknown: token('--raw-slate-500', '#64748b'),
  } satisfies Record<Mode, string>,
})

const base = typeof import.meta !== 'undefined' ? import.meta.env.BASE_URL : '/'
export const MAP_FILES = { countries: `${base}map/countries-50m.geojson`, land: `${base}map/land-50m.geojson`, names: `${base}map/country-names-fa.json` }

/**
 * The base map from local GeoJSON (Natural Earth 1:50m): matches TrendsMap base palette.
 */
export function baseStyle(iran: boolean, dark = false): StyleSpecification {
  const palette = mapColorsFor(dark)
  const iranColor = iranFillFor(dark)
  return {
    version: 8,
    sources: {
      countries: { type: 'geojson', data: MAP_FILES.countries },
      land: { type: 'geojson', data: MAP_FILES.land },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': palette.ocean } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': palette.land } },
      { id: 'countries-base', type: 'fill', source: 'countries', paint: { 'fill-color': palette.land, 'fill-opacity': 0.96 } },
      // «به سمت ایران»: Iran filled
      { id: 'iran', type: 'fill', source: 'countries', filter: ['==', ['get', 'iso'], 'IRN'], layout: { visibility: iran ? 'visible' : 'none' }, paint: { 'fill-color': iranColor, 'fill-opacity': dark ? 0.55 : 0.85 } },
      { id: 'borders', type: 'line', source: 'countries', paint: { 'line-color': palette.border, 'line-width': dark ? 0.7 : 0.6 } },
      { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': palette.coast, 'line-width': dark ? 0.8 : 0.65 } },
    ],
  }
}

/** The globe's atmosphere (3D), matching TrendsMap */
export const SKY: SkySpecification = {
  'sky-color': '#eef2f7',
  'horizon-color': MAP_COLORS.horizon,
  'fog-color': '#e2e8f0',
  'sky-horizon-blend': 0.25,
  'horizon-fog-blend': 0.25,
  'atmosphere-blend': 0.12,
}

export const SKY_DARK: SkySpecification = {
  'sky-color': '#05080f',
  'horizon-color': MAP_COLORS_DARK.horizon,
  'fog-color': '#0b1220',
  'sky-horizon-blend': 0.28,
  'horizon-fog-blend': 0.28,
  'atmosphere-blend': 0.24,
}

export const skyFor = (dark: boolean): SkySpecification => (dark ? SKY_DARK : SKY)

/** Overview camera: 2D bounds (§5-5) and the 3D centre */
export const WORLD_BOUNDS: [[number, number], [number, number]] = [
  [-150, -46],
  [165, 68],
]
export const GLOBE_CENTER = { longitude: 55, latitude: 22, zoom: 1.15 }
/** Camera padding: room for the controls and the footer (§5-5) */
export const CAMERA_PADDING = { top: 64, bottom: 70, left: 24, right: 24 }

/** Corridor width: 0.7 + 4.8 × √(value / max) */
export const corridorWidth = (value: number, max: number) => 0.7 + 4.8 * Math.sqrt(max > 0 ? value / max : 0)
/** Chokepoint marker diameter: 9 + 0.76 × √value */
export const chokepointSize = (value: number) => 9 + 0.76 * Math.sqrt(Math.max(0, value))

export interface CountryLabel {
  iso: string
  name: string
  lng: number
  lat: number
  pop: number
}

export interface MapBoundsBox {
  west: number
  south: number
  east: number
  north: number
}

const DEG_TO_RAD = Math.PI / 180

export function isFrontHemisphere(lng: number, lat: number, centerLng: number, centerLat: number, zoom = 1): boolean {
  const phi1 = lat * DEG_TO_RAD
  const phi2 = centerLat * DEG_TO_RAD
  const dLambda = (lng - centerLng) * DEG_TO_RAD
  const cosTheta = Math.sin(phi1) * Math.sin(phi2) + Math.cos(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  const minCos = zoom < 1.8 ? 0.24 : 0.1
  return cosTheta > minCos
}

export function readMapBounds(map: { getBounds?: () => { getWest(): number; getSouth(): number; getEast(): number; getNorth(): number } } | null | undefined): MapBoundsBox | null {
  const b = map?.getBounds?.()
  if (!b) return null
  return {
    west: b.getWest(),
    south: b.getSouth(),
    east: b.getEast(),
    north: b.getNorth(),
  }
}

/** Minimum country population required to even attempt labeling at a given zoom level. */
function minPopulationForZoom(zoom: number): number {
  if (zoom < 1.55) return 32_000_000
  if (zoom < 2.25) return 9_000_000
  if (zoom < 3.2) return 2_500_000
  if (zoom < 4.5) return 500_000
  if (zoom < 5.7) return 100_000
  return 0
}

/** Approximate screen-space pixel coordinates for collision detection at the current zoom. */
function projectLabelPx(
  lng: number,
  lat: number,
  zoom: number,
  view: '2d' | '3d',
  center: [number, number],
): [number, number] {
  const worldPx = 512 * Math.pow(2, zoom)
  const clampedLat = Math.max(-84, Math.min(84, lat))
  if (view === '3d') {
    const scale = worldPx / (2 * Math.PI)
    const phi = clampedLat * DEG_TO_RAD
    const phi0 = center[1] * DEG_TO_RAD
    let dLambda = (lng - center[0]) * DEG_TO_RAD
    while (dLambda > Math.PI) dLambda -= 2 * Math.PI
    while (dLambda < -Math.PI) dLambda += 2 * Math.PI
    const x = Math.cos(phi) * Math.sin(dLambda) * scale
    const y = -(Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(dLambda)) * scale
    return [x, y]
  }
  const px = ((lng + 180) / 360) * worldPx
  const sinLat = Math.sin(clampedLat * DEG_TO_RAD)
  const py = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * worldPx
  return [px, py]
}

export function selectVisibleCountryLabels(
  labels: CountryLabel[],
  opts: {
    view: '2d' | '3d'
    zoom: number
    center: [number, number]
    bounds?: MapBoundsBox | null
  },
): CountryLabel[] {
  const { view, zoom, center, bounds } = opts
  const minZoom = view === '3d' ? 1.05 : 1.15
  if (zoom < minZoom) return []

  const minPop = minPopulationForZoom(zoom)
  const worldPx = 512 * Math.pow(2, zoom)
  // Extra breathing room at lower zoom so labels stay airy; tightens slightly on deep zoom
  const padX = zoom < 3 ? 18 : zoom < 5 ? 14 : 10
  const boxH = zoom < 3 ? 24 : zoom < 5 ? 21 : 18

  const placed: { x: number; y: number; halfW: number; halfH: number }[] = []
  const visible: CountryLabel[] = []

  for (const l of labels) {
    if (l.pop < minPop) continue

    if (view === '3d' && !isFrontHemisphere(l.lng, l.lat, center[0], center[1], zoom)) {
      continue
    }

    if (bounds && zoom >= 1.6) {
      const padLng = Math.max(4, 14 / zoom)
      const padLat = Math.max(3, 10 / zoom)
      if (l.lat < bounds.south - padLat || l.lat > bounds.north + padLat) continue
      const span = bounds.east - bounds.west
      if (span > 0 && span < 330) {
        const w = bounds.west - padLng
        const e = bounds.east + padLng
        if (w >= -180 && e <= 180 && (l.lng < w || l.lng > e)) continue
      }
    }

    const [x, y] = projectLabelPx(l.lng, l.lat, zoom, view, center)
    const halfW = Math.max(34, l.name.length * 6.8 + padX) * 0.5
    const halfH = boxH * 0.5

    let overlaps = false
    for (const box of placed) {
      let dx = Math.abs(x - box.x)
      if (view === '2d' && dx > worldPx * 0.5) dx = worldPx - dx
      if (dx < halfW + box.halfW && Math.abs(y - box.y) < halfH + box.halfH) {
        overlaps = true
        break
      }
    }
    if (overlaps) continue

    placed.push({ x, y, halfW, halfH })
    visible.push(l)
  }

  return visible
}

