import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatNumber } from '../../lib/format'
import './TablePager.css'

export const PAGE_SIZES = [10, 20, 50] as const
export type PageSize = (typeof PAGE_SIZES)[number]

/** Page numbers with «…» gaps */
export function pageItems(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  if (page <= 3) return [1, 2, 3, 4, '…', pages]
  if (page >= pages - 2) return [1, '…', pages - 3, pages - 2, pages - 1, pages]
  return [1, '…', page - 1, page, page + 1, '…', pages]
}

/** Shared design-system table footer: «صفحه x از y», rows per page, and numbered page buttons */
export function TablePager<S extends number = PageSize>({
  page,
  pages,
  size,
  sizes,
  unitLabel,
  totalLabel,
  hideSizeSelect = false,
  disabled,
  onPage,
  onSize,
}: {
  page: number
  pages: number
  size: S
  sizes?: readonly S[]
  unitLabel?: string
  totalLabel?: ReactNode
  hideSizeSelect?: boolean
  disabled: boolean
  onPage: (p: number) => void
  onSize: (s: S) => void
}) {
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const sizeBtn = useRef<HTMLButtonElement>(null)
  const options = (sizes ?? PAGE_SIZES) as readonly S[]
  const sizeText = (s: S) => (unitLabel ? `${formatNumber(s)} ${unitLabel}` : `${formatNumber(s)} / صفحه`)

  useEffect(() => {
    if (!menu) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenu(false)
      sizeBtn.current?.focus()
    }
    const down = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false)
    }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', down)
    return () => {
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', down)
    }
  }, [menu])

  return (
    <div className="ind-pg">
      <div className="ind-pg__side">
        <span>
          صفحه <b className="n">{formatNumber(page)}</b> از <b className="n">{formatNumber(pages)}</b>
        </span>
        {totalLabel != null && (
          <>
            <span className="ind-pg__sep" aria-hidden="true">·</span>
            <span className="ind-pg__total">{totalLabel}</span>
          </>
        )}
        {!hideSizeSelect && (
          <div ref={menuRef} className="ind-pos">
            <button
              ref={sizeBtn}
              type="button"
              className="ind-btn ind-btn--sm ind-size"
              aria-haspopup="listbox"
              aria-expanded={menu}
              disabled={disabled}
              onClick={() => setMenu(!menu)}
            >
              {sizeText(size)}
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            {menu && (
              <ul className="ind-menu ind-menu--up" role="listbox" aria-label="تعداد در صفحه">
                {options.map((s) => (
                  <li key={s} role="option" aria-selected={s === size}>
                    <button
                      type="button"
                      className={s === size ? 'is-on' : ''}
                      onClick={() => {
                        onSize(s)
                        setMenu(false)
                        sizeBtn.current?.focus()
                      }}
                    >
                      {sizeText(s)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <div className="ind-pg__nums">
        <button
          type="button"
          className="ind-pg__btn"
          aria-label="صفحه قبل"
          disabled={page <= 1 || disabled}
          onClick={() => onPage(page - 1)}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        {pageItems(page, pages).map((x, i) =>
          x === '…' ? (
            <span key={`gap-${i}`} className="ind-pg__gap">
              …
            </span>
          ) : (
            <button
              key={x}
              type="button"
              className={`ind-pg__btn ${x === page ? 'is-on' : ''}`}
              aria-current={x === page ? 'page' : undefined}
              disabled={disabled}
              onClick={() => onPage(x)}
            >
              <span className="n">{formatNumber(x)}</span>
            </button>
          ),
        )}
        <button
          type="button"
          className="ind-pg__btn"
          aria-label="صفحه بعد"
          disabled={page >= pages || disabled}
          onClick={() => onPage(page + 1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
