/**
 * useTheme — dark / light / system theme management.
 *
 * - Reads/writes `localStorage` key `mcvbus_theme`.
 * - Applies `.dark` class on `<html>` immediately on change.
 * - Listens to OS `prefers-color-scheme` changes so "system" stays in sync.
 * - `resolvedTheme` is always 'light' | 'dark' (never 'system').
 */
import { useEffect, useState, useCallback } from 'react'

export type Theme = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'mcvbus_theme'

function getSystemTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function resolve(theme: Theme): 'light' | 'dark' {
  return theme === 'system' ? getSystemTheme() : theme
}

function applyToDOM(theme: Theme) {
  document.documentElement.classList.toggle('dark', resolve(theme) === 'dark')
}

function readStorage(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  } catch {
    // localStorage blocked (private browsing, etc.)
  }
  return 'system'
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(readStorage)
  const resolvedTheme = resolve(theme)

  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignore
    }
    applyToDOM(next)
    setThemeState(next)
  }, [])

  // Keep "system" in sync when OS preference changes
  useEffect(() => {
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => applyToDOM('system')
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [theme])

  // Ensure DOM is correct on first mount (in case init script ran before
  // React hydrated and the stored value differs from the class on <html>)
  useEffect(() => {
    applyToDOM(theme)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return { theme, setTheme, resolvedTheme }
}
