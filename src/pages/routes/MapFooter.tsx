import { useEffect, useRef, useState } from 'react'
import { Check, ChevronsRight } from '../../components/ui/icons'
import type { Layer } from '../../lib/routes/url'
import { MODE_LABEL } from '../../data/routes'
import type { Mode } from '../../data/routes'
import { dataColors } from './mapStyle'

const LAYERS: { key: Layer; label: string }[] = [
  { key: 'main', label: 'مسیرهای اصلی' },
  { key: 'alt', label: 'مسیرهای جایگزین' },
  { key: 'ports', label: 'بنادر' },
  { key: 'zones', label: 'محدودهٔ گلوگاه' },
  { key: 'names', label: 'نام کشورها' },
]

/** Collapsible frosted-glass Layers & Map Legend bar floating above bottom Bento cards */
export function MapFooter({
  layers,
  onLayers,
  activeModes = [],
  onToggleMode,
  closeSignal = 0,
}: {
  layers: Layer[]
  onLayers: (l: Layer[]) => void
  activeModes?: Mode[]
  onToggleMode?: (m: Mode) => void
  closeSignal?: number
}) {
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const c = dataColors()
  const toggleLayer = (key: Layer) =>
    onLayers(layers.includes(key) ? layers.filter((x) => x !== key) : [...layers, key])

  useEffect(() => {
    if (closeSignal > 0) setOpen(false)
  }, [closeSignal])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={boxRef} className={`trends-legend-box routes-legend-box ${open ? 'is-open' : ''}`}>
      <div className="trends-legend-collapse" aria-hidden={!open}>
        <div className="trends-legend-track">
          <div className="routes-legend-panel" aria-label="لایه‌ها و راهنمای نقشه">
            <div className="routes-legend-group" role="group" aria-label="لایه‌ها">
              <span className="trends-legend__title">لایه‌ها</span>
              <span className="routes-legend-sep" aria-hidden="true" />
              <div className="routes-legend-checks">
                {LAYERS.map((l) => {
                  const checked = layers.includes(l.key)
                  return (
                    <label key={l.key} className="rcheck">
                      <input
                        type="checkbox"
                        className="rcheck__input"
                        checked={checked}
                        onChange={(e) => onLayers(e.target.checked ? [...layers, l.key] : layers.filter((x) => x !== l.key))}
                      />
                      <span className="rcheck__box" aria-hidden="true">
                        {checked && <Check size={10} strokeWidth={3} />}
                      </span>
                      <span className="rcheck__lbl">{l.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            <span className="routes-legend-sep" aria-hidden="true" />

            <div className="routes-legend-group" role="group" aria-label="راهنما و فیلتر سریع">
              <span className="trends-legend__title">راهنما</span>
              {(Object.keys(MODE_LABEL) as Mode[]).map((m) => {
                const isOn = activeModes.includes(m)
                return (
                  <button
                    key={m}
                    type="button"
                    className={`rkey rkey--btn ${isOn ? 'is-active' : ''}`}
                    aria-pressed={isOn}
                    title={`فیلتر روش حمل: ${MODE_LABEL[m]}`}
                    onClick={() => onToggleMode?.(m)}
                  >
                    <span className="rkey__line" style={{ background: c.mode[m] }} aria-hidden="true" />
                    {MODE_LABEL[m]}
                  </button>
                )
              })}
              <button
                type="button"
                className={`rkey rkey--btn ${layers.includes('alt') ? 'is-active' : ''}`}
                aria-pressed={layers.includes('alt')}
                title="نمایش یا پنهان‌کردن مسیرهای جایگزین"
                onClick={() => toggleLayer('alt')}
              >
                <span className="rkey__line rkey__line--dash" style={{ color: c.alternative }} aria-hidden="true" />
                جایگزین
              </button>
              <button
                type="button"
                className={`rkey rkey--btn ${layers.includes('zones') ? 'is-active' : ''}`}
                aria-pressed={layers.includes('zones')}
                title="نمایش یا پنهان‌کردن محدودهٔ گلوگاه‌ها"
                onClick={() => toggleLayer('zones')}
              >
                <span className="rkey__dots" aria-hidden="true">
                  <span style={{ borderColor: c.level.high }} />
                  <span style={{ borderColor: c.level.medium }} />
                  <span style={{ borderColor: c.level.low }} />
                </span>
                گلوگاه
              </button>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="trends-legend-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <ChevronsRight size={14} className="trends-legend-toggle__arrows" aria-hidden="true" />
        <span>لایه‌ها و راهنما</span>
      </button>
    </div>
  )
}
