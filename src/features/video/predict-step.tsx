import { useTranslation } from 'react-i18next'
import { ArrowRight, Undo2 } from 'lucide-react'
import type { VideoWorkspaceModel } from './use-video-workspace'

export function PredictStep({ ws }: { ws: VideoWorkspaceModel }) {
  const { t } = useTranslation('video')
  const { state, drawing, editPath, changePhase } = ws
  const { prediction } = state
  return (
    <>
      <h3>
        {t('predict')} · {prediction.length} {t('points')}
      </h3>
      <p>{t('drawHint')}</p>
      <div className="clip-row">
        <button
          type="button"
          disabled={!prediction.length}
          onClick={() => editPath(prediction.slice(0, -1))}
        >
          <Undo2 aria-hidden="true" />
          {t('undo')}
        </button>
        <button type="button" disabled={!prediction.length} onClick={() => editPath([])}>
          {t('clear')}
        </button>
      </div>
      {prediction.length === 1 && <p>{t('needLine')}</p>}
      <button
        type="button"
        className="primary"
        disabled={!drawing}
        onClick={() => changePhase('track')}
      >
        {t('begin')}
        <ArrowRight aria-hidden="true" />
      </button>
      {!prediction.length && (
        <button type="button" className="clip-alt" onClick={() => changePhase('track')}>
          {t('skip')}
        </button>
      )}
      <button
        type="button"
        className="clip-alt"
        onClick={() => {
          editPath([])
          changePhase('calibrate')
        }}
      >
        {t('back')}
      </button>
    </>
  )
}
