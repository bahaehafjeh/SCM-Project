import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'

const MARGIN = 12

/**
 * Portals a floating card directly onto document.body at fixed viewport coordinates
 * near a pointer position (x, y in viewport pixels), clamped so it never clips or
 * falls behind any overflow container, sticky bar, card, or map overlay.
 */
export function CursorTooltipPortal({
  x,
  y,
  className = '',
  children,
  interactive = false,
  offsetX = 14,
  offsetY = 12,
  zIndex,
}: {
  x: number
  y: number
  className?: string
  children: ReactNode
  interactive?: boolean
  offsetX?: number
  offsetY?: number
  zIndex?: number
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number }>({
    left: Math.max(MARGIN, x + offsetX),
    top: Math.max(MARGIN, y + offsetY),
  })

  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el || typeof window === 'undefined') return

    const update = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const w = el.offsetWidth || 240
      const h = el.offsetHeight || 120
      const curStyleLeft = parseFloat(el.style.left)
      const fixedOriginX = Number.isFinite(curStyleLeft) ? el.getBoundingClientRect().left - curStyleLeft : 0

      let left = x + offsetX
      if (offsetX >= 0 && left + w > vw - MARGIN) {
        const flipped = x - w - offsetX
        if (flipped >= MARGIN) left = flipped
      }
      left = Math.round(Math.max(MARGIN, Math.min(left, vw - w - MARGIN)) - fixedOriginX)

      let top = y + offsetY
      if (offsetY < 0) {
        if (top < MARGIN) {
          const below = y + 14
          if (below + h <= vh - MARGIN) top = below
        }
      } else if (top + h > vh - MARGIN) {
        const flipped = y - h - offsetY
        if (flipped >= MARGIN) top = flipped
      }
      top = Math.round(Math.max(MARGIN, Math.min(top, vh - h - MARGIN)))

      setPos((prev) => (prev.left === left && prev.top === top ? prev : { left, top }))
    }

    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [x, y, offsetX, offsetY])

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      ref={boxRef}
      className={`floating-portal-wrap ${interactive ? 'is-interactive' : ''} ${className}`.trim()}
      dir="rtl"
      style={{
        left: pos.left,
        top: pos.top,
        ...(zIndex !== undefined ? { zIndex } : {}),
      }}
    >
      {children}
    </div>,
    document.body,
  )
}

/**
 * Portals an anchored popover / dropdown / guide relative to an HTML trigger element.
 * Flips above/below automatically and clamps inside viewport bounds at z-index 9999.
 */
export function AnchoredPopoverPortal({
  anchorEl,
  open,
  align = 'start',
  prefer = 'bottom',
  offset = 6,
  matchWidth = false,
  matchMinWidth = false,
  minWidth,
  className = '',
  interactive = true,
  popRef,
  onMouseEnter,
  onMouseLeave,
  children,
}: {
  anchorEl: HTMLElement | null
  open: boolean
  align?: 'start' | 'end' | 'center'
  prefer?: 'bottom' | 'top'
  offset?: number
  matchWidth?: boolean
  matchMinWidth?: boolean
  minWidth?: number
  className?: string
  interactive?: boolean
  popRef?: RefObject<HTMLDivElement | null>
  onMouseEnter?: () => void
  onMouseLeave?: () => void
  children: ReactNode
}) {
  const internalRef = useRef<HTMLDivElement>(null)
  const boxRef = popRef ?? internalRef
  const [stylePos, setStylePos] = useState<CSSProperties>({
    left: -9999,
    top: -9999,
    visibility: 'hidden',
  })

  useLayoutEffect(() => {
    if (!open || !anchorEl || typeof window === 'undefined') return

    const update = () => {
      const el = boxRef.current
      if (!el || !anchorEl) return
      const rect = anchorEl.getBoundingClientRect()
      const vw = window.innerWidth
      const vh = window.innerHeight
      const exactW = matchWidth ? Math.ceil(rect.width) : undefined
      const desiredMinW = !matchWidth && matchMinWidth ? Math.max(minWidth ?? 0, Math.ceil(rect.width)) : !matchWidth ? minWidth : undefined
      const w = exactW ?? (Math.max(el.offsetWidth || 0, desiredMinW ?? 0) || 220)
      const h = el.offsetHeight || 140
      const curStyleLeft = parseFloat(el.style.left)
      const fixedOriginX = Number.isFinite(curStyleLeft) ? el.getBoundingClientRect().left - curStyleLeft : 0

      let left: number
      if (align === 'end') {
        left = rect.left
      } else if (align === 'center') {
        left = rect.left + rect.width / 2 - w / 2
      } else {
        // RTL inline-start aligns the right edge of the popover with rect.right
        left = rect.right - w
      }
      left = Math.round(Math.max(MARGIN, Math.min(left, vw - w - MARGIN)) - fixedOriginX)

      const fitsBelow = rect.bottom + offset + h <= vh - MARGIN
      const fitsAbove = rect.top - offset - h >= MARGIN
      let top: number
      if (prefer === 'top') {
        top = fitsAbove || !fitsBelow ? rect.top - offset - h : rect.bottom + offset
      } else {
        top = fitsBelow || !fitsAbove ? rect.bottom + offset : rect.top - offset - h
      }
      top = Math.round(Math.max(MARGIN, Math.min(top, vh - h - MARGIN)))
      const widthCss = exactW ? `${exactW}px` : undefined
      const minWidthCss = desiredMinW ? `${desiredMinW}px` : undefined

      setStylePos((prev) =>
        prev.left === left &&
        prev.top === top &&
        prev.width === widthCss &&
        prev.minWidth === minWidthCss &&
        prev.visibility === 'visible'
          ? prev
          : {
              left,
              top,
              width: widthCss,
              minWidth: minWidthCss,
              visibility: 'visible',
            },
      )
    }

    update()
    const el = boxRef.current
    const ro = el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    if (el && ro) ro.observe(el)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, anchorEl, align, prefer, offset, matchWidth, matchMinWidth, minWidth, boxRef])

  if (!open || !anchorEl || typeof document === 'undefined') return null

  return createPortal(
    <div
      ref={boxRef}
      className={`floating-portal-wrap ${interactive ? 'is-interactive' : ''} ${className}`.trim()}
      dir="rtl"
      style={stylePos}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </div>,
    document.body,
  )
}
