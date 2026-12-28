import type { Rail } from '@/physics/model'
import { i18n, type Locale } from './i18n'

export function railName(rail: Rail, locale: Locale) {
  return i18n.t(`common:rails.${rail}`, { lng: locale })
}

export function spinName(side: 'left' | 'right', locale: Locale) {
  return i18n.t(`common:spin.${side}`, { lng: locale })
}

export const flip = (side: 'left' | 'right'): 'left' | 'right' =>
  side === 'right' ? 'left' : 'right'

const numbers = new Map<string, Intl.NumberFormat>()
export function format(value: number, digits = 1, locale: Locale = 'id') {
  const key = locale + digits
  let formatter = numbers.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
    numbers.set(key, formatter)
  }
  return formatter.format(Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value)
}

export const signed = (value: number, digits = 2, locale: Locale = 'id') =>
  (value >= 0.5 * 10 ** -digits ? '+' : '') + format(value, digits, locale)

export function diamondUnit(value: number, locale: Locale) {
  return i18n.t('common:diamond', { count: Math.abs(value), lng: locale })
}

const dates = new Map<Locale, Intl.DateTimeFormat>()
export function formatDate(ms: number, locale: Locale) {
  let formatter = dates.get(locale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    dates.set(locale, formatter)
  }
  return formatter.format(ms)
}
