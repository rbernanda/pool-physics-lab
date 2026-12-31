import { useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { Pause, Play, ChevronDown, Activity } from 'lucide-react'
import { useLab, pause, play, changeSpeed, scrub, openDebug } from '@/state/lab-store'
import { clock } from '@/domain/playback'
import { setupModel } from '@/domain/multi-setup'
import { slideToRollPoints } from '@/domain/cut-geometry'
import { format, railName } from '@/shared/format'
import { useLocale } from '@/shared/i18n'
import { Inspector } from './inspector'
import './playback.css'

export function Timeline() {
  const { t } = useTranslation(['playback', 'debug', 'curriculum'])
  const locale = useLocale()
  const { phase, speed, shot, hasSetup, multiStudio, inspect, revealed, debugEnabled } = useLab(
    useShallow((s) => ({
      phase: s.phase,
      speed: s.speed,
      shot: s.shot,
      hasSetup: !!s.setup,
      multiStudio: s.multiStudio,
      inspect: s.inspect,
      revealed: s.revealed,
      debugEnabled: s.debugEnabled,
    })),
  )
  const slider = useRef<HTMLInputElement>(null)
  const timer = useRef<HTMLOutputElement>(null)
  useEffect(() => {
    const sync = () => {
      const time = format(clock.time, 2, locale) + ' s'
      if (slider.current) {
        slider.current.value = String(clock.time)
        slider.current.setAttribute('aria-valuetext', time)
      }
      if (timer.current) timer.current.value = time
    }
    sync()
    clock.listeners.add(sync)
    return () => {
      clock.listeners.delete(sync)
    }
  }, [locale])

  const multiResult = multiStudio?.outcome?.result
  const hasTransitions =
    !!multiStudio &&
    !!multiResult &&
    revealed &&
    slideToRollPoints(multiResult, setupModel(multiStudio.setup)).length > 0

  return (
    <section className="timeline">
      <div className="spread timer">
        <output ref={timer} aria-live="off" />
        <span>{format(clock.end, 2, locale)} s</span>
      </div>
      <div className="row">
        <button
          type="button"
          aria-label={
            phase === 'playing' ? t('pause') : phase === 'done' ? t('replay') : t('resume')
          }
          onClick={phase === 'playing' ? pause : play}
        >
          {phase === 'playing' ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
        <input
          ref={slider}
          aria-label={t('time')}
          type="range"
          min={0}
          step="any"
          max={clock.end}
          onInput={(e) => scrub(+e.currentTarget.value)}
        />
        <button
          type="button"
          onClick={() => changeSpeed(speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1)}
          aria-label={t('slow')}
        >
          {format(speed, speed === 1 ? 0 : 2, locale)}×
        </button>
      </div>
      <div className="eventrow">
        {multiResult
          ? multiResult.events.map(
              (e, i) =>
                e.before.time <= clock.end && (
                  <button
                    type="button"
                    key={i}
                    className={inspect === i ? 'chosen' : ''}
                    onClick={() => scrub(e.after.time, i)}
                  >
                    {e.kind === 'ball'
                      ? `${e.a === 'cue' ? t('cue') : e.a} × ${e.b}`
                      : e.kind === 'rail'
                        ? (e.id === 'cue' ? '' : `${e.id} · `) + railName(e.rail, locale)
                        : `${e.id === 'cue' ? t('cue') : e.id} · ${t('pocket')}`}
                  </button>
                ),
            )
          : shot.events.map(
              (e, i) =>
                e.before.time <= clock.end && (
                  <button
                    type="button"
                    key={i}
                    className={inspect === i ? 'chosen' : ''}
                    onClick={() => scrub(e.after.time, i)}
                  >
                    {e.kind === 'ball'
                      ? t('contact')
                      : e.kind === 'rail'
                        ? (e.id === 'object' ? '1 · ' : '') + railName(e.rail!, locale)
                        : t(e.id)}
                  </button>
                ),
            )}
      </div>
      {hasTransitions && (
        <p className="slide-roll-note">
          <span className="s2r-mark" aria-hidden="true" />
          {t('curriculum:readout.slideToRollKey')}
        </p>
      )}
      {!multiResult && inspect !== undefined && shot.events[inspect] && (
        <details>
          <summary>
            {t('details')} <ChevronDown aria-hidden="true" />
          </summary>
          <Inspector event={shot.events[inspect]} guided={!hasSetup} />
        </details>
      )}
      {revealed && debugEnabled && (
        <button type="button" id="open-debug" onClick={openDebug}>
          <Activity aria-hidden="true" />
          {t('debug:title')}
        </button>
      )}
    </section>
  )
}
