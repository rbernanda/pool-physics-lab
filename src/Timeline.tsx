import { useRef, useEffect } from 'react'
import { Pause, Play, ChevronDown } from 'lucide-react'
import { useLab, pause, play, changeSpeed, scrub } from './store'
import { clock } from './playback'
import { format, directions } from './scoring'
import { Inspector } from './Inspector'
export function Timeline() {
  const { phase, speed, shot, setup, inspect } = useLab()
  const slider = useRef<HTMLInputElement>(null)
  const timer = useRef<HTMLOutputElement>(null)
  useEffect(() => {
    const sync = () => {
      if (slider.current) slider.current.value = String(clock.time)
      if (timer.current) timer.current.value = format(clock.time, 2) + ' s'
    }
    sync()
    clock.listeners.add(sync)
    return () => {
      clock.listeners.delete(sync)
    }
  }, [])
  return (
    <section className="timeline">
      <div className="spread timer">
        <output ref={timer} aria-live="off" />
        <span>{format(clock.end, 2)} s</span>
      </div>
      <div className="row">
        <button
          aria-label={phase === 'playing' ? 'Jeda' : phase === 'done' ? 'Putar ulang' : 'Lanjut'}
          onClick={phase === 'playing' ? pause : play}
        >
          {phase === 'playing' ? <Pause /> : <Play />}
        </button>
        <input
          ref={slider}
          aria-label="Waktu pukulan"
          type="range"
          min={0}
          step="any"
          max={clock.end}
          onInput={(e) => scrub(+e.currentTarget.value)}
        />
        <button
          onClick={() => changeSpeed(speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1)}
          aria-label="Gerak lambat"
        >
          {format(speed, speed === 1 ? 0 : 2)}×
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
                  ? 'Kontak'
                  : e.kind === 'rail'
                    ? (e.id === 'object' ? '1 · ' : '') + 'Rail ' + directions[e.rail!]
                    : e.id === 'object'
                      ? 'Bola 1'
                      : 'Putih'}
              </button>
            ),
        )}
      </div>
      {inspect !== undefined && shot.events[inspect] && (
        <details>
          <summary>
            Detail kontak <ChevronDown />
          </summary>
          <Inspector event={shot.events[inspect]} guided={!setup} />
        </details>
      )}
    </section>
  )
}
