import { create } from 'zustand'

export type Locale = 'id' | 'en'
const key = 'pool-physics-lab:language'

function savedLanguage(): Locale {
  try {
    return localStorage.getItem(key) === 'en' ? 'en' : 'id'
  } catch {
    return 'id'
  }
}

// Independent of the shot store so a language change never starts a new round.
export const useLocale = create<Locale>(() => savedLanguage())
export function setLocale(locale: Locale) {
  useLocale.setState(locale, true)
  try {
    localStorage.setItem(key, locale)
  } catch {
    // The selection still applies to this session.
  }
}
