import { useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play, ChevronDown, Activity, ArrowUpRight } from 'lucide-react'
import { useLab, pause, play, changeSpeed, scrub, openDebug } from '@/state/lab-store'
import { clock } from '@/domain/playback'
import { format, railName } from '@/shared/format'
import { useLocale } from '@/shared/i18n'
import { Inspector } from './inspector'

export function Timeline() {
  const { t } = useTranslation(['playback', 'debug'])
  const locale = useLocale()
  const { phase, speed, shot, setup, inspect, revealed } = useLab()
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
  return (
    <section className="timeline">
      <div className="spread timer">
        <output ref={timer} aria-live="off" />
        <span>{format(clock.end, 2, locale)} s</span>
      </div>
      <div className="row">
        <button
          aria-label={
            phase === 'playing' ? t('pause') : phase === 'done' ? t('replay') : t('resume')
          }
          onClick={phase === 'playing' ? pause : play}
        >
          {phase === 'playing' ? <Pause /> : <Play />}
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
          onClick={() => changeSpeed(speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1)}
          aria-label={t('slow')}
        >
          {format(speed, speed === 1 ? 0 : 2, locale)}×
        </button>
      </div>
      <div className="eventrow">
        {shot.events.map(
          (e, i) =>
            e.before.time <= clock.end && (
              <button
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
      {inspect !== undefined && shot.events[inspect] && (
        <details>
          <summary>
            {t('details')} <ChevronDown />
          </summary>
          <Inspector event={shot.events[inspect]} guided={!setup} />
        </details>
      )}
      {revealed && (
        <button id="open-debug" onClick={openDebug}>
          <Activity />
          {t('debug:title')}
          <ArrowUpRight />
        </button>
      )}
    </section>
  )
}
