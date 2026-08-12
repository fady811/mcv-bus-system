/**
 * useTheme — dark / light theme management.
 *
 * - Reads/writes `localStorage` key `mcvbus_theme`.
 * - Applies `.dark` class on `<html>` immediately on change.
 * - Defaults to 'dark' when no stored value exists.
 */
import { useEffect, useState, useCallback } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'mcvbus_theme'

function applyToDOM(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

function readStorage(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // localStorage blocked (private browsing, etc.)
  }
  return 'dark'
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(readStorage)

  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignore
    }
    applyToDOM(next)
    setThemeState(next)
  }, [])

  // Ensure DOM is correct on first mount
  useEffect(() => {
    applyToDOM(theme)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return { theme, setTheme, resolvedTheme: theme }
}
