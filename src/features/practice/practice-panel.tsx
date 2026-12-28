import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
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
import { vec, add, type Contact, type Result, type Point, type Id } from '@/physics/model'
import { railEffect } from '@/physics/forces'
import { contacts } from '@/domain/scenarios'
import { tipPoint, type Drill, type Setup } from '@/domain/practice'
import { format, railName, spinName } from '@/shared/format'
import { i18n, useLocale, type Locale } from '@/shared/i18n'
import { useLab, edit, undo, selectDrill, prepare, play, scrub, compare } from '@/state/lab-store'
import { validationMessage } from '@/features/prediction/scoring'
import { ZoneControls, ZoneFeedback } from '@/features/zone/zone-panel'
import { Timeline } from '@/features/playback/timeline'
import { DeflectionLab } from '@/features/deflection/deflection-lab'
import { Validation } from '@/features/validation/validation'
import { VideoLab } from '@/features/video/video-lab'
import { ShotLibrary } from '@/features/library/shot-library'
import { GhostGuide, GhostToggle } from '@/features/ghost/ghost-guide'

const drillIds: readonly Drill[] = ['cut', 'draw', 'stop', 'follow', 'far']
const keys: Record<string, Point> = {
  ArrowLeft: vec(-1, 0),
  ArrowRight: vec(1, 0),
  ArrowDown: vec(0, -1),
  ArrowUp: vec(0, 1),
}

function Tip({ tip }: { tip: Point }) {
  const { t } = useTranslation('practice')
  const locale = useLocale()
  const tips = t('tips', { returnObjects: true })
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
          aria-label={t('tipKeys')}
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
        {tips.map((name, i) => (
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
  const { t } = useTranslation('practice')
  const locale = useLocale()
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
      {range('angle', t('aim'), -180, 180, 0.1, '°', 180 / Math.PI)}
      {range('speed', t('power'), 0.2, 5, 0.1, ' m/s')}
      {range('slide', t('friction'), 0.1, 0.35, 0.01, '')}
      <b>{t('tip')}</b>
      <Tip tip={setup.tip} />
      <details>
        <summary>{t('keyboard')}</summary>
        <p>{t('keyHelp')}</p>
        <div className="row">
          {(['cue', 'object'] as const).map((id) => (
            <button key={id} onKeyDown={(e) => nudge(id, e)}>
              {t(id)}
            </button>
          ))}
        </div>
      </details>
    </section>
  )
}

function outcome(r: Result, locale: Locale) {
  const last = r.frames.at(-1)!
  const hit = r.events.some((e) => e.kind === 'ball')
  return [
    r.status !== 'rest' ? i18n.t('practice:incomplete', { lng: locale }) : '',
    !hit
      ? i18n.t('practice:miss', { lng: locale })
      : last.object.gone
        ? i18n.t('practice:pot', { lng: locale })
        : i18n.t('practice:noPot', { lng: locale }),
    last.cue.gone ? i18n.t('practice:scratch', { lng: locale }) : '',
  ]
    .filter(Boolean)
    .join(' ')
}

function farRebound(first: Contact, locale: Locale) {
  const effect = railEffect(first.before.cue, first.normal)
  if (effect === 'netral') return i18n.t('practice:neutral', { lng: locale })
  const side = first.before.cue.w.z > 0 ? 'right' : 'left'
  const explanation = i18n.t('practice:farRebound', {
    lng: locale,
    rail: railName('far', locale).toLowerCase(),
    spin: i18n.t(`practice:farSpin.${side}`, { lng: locale }),
    effect,
  })
  return explanation + ' ' + i18n.t(`practice:${effect}`, { lng: locale })
}

function PracticeResult() {
  const { t } = useTranslation('practice')
  const locale = useLocale()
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
          {t('initial')} ·{' '}
          {setup.tip.x === 0 ? t('noSide') : setup.tip.x > 0 ? t('right') : t('left')} ·{' '}
          {format(setup.speed, 1, locale)} m/s
        </p>
      )}
      {baseline && (
        <p className="ice">
          {t('baseline')} · {outcome(baseline, locale)}{' '}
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
          {t('replay')}
        </button>
        <button disabled={disabled || setup?.tip.x === 0} className="primary" onClick={compare}>
          <ArrowLeftRight />
          {t('compare')}
        </button>
      </div>
      {setup?.tip.x === 0 && <small>{t('selectSpin')}</small>}
      {setup && (
        <div className="row">
          <button onClick={() => prepare(true)}>
            <Bookmark />
            {t('save')}
          </button>
          <button onClick={() => prepare()}>
            <SlidersHorizontal />
            {t('edit')}
          </button>
        </div>
      )}
    </div>
  )
}

export function Practice() {
  const { t } = useTranslation('practice')
  const locale = useLocale()
  const { drill, setup, phase, history, baseline, revealed, layout, error, zone, guide } = useLab()
  const spin = spinName(layout.side, locale)
  const aimHint = guide ? t('ghostHint') : t('aimHelp')
  const guidedHint = t('guidedHint', { spin })
  const ready = phase === 'ready'
  return (
    <>
      <div className="intro">
        <div className="spread">
          <div className="eyebrow">
            <span />
            {t('title')}
          </div>
          <div className="row">
            {setup && ready && (
              <button aria-label={t('undo')} disabled={!history.length} onClick={undo}>
                <Undo2 />
              </button>
            )}
            <button aria-label={t('reset')} onClick={() => selectDrill(drill!)}>
              <RotateCcw />
              {t('reset')}
            </button>
          </div>
        </div>
        <select
          aria-label={t('choose')}
          value={drill}
          onChange={(e) => selectDrill(e.target.value as Drill)}
        >
          {drillIds.map((key) => (
            <option value={key} key={key}>
              {t(`drills.${key}`)}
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
        {(!zone || !ready) && <p>{!setup ? guidedHint : ready ? aimHint : t('inspectHelp')}</p>}
      </div>
      <div className="controls">
        {setup && <GhostGuide />}
        {error && <p role="alert">{validationMessage(error, locale)}</p>}
        {ready ? (
          <>
            {baseline && <p className="ice">{t('baselineSaved')}</p>}
            <button className="primary" disabled={!!error} onClick={play}>
              <MoveUpRight />
              {t('shoot')}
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
