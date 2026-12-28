import { useTranslation } from 'react-i18next'
import { Download } from 'lucide-react'
import { downloadCsv } from '@/shared/download'
import { modelVersion } from '@/physics/model'
import { RailReport } from '@/features/validation/rail-report'
import { videoCsv } from './csv'
import { Summary } from './report'
import { SpeedInfo } from './speed-panel'
import { TrialReceipt } from './trial-review'
import type { VideoWorkspaceModel } from './use-video-workspace'

export function ResultsStep({
  ws,
  file,
  dirty,
}: {
  ws: VideoWorkspaceModel
  file: File | null
  dirty: (value: boolean) => void
}) {
  const { t } = useTranslation('video')
  const {
    player: p,
    state,
    dispatch,
    effective,
    start,
    shot,
    railComparison,
    result,
    changePhase,
  } = ws
  if (!result || !shot) return null
  const { receipt, applied, rail, origin, radius, corners, prediction, saved } = state

  function exportData() {
    downloadCsv(
      videoCsv({
        source: file ? 'user_clip' : 'synthetic_sample',
        setup: effective,
        speed: applied?.evidence,
        rail,
        railComparison,
        fps: p.fps,
        start,
        corners,
        uncertaintyCm: radius,
        prediction,
        solverStatus: shot!.status,
        rows: result!.rows,
      }),
      'pool-video-' + modelVersion + '.csv',
    )
    dispatch({ type: 'markSaved' })
    dirty(false)
  }

  return (
    <>
      {shot.status !== 'rest' && <p role="status">{t('incomplete')}</p>}
      {receipt && (
        <TrialReceipt
          data={receipt}
          shot={shot}
          player={p}
          onRemoved={() => {
            dispatch({ type: 'receiptRemoved' })
            dirty(!saved)
          }}
        />
      )}
      {applied && <SpeedInfo {...applied} origin={origin} />}
      {rail && <RailReport reading={rail} comparison={railComparison} />}
      <Summary result={result} radius={radius} />
      <div className="clip-row">
        {!receipt && (
          <button
            type="button"
            onClick={() => {
              if (p.playing) p.toggle()
              changePhase('track')
            }}
          >
            {t('edit')}
          </button>
        )}
        <button type="button" className="primary" onClick={exportData}>
          <Download aria-hidden="true" />
          {t('download')}
        </button>
      </div>
      {saved && <p role="status">{t('saved')}</p>}
    </>
  )
}
