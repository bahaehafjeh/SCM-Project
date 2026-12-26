import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Moon, Settings, UserRound } from '../ui/icons'
import { currentUser, initialsOf } from '../../config/user'
import { signOut } from '../../lib/session'
import { applyTheme, readTheme } from '../../lib/theme'
import type { Theme } from '../../lib/theme'

/**
 * Profile pill with its menu: account, dark-mode switch, and sign-out set apart below a divider.
 * Sign-out opens a confirmation modal; Escape or a click outside closes menus/modals and restores focus.
 */
export function UserMenu() {
  const [open, setOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [theme, setTheme] = useState<Theme>(readTheme)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const cancelBtnRef = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()
  const id = useId()
  const modalTitleId = useId()
  const modalDescId = useId()

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])')?.focus()
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!confirmOpen) return
    cancelBtnRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [confirmOpen])

  // ↑/↓ move between the enabled items
  const onMenuKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])') ?? [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setTheme(next)
  }

  const closeConfirm = () => {
    setConfirmOpen(false)
    buttonRef.current?.focus()
  }

  const handleConfirmSignOut = () => {
    setConfirmOpen(false)
    signOut()
    navigate('/login')
  }

  return (
    <div className="tb-user-wrap" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="tb-user"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="tb-user__avatar" aria-hidden="true">
          {initialsOf(currentUser.name)}
        </span>
        <span className="tb-user__text">
          <span className="tb-user__name">{currentUser.name}</span>
          <span className="tb-user__title">{currentUser.title}</span>
        </span>
        <ChevronDown size={16} aria-hidden="true" className="tb-user__chevron" />
      </button>

      {open && (
        <div id={id} ref={menuRef} role="menu" aria-label="منوی کاربر" className="tb-menu" onKeyDown={onMenuKey}>
          <button type="button" role="menuitem" className="tb-menu__item" aria-disabled="true" tabIndex={-1}>
            <UserRound size={17} aria-hidden="true" />
            <span className="tb-menu__label">حساب کاربری</span>
            <span className="tb-menu__soon">به‌زودی</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="tb-menu__item"
            onClick={() => {
              setOpen(false)
              navigate('/settings')
            }}
          >
            <Settings size={17} aria-hidden="true" />
            <span className="tb-menu__label">تنظیمات</span>
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={theme === 'dark'}
            className="tb-menu__item"
            onClick={toggleTheme}
          >
            <Moon size={17} aria-hidden="true" />
            <span className="tb-menu__label">حالت تیره</span>
            <span className="tb-switch" aria-hidden="true">
              <span className="tb-switch__thumb" />
            </span>
          </button>
          <div className="tb-menu__sep" role="separator" />
          <button
            type="button"
            role="menuitem"
            className="tb-menu__item tb-menu__item--danger"
            onClick={() => {
              setOpen(false)
              setConfirmOpen(true)
            }}
          >
            <LogOut size={17} aria-hidden="true" />
            <span className="tb-menu__label">خروج از حساب</span>
          </button>
        </div>
      )}

      {confirmOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="tb-logout-backdrop"
            dir="rtl"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeConfirm()
            }}
          >
            <div
              className="tb-logout-modal"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={modalTitleId}
              aria-describedby={modalDescId}
            >
              <div className="tb-logout-modal__icon" aria-hidden="true">
                <LogOut size={20} />
              </div>
              <div className="tb-logout-modal__body">
                <h2 id={modalTitleId} className="tb-logout-modal__title">
                  خروج از حساب کاربری
                </h2>
                <p id={modalDescId} className="tb-logout-modal__desc">
                  آیا مطمئن هستید که می‌خواهید از حساب کاربری خود خارج شوید؟
                </p>
              </div>
              <div className="tb-logout-modal__actions">
                <button
                  ref={cancelBtnRef}
                  type="button"
                  className="tb-logout-btn tb-logout-btn--cancel"
                  onClick={closeConfirm}
                >
                  انصراف
                </button>
                <button
                  type="button"
                  className="tb-logout-btn tb-logout-btn--danger"
                  onClick={handleConfirmSignOut}
                >
                  خروج از حساب
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
