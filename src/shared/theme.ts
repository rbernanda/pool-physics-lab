import { useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light'

const storageKey = 'pool-physics-lab:theme'
const themeColors: Record<Theme, string> = {
  dark: '#101311',
  light: '#f4f1e8',
}

function savedTheme(): Theme {
  try {
    return localStorage.getItem(storageKey) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

let current: Theme = savedTheme()
const listeners = new Set<(theme: Theme) => void>()

export function applyTheme(theme: Theme) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = themeColors[theme]
}

export function getTheme(): Theme {
  return current
}

export function setTheme(theme: Theme) {
  if (current === theme) {
    applyTheme(theme)
    return
  }
  current = theme
  applyTheme(theme)
  try {
    localStorage.setItem(storageKey, theme)
  } catch {
    // Keep the selection in memory if storage is unavailable.
  }
  for (const listener of listeners) listener(theme)
}

export function toggleTheme() {
  setTheme(current === 'dark' ? 'light' : 'dark')
}

export function subscribeTheme(listener: (theme: Theme) => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, getTheme, getTheme)
}
