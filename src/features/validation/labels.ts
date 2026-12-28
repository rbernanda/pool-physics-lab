import type { Rail } from '@/physics/model'
import { railName } from '@/shared/format'
import { i18n, type Locale } from '@/shared/i18n'
import type { ContactKey } from './types'

export function contactLabel(key: ContactKey, locale: Locale) {
  if (key === 'ball') return i18n.t('validation:ball', { lng: locale })
  const [ball, kind, rail] = key.split(':')
  return [
    i18n.t(ball === 'cue' ? 'validation:cue' : 'validation:object', { lng: locale }),
    kind === 'pocket' ? i18n.t('validation:hole', { lng: locale }) : '',
    railName(rail as Rail, locale),
  ]
    .filter(Boolean)
    .join(' · ')
}
