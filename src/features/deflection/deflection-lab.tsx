import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeftRight, ChevronRight, Pin, PinOff, RotateCcw, Route, X } from 'lucide-react'
import { setLocale, useLocale } from '@/shared/i18n'
import {
  defaultStroke,
  deflect,
  deflectionVersion,
  strokeBounds,
  type Stroke,
} from '@/physics/deflection'
import { R } from '@/physics/model'
import { format, signed } from '@/shared/format'
import { pause, useLab } from '@/state/lab-store'
import { minCm, maxCm, stepCm, Plot } from './plot'
import './deflection.css'

type SliderProps = {
  name: string
  value: number
  display: string
  bounds: readonly [number, number]
  step: number
  update: (value: number) => void
}
function Slider({ name, value, display, bounds, step, update }: SliderProps) {
  return (
    <label className="curve-slider">
      <span>
        {name}
        <b>{display}</b>
      </span>
      <input
        type="range"
        value={value}
        min={bounds[0]}
        max={bounds[1]}
        step={step}
        aria-label={name}
        aria-valuetext={display}
        onChange={(e) => update(e.target.valueAsNumber)}
      />
    </label>
  )
}

type ControlProps = {
  stroke: Stroke
  update: (patch: Partial<Stroke>) => void
}
function Controls({ stroke, update }: ControlProps) {
  const { t } = useTranslation('deflection')
  const locale = useLocale()
  const { tip, speed, elevation, pivot, slide } = stroke
  const number = (n: number, d = 2) => format(n, d, locale)
  const side = tip === 0 ? t('center') : tip > 0 ? t('right') : t('left')
  return (
    <>
      <Slider
        name={t('tip')}
        value={tip}
        display={
          side +
          ' · ' +
          number(Math.abs(tip)) +
          ' R · ' +
          number(Math.abs(tip) * R * 1000, 1) +
          ' mm'
        }
        bounds={strokeBounds.tip}
        step={0.05}
        update={(tip) => update({ tip })}
      />
      <div className="curve-buttons">
        <button onClick={() => update({ tip: 0 })} disabled={!tip}>
          {t('center')}
        </button>
        <button onClick={() => update({ tip: -tip })} disabled={!tip}>
          <ArrowLeftRight />
          {t('mirror')}
        </button>
      </div>
      <Slider
        name={t('elevation')}
        value={elevation}
        display={number(elevation, 1) + '°'}
        bounds={strokeBounds.elevation}
        step={0.5}
        update={(elevation) => update({ elevation })}
      />
      <div className="curve-buttons">
        <button onClick={() => update({ elevation: 0 })} disabled={!elevation}>
          {t('level')}
        </button>
        <button onClick={() => update({ elevation: 10 })} disabled={elevation === 10}>
          {t('raise')}
        </button>
      </div>
      <Slider
        name={t('speed')}
        value={speed}
        display={number(speed, 1) + ' m/s'}
        bounds={strokeBounds.speed}
        step={0.1}
        update={(speed) => update({ speed })}
      />
      <details>
        <summary>{t('advanced')}</summary>
        <Slider
          name={t('pivot')}
          value={pivot}
          display={number(pivot * 100, 0) + ' cm'}
          bounds={strokeBounds.pivot}
          step={0.01}
          update={(pivot) => update({ pivot })}
        />
        <p>{t('pivotHint')}</p>
        <Slider
          name={t('slide')}
          value={slide}
          display={number(slide)}
          bounds={strokeBounds.slide}
          step={0.01}
          update={(slide) => update({ slide })}
        />
        <p>{t('slideHint')}</p>
      </details>
    </>
  )
}

