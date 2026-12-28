import { useTranslation } from 'react-i18next'
import { setLocale, useLocale } from '@/shared/i18n'

export function LocaleButton() {
  const { t } = useTranslation('common')
  const locale = useLocale()
  const next = locale === 'id' ? 'en' : 'id'
  const label = next === 'en' ? 'English' : 'Bahasa Indonesia'
  return (
    <button
      type="button"
      title={t('switchLanguage', { lang: label })}
      onClick={() => setLocale(next)}
    >
      {next.toUpperCase()}
    </button>
  )
}
