import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Pause, Play } from 'lucide-react'
import { downloadCsv } from '@/shared/download'
import { format, railName } from '@/shared/format'
import { i18n, useLocale, type Locale } from '@/shared/i18n'
import { modelVersion, norm, type Ball, type Contact, type Id } from '@/physics/model'
import { incidence, rpm } from '@/physics/kinematics'
import { clock, frameAt } from '@/domain/playback'
import { useLab, changeSpeed, closeDebug, play, pause, seekFrame } from '@/state/lab-store'
import { Table } from '@/features/table/table'
import { trace, shotCsv, type TraceRow } from './telemetry'
import './debug.css'

function download() {
  const state = useLab.getState()
  if (!state.debug) return
  const csv = shotCsv(state.shot, state)
  downloadCsv(csv, 'pool-' + modelVersion + '-' + (state.setup ? 'free' : 'guided') + '.csv')
}

function contactName(event: Contact, locale: Locale) {
  if (event.kind === 'ball')
    return (
      i18n.t('playback:cue', { lng: locale }) + ' × ' + i18n.t('playback:object', { lng: locale })
    )
  return (
    i18n.t(`playback:${event.id}`, { lng: locale }) +
    ' · ' +
    (event.kind === 'pocket'
      ? i18n.t('playback:pocket', { lng: locale })
      : railName(event.rail!, locale))
  )
}

const ids = ['cue', 'object'] as const
const axes = ['x', 'y', 'z'] as const

