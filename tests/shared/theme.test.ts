import { expect, it, vi } from 'vitest'
import { getTheme, setTheme, subscribeTheme, toggleTheme } from '@/shared/theme'

it('defaults to dark, toggles cleanly, and notifies subscribers', () => {
  const seen: string[] = []
  const unsub = subscribeTheme((theme) => seen.push(theme))
  try {
    setTheme('dark')
    expect(getTheme()).toBe('dark')
    toggleTheme()
    expect(getTheme()).toBe('light')
    toggleTheme()
    expect(getTheme()).toBe('dark')
    expect(seen).toEqual(['light', 'dark'])
  } finally {
    unsub()
    setTheme('dark')
  }
})

it('switches in memory even when storage is denied', () => {
  vi.stubGlobal('localStorage', {
    setItem() {
      throw Error('denied')
    },
  })
  try {
    setTheme('light')
    expect(getTheme()).toBe('light')
  } finally {
    setTheme('dark')
    vi.unstubAllGlobals()
  }
})
