import { L, W, type Result } from '@/physics/model'
import { railEffect } from '@/physics/forces'
import { contacts, validate, targetSide, type Layout, type ValidationError } from '@/domain/scenarios'
import { i18n, type Locale } from '@/shared/i18n'
import { diamondUnit, format, railName, spinName } from '@/shared/format'

export function validationMessage(error: ValidationError, locale: Locale) {
  return i18n.t(`prediction:errors.${error}`, { lng: locale })
}

export function question(layout: Layout, locale: Locale = 'id') {
  const rail = railName(layout.mirror ? 'left' : 'right', locale).toLowerCase()
  if (layout.railCount === 3) {
    const target = railName(targetSide(layout), locale).toLowerCase()
    return i18n.t('prediction:question3', { lng: locale, rail, target })
  }
  return i18n.t('prediction:question2', { lng: locale, rail })
}

export function grade(r: Result, l: Layout, guess: number, locale: Locale = 'id') {
  const error = validate(r, l)
  if (error) return { error: validationMessage(error, locale) } as const
  if (l.index === 5) return { error: i18n.t('prediction:unscored', { lng: locale }) } as const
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
    const distance = format(Math.abs(delta), 2, locale)
    const arrival = format(result, 2, locale)
    const exact = Math.abs(delta) < 0.005
    const feedback = exact
      ? i18n.t('prediction:feedbackExact', { lng: locale, arrival })
      : i18n.t('prediction:feedback3Offset', {
          lng: locale,
          arrival,
          distance,
          unit: diamondUnit(Number(Math.abs(delta).toFixed(2)), locale),
          direction: i18n.t(delta > 0 ? 'prediction:closer' : 'prediction:farther', {
            lng: locale,
          }),
        })
    return {
      result,
      delta,
      feedback,
      reason: i18n.t('prediction:reason3', {
        lng: locale,
        effect: i18n.t(`prediction:effects.${effect}`, { lng: locale }),
        angle,
      }),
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
  const reason =
    effect === 'netral'
      ? i18n.t('prediction:reason2Neutral', { lng: locale })
      : i18n.t(effect === 'running' ? 'prediction:reason2Running' : 'prediction:reason2Reverse', {
          lng: locale,
          spin,
          rail,
        })
  const feedback = exact
    ? i18n.t('prediction:feedbackExact', { lng: locale, arrival })
    : i18n.t('prediction:feedback2Offset', {
        lng: locale,
        arrival,
        distance,
        unit: diamondUnit(Number(Math.abs(delta).toFixed(2)), locale),
        direction: i18n.t(delta > 0 ? 'prediction:right' : 'prediction:left', { lng: locale }),
      })
  return { result, delta, feedback, reason } as const
}
