import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import { putMark } from './frames'
import { RailPanel } from './rail-panel'
import { SpeedPanel } from './speed-panel'
import { analysisOnly } from './trial'
import { RestStatus } from './trial-review'
import type { VideoWorkspaceModel } from './use-video-workspace'

export function TrackStep({
  ws,
  railExample,
  dirty,
  top,
}: {
  ws: VideoWorkspaceModel
  railExample: boolean
  dirty: (value: boolean) => void
  top: () => void
}) {
  const { t } = useTranslation('video')
  const { t: j } = useTranslation('video', { keyPrefix: 'trial' })
  const locale = useLocale()
  const {
    player: p,
    state,
    dispatch,
    measuring,
    time,
    rest,
    paused,
    canMark,
    canReview,
    changePhase,
    updateMarks,
  } = ws
  const { setup, marks, origin, radius, interval, applied, railDraft, rail } = state

  return (
    <>
      <h3>
        {t('track')} · F {p.frame}
      </h3>
      <p>{p.playing ? t('pauseFirst') : t('markHint')}</p>
      <div className="clip-row">
        {(['occluded', 'missing', 'cut'] as const).map((gap) => (
          <button
            type="button"
            key={gap}
            disabled={!canMark}
            onClick={() => updateMarks(putMark(marks, { time, gap }))}
          >
            {t(gap)}
          </button>
        ))}
      </div>
      <p>{t('gapHelp')}</p>
      <label className="clip-slider">
        <span className="spread">
          {t('uncertainty')}
          <b>± {format(radius, 1, locale)} cm</b>
        </span>
        <input
          aria-label={t('uncertainty')}
          type="range"
          min=".1"
          max="10"
          step=".1"
          value={radius}
          onChange={(e) => {
            dispatch({ type: 'setRadius', radius: e.target.valueAsNumber })
            dirty(true)
          }}
        />
      </label>
      <p>{t('uncertaintyHint')}</p>
      <SpeedPanel
        setup={setup}
        marks={marks}
        strikeFrame={origin}
        uncertaintyCm={radius}
        player={p}
        top={top}
        canMark={canMark}
        interval={interval}
        select={(next) => {
          if (rail && next.firstContactFrame !== interval.firstContactFrame) dirty(true)
          dispatch({ type: 'setInterval', interval: next })
        }}
        applied={applied}
        change={(next) => {
          dispatch({ type: 'changeSpeed', applied: next })
          dirty(true)
        }}
      />
      <RailPanel
        player={p}
        top={top}
        canMark={canMark}
        example={railExample}
        fps={p.fps}
        strikeFrame={origin}
        uncertaintyCm={radius}
        object={setup.object}
        marks={marks}
        draft={railDraft}
        select={(draft) => dispatch({ type: 'setRailDraft', draft })}
        locked={rail}
        lock={(next) => {
          dispatch({ type: 'lockRail', rail: next })
          dirty(true)
        }}
        firstContact={interval.firstContactFrame}
        speed={applied?.evidence}
      />
      {rest && (
        <>
          <RestStatus check={rest} fps={p.fps} />
          <button
            type="button"
            className="primary"
            disabled={!rest.ok || !paused}
            onClick={() => {
              if (!rest.ok) return
              p.seek(rest.frames[2].frame)
              dispatch({ type: 'setReviewing', reviewing: true })
              top()
            }}
          >
            {j('review')}
            <ArrowRight aria-hidden="true" />
          </button>
          <p>{j('bypassHint')}</p>
        </>
      )}
      <button
        type="button"
        className={measuring ? 'clip-alt' : 'primary'}
        disabled={!canReview || !paused}
        onClick={() => {
          dispatch({ type: 'setPlan', plan: analysisOnly })
          changePhase('results')
        }}
      >
        {measuring ? j('bypass') : t('review')}
        <ArrowRight aria-hidden="true" />
      </button>
    </>
  )
}
