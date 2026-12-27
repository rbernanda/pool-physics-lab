import { useRef, useEffect } from 'react'
import { Pause, Play, ChevronDown, Activity, ArrowUpRight } from 'lucide-react'
import { useLab, pause, play, changeSpeed, scrub, openDebug } from './store'
import { copy as appCopy } from './copy'
import { clock } from './playback'
import { format, railName } from './scoring'
import { useLocale } from './i18n'
import { inspectorCopy } from './inspectorCopy'
import { Inspector } from './Inspector'
export function Timeline() {
  const locale = useLocale()
  const copy = inspectorCopy[locale]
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
            phase === 'playing' ? copy.pause : phase === 'done' ? copy.replay : copy.resume
          }
          onClick={phase === 'playing' ? pause : play}
        >
          {phase === 'playing' ? <Pause /> : <Play />}
        </button>
        <input
          ref={slider}
          aria-label={copy.time}
          type="range"
          min={0}
          step="any"
          max={clock.end}
          onInput={(e) => scrub(+e.currentTarget.value)}
        />
        <button
          onClick={() => changeSpeed(speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1)}
          aria-label={copy.slow}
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
                  ? copy.contact
                  : e.kind === 'rail'
                    ? (e.id === 'object' ? '1 · ' : '') + railName(e.rail!, locale)
                    : copy[e.id]}
              </button>
            ),
        )}
      </div>
      {inspect !== undefined && shot.events[inspect] && (
        <details>
          <summary>
            {copy.details} <ChevronDown />
          </summary>
          <Inspector event={shot.events[inspect]} guided={!setup} />
        </details>
      )}
      {revealed && (
        <button id="open-debug" onClick={openDebug}>
          <Activity />
          {appCopy[locale].debug}
          <ArrowUpRight />
        </button>
      )}
    </section>
  )
}
