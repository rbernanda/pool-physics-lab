import { useTranslation } from 'react-i18next'
import {
  Shuffle,
  Minus,
  Plus,
  RotateCcw,
  ArrowLeftRight,
  MousePointerClick,
  MoveUpRight,
  ArrowUpLeft,
  ArrowUpRight,
  Info,
} from 'lucide-react'
import { rangeFor } from '@/domain/scenarios'
import { useLab, setGuess, play, compare, nextLayout, changeLayout, scrub } from '@/state/lab-store'
import { useLocale } from '@/shared/i18n'
import { diamondUnit, flip, format, signed, spinName } from '@/shared/format'
import { Timeline } from '@/features/playback/timeline'
import { question, grade, validationMessage } from './scoring'
import { RailPicker } from './rail-picker'

function PredictionControls() {
  const { t } = useTranslation('prediction')
  const locale = useLocale()
  const { guess, error, layout } = useLab()
  const max = rangeFor(layout)
  return (
    <div className="prediction">
      <div className="spread">
        <b>{t('guess')}</b>
        <div className="reading">
          <strong>{format(guess, 1, locale)}</strong> {diamondUnit(guess, locale)}
        </div>
      </div>
      <div className="adjust">
        <button aria-label={t('less')} disabled={!guess} onClick={() => setGuess(guess - 0.1)}>
          <Minus />
        </button>
        <div className="track">
          <input
            type="range"
            aria-label={t('slider')}
            aria-valuetext={format(guess, 1, locale) + ' ' + diamondUnit(guess, locale)}
            min={0}
            max={max}
            step={0.1}
            value={guess}
            onChange={(e) => setGuess(+e.target.value)}
            style={{ '--fill': (100 * guess) / max + '%' } as React.CSSProperties}
          />
          <div className="spread">
            {Array.from({ length: max + 1 }, (_, i) => i).map((i) => (
              <span key={i}>{i}</span>
            ))}
          </div>
        </div>
        <button
          aria-label={t('more')}
          disabled={guess === max}
          onClick={() => setGuess(guess + 0.1)}
        >
          <Plus />
        </button>
      </div>
      <button className="primary" disabled={!!error} onClick={play}>
        <MoveUpRight strokeWidth={2.7} />
        {t('shoot')}
      </button>
    </div>
  )
}

function ResultPanel() {
  const { t } = useTranslation('prediction')
  const locale = useLocale()
  const { shot, guess, layout, baseline, phase } = useLab()
  const g = grade(shot, layout, guess, locale)
  const prev = baseline && grade(baseline, { ...layout, side: flip(layout.side) }, guess, locale)
  return (
    <section className="results" aria-live="polite">
      {g.result !== undefined && (
        <>
          <div className="spread">
            <b>{baseline ? spinName(layout.side, locale) : t('result')}</b>
            <strong>
              {signed(g.delta, 2, locale)} {diamondUnit(g.delta, locale)}
            </strong>
          </div>
          <p>
            {g.feedback} {g.reason}
          </p>
          {prev?.result !== undefined && (
            <p className="ice">
              {spinName(flip(layout.side), locale)} {t('arrived')} {format(prev.result, 2, locale)}.{' '}
              {t('change')} {signed(g.result - prev.result, 2, locale)}{' '}
              {diamondUnit(g.result - prev.result, locale)}.
            </p>
          )}
        </>
      )}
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
        <button disabled={phase === 'playing'} className="primary" onClick={compare}>
          <ArrowLeftRight />
          {t('compare')}
        </button>
      </div>
    </section>
  )
}

export function ChallengePanel() {
  const { t } = useTranslation('prediction')
  const locale = useLocale()
  const { layout, phase, revealed, error } = useLab()
  const { index, mirror, side, railCount = 2 } = layout
  const inside = mirror === (side === 'right')
  return (
    <>
      <div className="intro">
        <div className="spread">
          <RailPicker
            value={railCount}
            onChange={(count) => changeLayout({ ...layout, railCount: count })}
          />
          <span className="round-num" aria-label={t('challenge')}>
            {String(2 * index + 1 + Number(mirror)).padStart(2, '0')} / 10
          </span>
          <button className="shuffle" onClick={nextLayout}>
            <Shuffle />
            {t('next')}
          </button>
        </div>
        <h1>{question(layout, locale)}</h1>
        <div className="tags">
          <span>
            {mirror ? <ArrowUpRight /> : <ArrowUpLeft />}
            {mirror ? t('rightCut') : t('leftCut')}
          </span>
          <span>
            <i className="ball" />
            Stun
          </span>
          <button
            className="spin"
            aria-label={t('swap')}
            disabled={phase !== 'ready'}
            onClick={() => changeLayout({ ...layout, side: flip(side) })}
          >
            <i className={'ball ' + side} />
            {spinName(side, locale)} <small>· {inside ? 'inside' : 'outside'}</small>
            {phase === 'ready' && <ArrowLeftRight />}
          </button>
        </div>
      </div>
      <div className="controls">
        {error && <p role="alert">{validationMessage(error, locale)}</p>}
        {phase === 'ready' ? (
          <PredictionControls />
        ) : (
          <>
            {revealed && <ResultPanel />}
            <Timeline />
          </>
        )}
        <p className="hint">
          {phase === 'ready' ? (
            <>
              <MousePointerClick />
              {railCount === 3 ? t('longHint') : t('guessHint')}
            </>
          ) : (
            <>
              <Info />
              {t('eventHint')}
            </>
          )}
        </p>
      </div>
    </>
  )
}