function ContactMetrics({ row }: { row: TraceRow }) {
  const { t } = useTranslation(['debug', 'playback'])
  const locale = useLocale()
  const { event, eventIndex, phase, index } = row
  if (!event || eventIndex === undefined) return null
  const beforeIndex = phase === 'before' ? index : index - 1
  const values = (b: Ball) => {
    const angle = incidence(b.v, event.normal)
    return [
      angle === null ? '–' : format(angle, 2, locale) + '°',
      format(norm(b.v), 3, locale),
      ...axes.map((axis) => format(rpm(b.w[axis]), 1, locale)),
    ]
  }
  const participants: readonly Id[] = event.kind === 'ball' ? ids : [event.id]
  return (
    <section className="contact-metrics">
      <h2>
        #{eventIndex + 1} · {contactName(event, locale)}
      </h2>
      <div className="contact-switch">
        {(['before', 'after'] as const).map((side, i) => (
          <button
            type="button"
            key={side}
            aria-pressed={phase === side}
            onClick={() => seekFrame(beforeIndex + i)}
          >
            {t(side)}
          </button>
        ))}
      </div>
      {participants.map((id) => {
        const a = values(event.before[id])
        const b = values(event.after[id])
        const name = t(`playback:${id}`)
        return (
          <table key={id} aria-label={name}>
            <thead>
              <tr>
                <th>{name}</th>
                <th className="ice">{t('playback:incoming')}</th>
                <th className="chosen">{t('playback:outgoing')}</th>
              </tr>
            </thead>
            <tbody>
              {[t('angle'), t('speed') + ' (m/s)', ...axes.map((k) => 'ω' + k + ' (RPM)')].map(
                (label, i) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td>{a[i]}</td>
                    <td>{event.after[id].gone ? '–' : b[i]}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        )
      })}
      <p>{event.kind === 'pocket' ? t('mouth') : t('normal')}</p>
    </section>
  )
}

/** Direct DOM outputs follow the same snapshot cursor as the Pixi drawing.
 * Only a pause, frame selection or other user action needs a React render. */
function useReadings(rows: TraceRow[]) {
  const { t } = useTranslation(['debug', 'playback'])
  const locale = useLocale()
  const { debug, phase, shot } = useLab(
    useShallow((s) => ({ debug: s.debug, phase: s.phase, shot: s.shot })),
  )
  const fields = useRef(new Map<string, HTMLOutputElement>())
  const slider = useRef<HTMLInputElement>(null)
  const output = (key: string) => (
    <output
      aria-live="off"
      ref={(el) => {
        if (el) fields.current.set(key, el)
        else fields.current.delete(key)
      }}
    />
  )
  useEffect(() => {
    if (!debug) return
    const put = (key: string, value: string) => {
      const field = fields.current.get(key)
      if (field && field.value !== value) field.value = value
    }
    const sync = (time: number) => {
      const row = rows[phase === 'playing' ? frameAt(shot, time) : debug.index]
      const label = t(row.phase) + (row.eventIndex === undefined ? '' : ' #' + (row.eventIndex + 1))
      put('phase', label)
      put('index', String(row.index))
      put('time', row.solverTime === undefined ? '–' : format(row.solverTime, 5, locale) + ' s')
      if (slider.current) {
        slider.current.value = String(row.index)
        slider.current.setAttribute('aria-valuetext', row.index + ' · ' + label)
      }
      for (const id of ids) {
        const b = row.frame[id]
        put(id + 'x', format(b.p.x, 4, locale))
        put(id + 'y', format(b.p.y, 4, locale))
        put(id + 'speed', b.gone ? t('playback:pocket') : format(norm(b.v), 3, locale))
        for (const k of axes) put(id + 'w' + k, b.gone ? '–' : format(rpm(b.w[k]), 1, locale))
      }
    }
    sync(clock.time)
    if (phase === 'playing') clock.listeners.add(sync)
    return () => {
      clock.listeners.delete(sync)
    }
  }, [debug, phase, shot, locale, t, rows])
  return { output, slider }
}

export function DebugView() {
  const { t } = useTranslation(['debug', 'playback'])
  const locale = useLocale()
  const { debug, phase, speed, shot, setup, layout, zone } = useLab(
    useShallow((s) => ({
      debug: s.debug,
      phase: s.phase,
      speed: s.speed,
      shot: s.shot,
      setup: s.setup,
      layout: s.layout,
      zone: s.zone,
    })),
  )
  const rows = useMemo(() => trace(shot, { setup, layout, zone }), [shot, setup, layout, zone])
  const { output, slider } = useReadings(rows)
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    back.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])
  if (!debug) return null
  const index = debug.index
  const last = rows.length - 1
  const playing = phase === 'playing'
  function step(delta: number) {
    const from = playing ? frameAt(shot, clock.time) : index
    seekFrame(Math.max(0, Math.min(last, from + delta)))
  }
  function leave() {
    closeDebug()
    requestAnimationFrame(() => document.getElementById('open-debug')?.focus())
  }
  return (
    <main id="workspace" className="debug">
      <div className="debug-head spread">
        <button type="button" ref={back} onClick={leave} aria-label={t('back')} title={t('back')}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <h1>
          {t('title')}
          <small>{modelVersion}</small>
        </h1>
        <button type="button" aria-label={t('download')} onClick={download}>
          <Download aria-hidden="true" />
          CSV
        </button>
      </div>
      <div className="board">
        <Table />
      </div>
      <div className="meters">
        {ids.map((id) => (
          <section key={id}>
            <h2>{t(`playback:${id}`)}</h2>
            <div>X (m){output(id + 'x')}</div>
            <div>Y (m){output(id + 'y')}</div>
            <div>
              {t('speed')} (m/s){output(id + 'speed')}
            </div>
            {axes.map((k) => (
              <div key={k}>
                ω{k} (RPM){output(id + 'w' + k)}
              </div>
            ))}
          </section>
        ))}
      </div>
      <div className="debug-controls">
        <div className="frame-count spread">
          <span>{output('phase')}</span>
          <span>
            #{output('index')} / {last}
          </span>
          <span title={t('time')} aria-label={t('time')}>
            {output('time')}
          </span>
        </div>
        <div className="row">
          <button
            type="button"
            onClick={playing ? pause : play}
            aria-label={playing ? t('playback:pause') : t('play')}
          >
            {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          </button>
          <input
            ref={slider}
            type="range"
            min={0}
            max={last}
            step={1}
            aria-label={t('timeline')}
            onInput={(e) => seekFrame(+e.currentTarget.value)}
          />
          <button
            type="button"
            onClick={() => changeSpeed(speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1)}
            aria-label={t('playback:slow')}
          >
            {format(speed, speed === 1 ? 0 : 2, locale)}×
          </button>
        </div>
        <div className="row">
          <button
            type="button"
            disabled={!playing && index === 0}
            aria-label={t('earlier')}
            title={t('earlier')}
            onClick={() => step(-1)}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <select
            value=""
            aria-label={t('jump')}
            onChange={(e) => seekFrame(+e.currentTarget.value)}
          >
            <option value="" disabled>
              {t('jump')}
            </option>
            {rows.map((row) => {
              if (row.phase === 'sample' || row.phase === 'after') return null
              const label =
                row.event && row.eventIndex !== undefined
                  ? '#' + (row.eventIndex + 1) + ' · ' + contactName(row.event, locale)
                  : t(row.phase)
              return (
                <option key={row.index} value={row.index}>
                  {label}
                </option>
              )
            })}
          </select>
          <button
            type="button"
            disabled={!playing && index === last}
            aria-label={t('later')}
            title={t('later')}
            onClick={() => step(1)}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
        {shot.status !== 'rest' && <p role="alert">{t('incomplete')}</p>}
        {!playing && <ContactMetrics row={rows[index]} />}
        <p>
          {setup ? t('free') : t('guide')} {t('axes')}
        </p>
      </div>
    </main>
  )
}