const initialDistance = 1.5
function Lesson({ close }: { close: () => void }) {
  const { t } = useTranslation('deflection')
  const locale = useLocale()
  const modal = useRef<HTMLDialogElement>(null)
  const [stroke, setStroke] = useState(defaultStroke)
  const [pinned, pin] = useState<Stroke>()
  const [distance, setDistance] = useState(initialDistance)
  const [zoom, setZoom] = useState(true)
  const shot = useMemo(() => deflect(stroke), [stroke])
  const reference = useMemo(() => pinned && deflect(pinned), [pinned])
  const read = shot.at(distance)
  const prior = reference?.at(distance)
  const number = (n: number, d = 2) => format(n, d, locale)
  const cm = (x: number) => signed(100 * x, 2, locale) + ' cm'
  function coaching() {
    if (!read) return t('tooShort')
    if (!stroke.tip) return t('centerHint')
    if (!stroke.elevation) return t('levelHint')
    if (Math.abs(read.x) < 0.00005) return t('compensated')
    if (read.x * read.straight < 0) return t('crossed')
    return distance < shot.roll.y ? t('sliding') : t('rolling')
  }

  useEffect(() => {
    modal.current?.showModal()
  }, [])
  function reset() {
    setStroke(defaultStroke)
    pin(undefined)
    setDistance(initialDistance)
    setZoom(true)
    modal.current?.scrollTo(0, 0)
  }
  return (
    <dialog ref={modal} className="curve-lab" aria-labelledby="curve-title" onClose={close}>
      <div className="curve-head">
        <div className="spread">
          <div>
            <h2 id="curve-title">{t('title')}</h2>
            <small>{t('subtitle')}</small>
          </div>
          <button onClick={() => setLocale(locale === 'id' ? 'en' : 'id')}>
            {locale === 'id' ? 'EN' : 'ID'}
          </button>
          <button aria-label={t('reset')} title={t('reset')} onClick={reset}>
            <RotateCcw />
          </button>
          <button aria-label={t('close')} onClick={() => modal.current?.close()}>
            <X />
          </button>
        </div>
        <div className="curve-measurement" aria-live="polite" aria-atomic="true">
          {read ? (
            <dl className="curve-result">
              <div>
                <dt>{t('projection')}</dt>
                <dd>{cm(read.straight)}</dd>
              </div>
              <div>
                <dt>{t('bend')}</dt>
                <dd>{cm(read.bend)}</dd>
              </div>
              <div>
                <dt>
                  {t('net')} · {number(distance * 100, 0)} cm
                </dt>
                <dd>{cm(read.x)}</dd>
              </div>
            </dl>
          ) : (
            <p role="status">
              {t('short')} {number(shot.stop.y * 100, 1)} cm.
            </p>
          )}
        </div>
        {pinned && (
          <p className="curve-compare">
            {t('saved')} <b>{prior ? cm(prior.x) : t('unreachable')}</b>
            {read && prior && (
              <>
                {' '}
                · {t('change')} <b>{cm(read.x - prior.x)}</b>
              </>
            )}
          </p>
        )}
      </div>
      <div className="curve-body">
        <section className="curve-view">
          <div className="curve-key">
            <span>{t('aim')}</span>
            <span>{t('tangent')}</span>
            <span>{t('actual')}</span>
            {pinned && <span>{t('saved')}</span>}
          </div>
          <Plot
            shot={shot}
            reference={reference}
            distance={distance}
            zoom={zoom}
            onDistance={setDistance}
          />
          <div className="curve-scale">
            <span>{t('width')}</span>
            <button aria-pressed={!zoom} onClick={() => setZoom(false)}>
              {t('real')}
            </button>
            <button aria-pressed={zoom} onClick={() => setZoom(true)}>
              {t('magnified')}
            </button>
          </div>
          <Slider
            name={t('distance')}
            value={Math.round(distance * 100)}
            display={number(distance * 100, 0) + ' cm'}
            bounds={[minCm, maxCm]}
            step={stepCm}
            update={(cm) => setDistance(cm / 100)}
          />
          <p>
            {t('measure')} {t('plus')}
          </p>
          <dl className="curve-info">
            <div>
              <dt>{t('start')}</dt>
              <dd>{signed((shot.angle * 180) / Math.PI, 2, locale)}°</dd>
            </div>
            <div>
              <dt>{t('roll')}</dt>
              <dd>{number(shot.roll.y * 100, 1)} cm</dd>
            </div>
            <div>
              <dt>{t('time')}</dt>
              <dd>{read ? number(read.time, 3) + ' s' : '—'}</dd>
            </div>
          </dl>
        </section>
        <section className="curve-settings">
          <p className="curve-coach">{coaching()}</p>
          <Controls stroke={stroke} update={(patch) => setStroke({ ...stroke, ...patch })} />
          <button className="curve-pin" onClick={() => pin(pinned ? undefined : stroke)}>
            {pinned ? <PinOff /> : <Pin />}
            {pinned ? t('clear') : t('pin')}
          </button>
          {pinned ? (
            <p>
              {t('settings')} · {t('tip')} {signed(pinned.tip, 2, locale)} R ·{' '}
              {number(pinned.elevation, 1)}° · {number(pinned.speed, 1)} m/s · {t('pivot')}{' '}
              {number(pinned.pivot * 100, 0)} cm · {t('slide')} {number(pinned.slide)}
            </p>
          ) : (
            <p>{t('try')}</p>
          )}
          <details>
            <summary>{t('learn')}</summary>
            <p>{t('explanation')}</p>
            <p>{t('scope')}</p>
            <small>{deflectionVersion}</small>
          </details>
        </section>
      </div>
    </dialog>
  )
}

export function DeflectionLab() {
  const { t } = useTranslation('deflection')
  const [visible, setVisible] = useState(false)
  return (
    <>
      <button
        className="open-library"
        aria-haspopup="dialog"
        onClick={() => {
          if (useLab.getState().phase === 'playing') pause()
          setVisible(true)
        }}
      >
        <Route />
        {t('title')}
        <ChevronRight />
      </button>
      {visible && createPortal(<Lesson close={() => setVisible(false)} />, document.body)}
    </>
  )
}
