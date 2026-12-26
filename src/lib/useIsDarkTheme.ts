import { useEffect, useState } from 'react'

function readIsDark(): boolean {
  if (typeof document === 'undefined') return false
  const explicit = document.documentElement.getAttribute('data-theme')
  if (explicit === 'dark') return true
  if (explicit === 'light') return false
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  }
  return false
}

/**
 * Reactive hook tracking whether the active UI theme is dark
 * (respecting explicit `<html data-theme>` overrides and OS preference).
 */
export function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = useState<boolean>(readIsDark)

  useEffect(() => {
    if (typeof document === 'undefined') return
    const sync = () => setIsDark(readIsDark())
    sync()

    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null
    mq?.addEventListener('change', sync)

    return () => {
      observer.disconnect()
      mq?.removeEventListener('change', sync)
    }
  }, [])

  return isDark
}
