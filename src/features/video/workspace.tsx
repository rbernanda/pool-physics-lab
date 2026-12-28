import { useTranslation } from 'react-i18next'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import type { Setup } from '@/domain/practice'
import { CalibrateStep } from './calibrate-step'
import { PredictStep } from './predict-step'
import { RailShortcuts } from './rail-panel'
import { FrameLog } from './report'
import { ResultsStep } from './results-step'
import { Stage, steps } from './stage'
import { TrackStep } from './track-step'
import { Player } from './transport'
import { TrialReview } from './trial-review'
import { useVideoWorkspace } from './use-video-workspace'

type Props = {
  file: File | null
  railExample?: boolean
  initial: Setup
  dirty: (value: boolean) => void
  top: () => void
}

export function Workspace({ file, initial, dirty, top, railExample = false }: Props) {
  const { t } = useTranslation('video')
  const { t: v } = useTranslation('validation')
  const locale = useLocale()
  const ws = useVideoWorkspace(file, initial, railExample, dirty, top)
  const {
    player: p,
    state,
    dispatch,
    clip,
    effective,
    projection,
    start,
    time,
    end,
    rest,
    shot,
    result,
    drawing,
    interactive,
    updateMarks,
    onStagePoint,
  } = ws
  const {
    phase,
    corners,
    check,
    tool,
    setup,
    prediction,
    marks,
    origin,
    radius,
    plan,
    reviewing,
    outside,
    railDraft,
    rail,
    applied,
  } = state

  if (p.error === 'unsupported')
    return (
      <p className="clip-error" role="alert">
        {t('unsupported')}
      </p>
    )

  return (
    <>
      <ol className="clip-steps">
        {steps.map((key, i) => (
          <li key={key} aria-current={phase === key ? 'step' : undefined}>
            <b>{i + 1}</b>
            {t(key)}
          </li>
        ))}
      </ol>
      <div className="clip-layout">
        <section className="clip-view">
          <Stage
            player={p}
            phase={phase}
            projection={projection}
            corners={corners}
            check={check}
            alignment={tool && tool !== 'check' ? setup : undefined}
            prediction={prediction}
            marks={marks}
            start={start}
            shot={shot}
            onPoint={interactive ? onStagePoint : undefined}
          />
          {!p.ready ? (
            <p role="status">{t('loading')}</p>
          ) : (
            <Player
              player={p}
              locked={phase === 'predict'}
              start={phase === 'calibrate' ? undefined : origin}
            />
          )}
          {railExample && phase === 'track' && !reviewing && (
            <RailShortcuts player={p} marks={marks} frame={railDraft.frame} />
          )}
          {phase === 'results' && (
            <div className="clip-legend">
              <span>{t('observed')}</span>
              <span>{t('model')}</span>
              {drawing && <span>{t('drawing')}</span>}
            </div>
          )}
          {outside && <p role="alert">{t('outside')}</p>}
          {interactive && <p className="clip-keyhint">{t('keyHint')}</p>}
        </section>
        <section className="clip-work">
          <div className="clip-id">
            {file ? file.name : railExample ? t('railSample') : t('sample')}
          </div>
          {phase === 'calibrate' && <CalibrateStep ws={ws} file={file} railExample={railExample} />}
          {phase !== 'calibrate' && (
            <p>
              {plan.purpose !== 'analysis' && <b>{v(plan.purpose)} · </b>}
              {t('startLabel')} · F {origin} · {format(start, 3, locale)} s
            </p>
          )}
          {phase === 'predict' && <PredictStep ws={ws} />}
          {(phase === 'track' || phase === 'results') && (
            <>
              {time < start ? (
                <p role="status">{t('before')}</p>
              ) : time >= end ? (
                <p role="status">{t('afterCut')}</p>
              ) : null}
              {reviewing && rest?.ok && (
                <TrialReview
                  plan={plan}
                  clipId={clip.id}
                  origin={origin}
                  radius={radius}
                  setup={effective}
                  speed={applied?.evidence}
                  rail={rail}
                  player={p}
                  check={rest}
                  top={top}
                  back={() => {
                    dispatch({ type: 'setReviewing', reviewing: false })
                    top()
                  }}
                  done={(data) => {
                    dirty(drawing || marks.length > 3 + (applied ? 2 : 0) + (rail ? 4 : 0))
                    dispatch({ type: 'finishReview', receipt: data })
                    top()
                  }}
                />
              )}
              {phase === 'track' && !reviewing && (
                <TrackStep ws={ws} railExample={railExample} dirty={dirty} top={top} />
              )}
              {phase === 'results' && <ResultsStep ws={ws} file={file} dirty={dirty} />}
              {!reviewing && (
                <FrameLog
                  marks={marks}
                  frame={p.frame}
                  fps={p.fps}
                  seek={p.seek}
                  result={result}
                  remove={(markTime) =>
                    updateMarks(
                      marks.filter((m) => m.time !== markTime),
                      markTime,
                    )
                  }
                />
              )}
            </>
          )}
        </section>
      </div>
    </>
  )
}
