import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { useLab } from '@/state/lab-store'

export function Legend() {
  const { t } = useTranslation('app')
  const { hasBaseline, phase, hasDrill, hasSetup } = useLab(
    useShallow((s) => ({
      hasBaseline: !!s.baseline,
      phase: s.phase,
      hasDrill: !!s.drill,
      hasSetup: !!s.setup,
    })),
  )
  return (
    <div className="legend">
      <span className="legend-cue">
        <i aria-hidden="true" />
        {phase === 'ready' ? t('path') : t('cue')}
      </span>
      <span className="legend-object">
        <i aria-hidden="true" />
        {t('object')}
      </span>
      {!hasDrill && (
        <span className="legend-guess">
          <i aria-hidden="true" />
          {t('guess')}
        </span>
      )}
      {hasBaseline && (
        <span className="legend-base-cue">
          <i aria-hidden="true" />
          {hasSetup ? t('baseCue') : t('previous')}
        </span>
      )}
      {hasBaseline && hasSetup && (
        <span className="legend-base-object">
          <i aria-hidden="true" />
          {t('baseObject')}
        </span>
      )}
    </div>
  )
}
