import { useTranslation } from 'react-i18next'
import { useLab } from '@/state/lab-store'

export function Legend() {
  const { t } = useTranslation('app')
  const { baseline, phase, drill, setup } = useLab()
  return (
    <div className="legend">
      <span>
        <i />
        {phase === 'ready' ? t('path') : t('cue')}
      </span>
      <span>
        <i />
        {t('object')}
      </span>
      {!drill && (
        <span>
          <i />
          {t('guess')}
        </span>
      )}
      {baseline && (
        <span>
          <i />
          {setup ? t('baseCue') : t('previous')}
        </span>
      )}
      {baseline && setup && (
        <span>
          <i />
          {t('baseObject')}
        </span>
      )}
    </div>
  )
}
