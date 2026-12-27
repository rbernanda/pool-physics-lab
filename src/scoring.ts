import { L, W, type Rail, type Result } from './physics/model'
import { railEffect } from './physics/forces'
import {
  contacts,
  validate,
  targetSide,
  type Layout,
  type Side,
  type ValidationError,
} from './scenarios'
import type { Locale } from './i18n'

const rails: Record<Locale, Record<Rail, string>> = {
  id: { left: 'Rail kiri', right: 'Rail kanan', far: 'Rail depan', near: 'Rail belakang' },
  en: { left: 'Left rail', right: 'Right rail', far: 'Far rail', near: 'Near rail' },
}
const errors: Record<Locale, Record<ValidationError, string>> = {
  id: {
    unfinished: 'Simulasi belum tuntas.',
    miss: 'Bola putih tidak mengenai bola sasaran.',
    scratch: 'Scratch — bola putih masuk lubang.',
    wrongPocket: 'Bola sasaran tidak masuk lubang tujuan.',
    shortOfThird: 'Bola berhenti sebelum rail ketiga.',
    stopped: 'Bola berhenti sebelum rail kedua.',
    wrongRails: 'Urutan rail berbeda dari rencana.',
  },
  en: {
    unfinished: 'The simulation did not finish.',
    miss: 'The cue ball missed the object ball.',
    scratch: 'Scratch — the cue ball went in.',
    wrongPocket: 'The object ball missed the target pocket.',
    shortOfThird: 'The cue ball stopped before the third rail.',
    stopped: 'The cue ball stopped before the second rail.',
    wrongRails: 'The cue ball hit the rails in a different order.',
  },
}
export function validationMessage(error: ValidationError, locale: Locale) {
  return errors[locale][error]
}
export function railName(rail: Rail, locale: Locale) {
  return rails[locale][rail]
}
export function spinName(side: Side, locale: Locale) {
  return locale === 'en'
    ? side === 'left'
      ? 'Left spin'
      : 'Right spin'
    : side === 'left'
      ? 'Spin kiri'
      : 'Spin kanan'
}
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
export const flip = (side: Side) => (side === 'right' ? 'left' : 'right')
export function question(layout: Layout, locale: Locale = 'id') {
  const rail = railName(layout.mirror ? 'left' : 'right', locale).toLowerCase()
  if (layout.railCount === 3) {
    const target = railName(targetSide(layout), locale).toLowerCase()
    return locale === 'en'
      ? `After the ${rail} and the far rail, which diamond will the cue ball reach on the ${target}?`
      : `Setelah kena ${rail} dan rail depan, bola putih tiba di diamond berapa pada ${target}?`
  }
  return locale === 'en'
    ? `After hitting the ${rail}, which diamond will the cue ball reach on the far rail?`
    : `Setelah kena ${rail}, bola putih menyentuh rail depan di diamond berapa?`
}
export function grade(r: Result, l: Layout, guess: number, locale: Locale = 'id') {
  const error = validate(r, l)
  if (error) return { error: validationMessage(error, locale) } as const
  if (l.index === 5)
    return { error: locale === 'en' ? 'Unscored practice.' : 'Latihan tanpa skor.' } as const
  const [first, second, third] = contacts(r)
  if (l.railCount === 3) {
    // Both long rails count from the far end toward the shooter.
    const result = (8 * (L - third.before.cue.p.y)) / L
    const delta = result - guess
    const effect = railEffect(second.before.cue, second.normal)
    const angle = format(
      (Math.atan2(Math.abs(second.after.cue.v.x), Math.abs(second.after.cue.v.y)) * 180) / Math.PI,
      1,
      locale,
    )
    const direction = delta > 0
    const distance = format(Math.abs(delta), 2, locale)
    const arrival = format(result, 2, locale)
    const exact = Math.abs(delta) < 0.005
    if (locale === 'en') {
      const label = effect === 'netral' ? 'neutral' : effect
      const feedback =
        `The cue ball reached ${arrival}, ` +
        (exact
          ? 'right on your mark.'
          : `${distance} ${distance === '1.00' ? 'diamond' : 'diamonds'} ${direction ? 'closer to you' : 'farther from you'} than your guess.`)
      return {
        result,
        delta,
        feedback,
        reason: `At the far rail, the spin was ${label}. The cue ball rebounded at ${angle}° from the rail normal.`,
      } as const
    }
    const feedback =
      `Bola tiba di ${arrival}, ` +
      (exact
        ? 'tepat di tebakanmu.'
        : `${distance} diamond ${direction ? 'lebih dekat ke' : 'lebih jauh dari'} posisimu dibanding tebakanmu.`)
    return {
      result,
      delta,
      feedback,
      reason: `Di rail depan, spin bersifat ${effect}. Sudut pantulan bola putih ${angle}° dari garis normal rail.`,
    } as const
  }
  const result = (4 * second.before.cue.p.x) / W
  const delta = result - guess
  const effect = railEffect(first.before.cue, first.normal)
  const spin = spinName(first.before.cue.w.z > 0 ? 'right' : 'left', locale)
  const rail = railName(first.rail!, locale).toLowerCase()
  const arrival = format(result, 2, locale)
  const distance = format(Math.abs(delta), 2, locale)
  const exact = Math.abs(delta) < 0.005
  if (locale === 'en') {
    const reason =
      effect === 'netral'
        ? 'Sidespin had little effect at the first rail.'
        : `${spin} ${effect === 'running' ? 'widened the rebound toward the far end' : 'slowed the cue ball’s forward motion'} at the ${rail} (${effect}).`
    const feedback =
      `The cue ball reached ${arrival}, ` +
      (exact
        ? 'right on your mark.'
        : `${distance} ${distance === '1.00' ? 'diamond' : 'diamonds'} to the ${delta > 0 ? 'right' : 'left'} of your guess.`)
    return { result, delta, feedback, reason } as const
  }
  const reason =
    effect === 'netral'
      ? 'Efek sidespin di rail pertama kecil.'
      : `${spin} ${effect === 'running' ? 'memperlebar pantulan ke depan' : 'menahan gerak bola ke depan'} saat kena ${rail} (${effect}).`
  const feedback =
    `Bola tiba di ${arrival}, ` +
    (exact
      ? 'tepat di tebakanmu.'
      : `${distance} diamond di ${delta > 0 ? 'kanan' : 'kiri'} tebakanmu.`)
  return { result, delta, feedback, reason } as const
}
