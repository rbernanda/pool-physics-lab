import { useRef } from 'react'
import {
  ArrowLeftRight,
  MoveUpRight,
  RotateCcw,
  Undo2,
  ArrowUp,
  CircleDot,
  Bookmark,
  SlidersHorizontal,
} from 'lucide-react'
import { vec, add, type Contact, type Result, type Point, type Id } from './physics/model'
import { railEffect } from './physics/forces'
import { contacts } from './scenarios'
import { tipPoint, type Setup } from './practice'
import { format, railName, spinName, validationMessage } from './scoring'
import { useLocale, type Locale } from './i18n'
import { practiceCopy } from './practiceCopy'
import { useLab, edit, undo, selectDrill, prepare, play, scrub, compare, type Drill } from './store'
import { ZoneControls, ZoneFeedback } from './ZonePanel'
import { Timeline } from './Timeline'
import { DeflectionLab } from './deflection/DeflectionLab'
import { Validation } from './validation/Validation'
import { VideoLab } from './video/VideoLab'
import { ShotLibrary } from './ShotLibrary'
import { GhostGuide, GhostToggle } from './GhostGuide'

const keys: Record<string, Point> = {
  ArrowLeft: vec(-1, 0),
  ArrowRight: vec(1, 0),
  ArrowDown: vec(0, -1),
  ArrowUp: vec(0, 1),
}
function Tip({ tip }: { tip: Point }) {
  const locale = useLocale()
  const copy = practiceCopy[locale]
  const start = useRef(false)
  function point(e: React.PointerEvent<HTMLDivElement>) {
    if (e.type === 'pointerdown') {
      start.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const b = e.currentTarget.getBoundingClientRect()
    const value = tipPoint(
      vec((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height),
    )
    edit({ tip: value }, start.current)
    start.current = false
  }
  return (
    <div className="tip-control">
      <div>
        <div
          className="sphere"
          tabIndex={0}
          role="group"
          aria-label={copy.tipKeys}
          onPointerDown={point}
          onPointerMove={point}
          onKeyDown={(e) => {
            if (keys[e.key]) {
              e.preventDefault()
              edit({ tip: tipPoint(add(tip, keys[e.key], 0.025)) })
            }
          }}
        >
          <i style={{ left: (tip.x + 1) * 50 + '%', top: (1 - tip.y) * 50 + '%' }} />
        </div>
        <small>
          {format(tip.x, 2, locale)} · {format(tip.y, 2, locale)} R
        </small>
      </div>
      <div className="tip-grid">
        {copy.tips.map((name, i) => (
          <button
            key={i}
            aria-label={name}
            title={name}
            onClick={() =>
              edit({ tip: tipPoint(vec(((i % 3) - 1) * 0.36, (1 - Math.floor(i / 3)) * 0.36)) })
            }
          >
            {i === 4 ? (
              <CircleDot />
            ) : (
              <ArrowUp
                style={{
                  transform: 'rotate(' + [-45, 0, 45, -90, 0, 90, -135, 180, 135][i] + 'deg)',
                }}
              />
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
function Controls({ setup }: { setup: Setup }) {
  const locale = useLocale()
  const copy = practiceCopy[locale]
  const start = useRef(true)
  function range(
    key: 'angle' | 'speed' | 'slide',
    label: string,
    min: number,
    max: number,
    step: number,
    suffix: string,
    factor = 1,
  ) {
    const value = setup[key] * factor
    const reading = format(value, key === 'slide' ? 2 : 1, locale) + suffix
    return (
      <label>
        <span className="spread">
          {label}
          <b>{reading}</b>
        </span>
        <input
          type="range"
          aria-label={label}
          aria-valuetext={reading}
          min={min}
          max={max}
          step={step}
          value={value}
          onPointerDown={() => (start.current = true)}
          onPointerUp={() => (start.current = true)}
          onKeyDown={() => (start.current = true)}
          onChange={(e) => {
            edit({ [key]: +e.target.value / factor }, start.current)
            start.current = false
          }}
        />
      </label>
    )
  }
  function nudge(id: Id, e: React.KeyboardEvent) {
    if (!keys[e.key]) return
    e.preventDefault()
    edit({ [id]: add(setup[id], keys[e.key], e.shiftKey ? 0.001 : 0.01) })
  }
  return (
    <section className="panel">
      {range('angle', copy.aim, -180, 180, 0.1, '°', 180 / Math.PI)}
      {range('speed', copy.power, 0.2, 5, 0.1, ' m/s')}
      {range('slide', copy.friction, 0.1, 0.35, 0.01, '')}
      <b>{copy.tip}</b>
      <Tip tip={setup.tip} />
      <details>
        <summary>{copy.keyboard}</summary>
        <p>{copy.keyHelp}</p>
        <div className="row">
          {(['cue', 'object'] as const).map((id) => (
            <button key={id} onKeyDown={(e) => nudge(id, e)}>
              {id === 'cue' ? copy.cue : copy.object}
            </button>
          ))}
        </div>
      </details>
    </section>
  )
}
function outcome(r: Result, locale: Locale) {
  const copy = practiceCopy[locale]
  const last = r.frames.at(-1)!
  const hit = r.events.some((e) => e.kind === 'ball')
  return [
    r.status !== 'rest' ? copy.incomplete : '',
    !hit ? copy.miss : last.object.gone ? copy.pot : copy.noPot,
    last.cue.gone ? copy.scratch : '',
  ]
    .filter(Boolean)
    .join(' ')
}
function farRebound(first: Contact, locale: Locale) {
  const copy = practiceCopy[locale]
  const effect = railEffect(first.before.cue, first.normal)
  if (effect === 'netral') return copy.neutral
  const spin = spinName(first.before.cue.w.z > 0 ? 'right' : 'left', locale)
  const rail = railName('far', locale).toLowerCase()
  const explanation =
    locale === 'id'
      ? 'Di ' + rail + ', ' + spin.toLowerCase() + ' bersifat ' + effect + '.'
      : spin + ' acts as ' + effect + ' spin on the ' + rail + '.'
  return explanation + ' ' + copy[effect]
}
function PracticeResult() {
  const locale = useLocale()
  const copy = practiceCopy[locale]
  const { shot, baseline, setup, phase, zone } = useLab()
  const first = contacts(shot)[0]
  const disabled = phase === 'playing'
  return (
    <div className="results" aria-live="polite">
      {zone ? (
        <ZoneFeedback zone={zone} shot={shot} baseline={baseline} />
      ) : (
        <b>{outcome(shot, locale)}</b>
      )}
      {setup && (
        <p>
          {copy.initial} ·{' '}
          {setup.tip.x === 0 ? copy.noSide : setup.tip.x > 0 ? copy.right : copy.left} ·{' '}
          {format(setup.speed, 1, locale)} m/s
        </p>
      )}
      {baseline && (
        <p className="ice">
          {copy.baseline} · {outcome(baseline, locale)}{' '}
          {baseline.frames[0].cue.w.z !== 0 &&
            spinName(baseline.frames[0].cue.w.z > 0 ? 'right' : 'left', locale) + '.'}
        </p>
      )}
      {!setup && first && <p>{farRebound(first, locale)}</p>}
      <div className="row">
        <button
          onClick={() => {
            scrub(0)
            play()
          }}
        >
          <RotateCcw />
          {copy.replay}
        </button>
        <button disabled={disabled || setup?.tip.x === 0} className="primary" onClick={compare}>
          <ArrowLeftRight />
          {copy.compare}
        </button>
      </div>
      {setup?.tip.x === 0 && <small>{copy.selectSpin}</small>}
      {setup && (
        <div className="row">
          <button onClick={() => prepare(true)}>
            <Bookmark />
            {copy.save}
          </button>
          <button onClick={() => prepare()}>
            <SlidersHorizontal />
            {copy.edit}
          </button>
        </div>
      )}
    </div>
  )
}
export function Practice() {
  const locale = useLocale()
  const copy = practiceCopy[locale]
  const { drill, setup, phase, history, baseline, revealed, layout, error, zone, guide } = useLab()
  const spin = spinName(layout.side, locale)
  const aimHint = guide ? copy.ghostHint : copy.aimHelp
  const guidedHint =
    locale === 'id'
      ? 'Stun · ' + spin + ' saat kontak. Perhatikan pantulan pertama di rail depan.'
      : 'Stun · ' + spin + ' at contact. Watch the first rebound off the far rail.'
  const ready = phase === 'ready'
  return (
    <>
      <div className="intro">
        <div className="spread">
          <div className="eyebrow">
            <span />
            {copy.title}
          </div>
          <div className="row">
            {setup && ready && (
              <button aria-label={copy.undo} disabled={!history.length} onClick={undo}>
                <Undo2 />
              </button>
            )}
            <button aria-label={copy.reset} onClick={() => selectDrill(drill!)}>
              <RotateCcw />
              {copy.reset}
            </button>
          </div>
        </div>
        <select
          aria-label={copy.choose}
          value={drill}
          onChange={(e) => selectDrill(e.target.value as Drill)}
        >
          {Object.entries(copy.drills).map(([key, name]) => (
            <option value={key} key={key}>
              {name}
            </option>
          ))}
        </select>
        <div className="practice-tools">
          <ShotLibrary />
          {setup && <GhostToggle />}
        </div>
        <div className="practice-tools lab-tools">
          <DeflectionLab />
          {setup && <Validation setup={setup} />}
        </div>
        {setup && <VideoLab setup={setup} />}
        {setup && ready && <ZoneControls />}
        {(!zone || !ready) && <p>{!setup ? guidedHint : ready ? aimHint : copy.inspectHelp}</p>}
      </div>
      <div className="controls">
        {setup && <GhostGuide />}
        {error && <p role="alert">{validationMessage(error, locale)}</p>}
        {ready ? (
          <>
            {baseline && <p className="ice">{copy.baselineSaved}</p>}
            <button className="primary" disabled={!!error} onClick={play}>
              <MoveUpRight />
              {copy.shoot}
            </button>
            {setup && <Controls setup={setup} />}
          </>
        ) : (
          <>
            {revealed && <PracticeResult />}
            <Timeline />
          </>
        )}
      </div>
    </>
  )
}
