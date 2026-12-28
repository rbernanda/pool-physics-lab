import { useTranslation } from 'react-i18next'

export function HelpDialog() {
  const { t } = useTranslation('app')
  return (
    <>
      <h2>{t('help')}</h2>
      <p>{t('goal')}</p>
      <p>{t('multiHelp')}</p>
      <p>{t('steps')}</p>
      <h3>{t('contact')}</h3>
      <p>{t('stun')}</p>
      <p>{t('spinHelp')}</p>
      <p>{t('limits')}</p>
      <h3>Ghost Ball</h3>
      <p>{t('ghostHelp')}</p>
      <p>{t('shareHelp')}</p>
      <h3>{t('debug')}</h3>
      <p>{t('debugHelp')}</p>
    </>
  )
}
