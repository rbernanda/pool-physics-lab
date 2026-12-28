import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, Undo2 } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import { legal } from '@/domain/practice'
import { norm, sub } from '@/physics/model'
import { exampleCorners } from './frames'
import { SetupPanel } from './setup-panel'
import { FrameRate } from './transport'
import { readyToMeasure } from './trial'
import { TrialPlan } from './trial-plan'
import type { VideoWorkspaceModel } from './use-video-workspace'

export function CalibrateStep({
  ws,
  file,
  railExample,
}: {
  ws: VideoWorkspaceModel
  file: File | null
  railExample: boolean
}) {
  const { t } = useTranslation('video')
  const locale = useLocale()
  const cornerLabels = t('corners', { returnObjects: true })
  const { player: p, state, dispatch, projection, clip, paused, changePhase } = ws
  const { corners, tool, check, setup, plan } = state

  return (
    <>
      {!file && corners === exampleCorners && (
        <p>{railExample ? t('railNote') : t('exampleNote')}</p>
      )}
      <h3>
        {projection ? (
          <>
            <Check aria-hidden="true" />
            {t('calibrated')}
          </>
        ) : (
          t('calibrate') + ' · ' + corners.length + ' / 4'
        )}
      </h3>
      {!projection && (
        <>
          <p>{t('cornerHelp')}</p>
          <div className="clip-corners">
            {cornerLabels.map((label, i) => (
              <span key={label} aria-current={corners.length === i}>
                {i + 1} · {label}
              </span>
            ))}
          </div>
          {corners.length === 4 && <p role="alert">{t('invalid')}</p>}
        </>
      )}
      {p.playing && <p>{t('pauseFirst')}</p>}
      <div className="clip-row">
        {projection ? (
          <button
            type="button"
            aria-pressed={tool === 'check'}
            onClick={() =>
              dispatch({ type: 'chooseTool', tool: tool === 'check' ? undefined : 'check' })
            }
          >
            {tool === 'check' ? t('checkEnd') : t('check')}
          </button>
        ) : (
          <button
            type="button"
            disabled={!corners.length}
            onClick={() => dispatch({ type: 'setCorners', corners: corners.slice(0, -1) })}
          >
            <Undo2 aria-hidden="true" />
            {t('undo')}
          </button>
        )}
        <button
          type="button"
          disabled={!corners.length}
          onClick={() => dispatch({ type: 'resetCorners' })}
        >
          {t('reset')}
        </button>
      </div>
      {tool === 'check' && (
        <>
          <p>{t('checkHint')}</p>
          {check.length === 2 && (
            <div className="clip-row">
              <output>{format(100 * norm(sub(check[0], check[1])), 2, locale)} cm</output>
              <button type="button" onClick={() => dispatch({ type: 'setCheck', check: [] })}>
                {t('checkAgain')}
              </button>
            </div>
          )}
        </>
      )}
      {file ? <FrameRate player={p} /> : <b>{t('fps')} · 30</b>}
      {projection && (
        <SetupPanel
          setup={setup}
          change={(next) => dispatch({ type: 'setSetup', setup: next })}
          tool={tool}
          choose={(next) => dispatch({ type: 'chooseTool', tool: next })}
        />
      )}
      {file && (
        <TrialPlan
          plan={plan}
          check={clip}
          change={(next) => dispatch({ type: 'setPlan', plan: next })}
        />
      )}
      <p>{t('ready')}</p>
      <button
        type="button"
        className="primary"
        disabled={
          !paused ||
          !projection ||
          !legal(setup) ||
          p.frame >= p.last ||
          !readyToMeasure(plan, clip.id)
        }
        onClick={() => changePhase('predict', p.frame)}
      >
        {t('start')}
        <ArrowRight aria-hidden="true" />
      </button>
    </>
  )
}
