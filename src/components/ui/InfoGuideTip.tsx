import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { AnchoredPopoverPortal } from './FloatingPortal'

/**
 * Shared accessible guide icon whose tooltip portals into document.body at fixed z-index 9999
 * so it is never clipped by card scroll containers or overlapped by sticky headers / panels.
 */
export function InfoGuideTip({
  text,
  iconSize = 15,
  prefer = 'bottom',
  align = 'start',
  portalClassName = '',
}: {
  text: ReactNode
  iconSize?: number
  prefer?: 'bottom' | 'top'
  align?: 'start' | 'end' | 'center'
  portalClassName?: string
}) {
  const id = useId()
  const triggerRef = useRef<HTMLSpanElement>(null)
  const closeTimerRef = useRef<number | null>(null)
  const [open, setOpen] = useState(false)

  const clearTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  const show = () => {
    clearTimer()
    setOpen(true)
  }

  const scheduleHide = () => {
    clearTimer()
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 80)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => () => clearTimer(), [])

  return (
    <span
      ref={triggerRef}
      className={`ov-guide ${open ? 'is-open' : ''}`}
      tabIndex={0}
      aria-label="راهنما"
      aria-describedby={open ? id : undefined}
      onMouseEnter={show}
      onMouseLeave={scheduleHide}
      onFocus={show}
      onBlur={scheduleHide}
      onClick={(e) => {
        e.stopPropagation()
        setOpen((v) => !v)
      }}
    >
      <Info size={iconSize} aria-hidden="true" />
      <AnchoredPopoverPortal
        anchorEl={triggerRef.current}
        open={open}
        prefer={prefer}
        align={align}
        offset={8}
        className={portalClassName}
        interactive
        onMouseEnter={show}
        onMouseLeave={scheduleHide}
      >
        <span id={id} role="tooltip" className="ov-guide__pop">
          {text}
        </span>
      </AnchoredPopoverPortal>
    </span>
  )
}
