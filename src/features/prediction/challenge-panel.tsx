import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import {
  Shuffle,
  Minus,
  Plus,
  RotateCcw,
  ArrowLeftRight,
  MousePointerClick,
  ArrowUpLeft,
  ArrowUpRight,
  Info,
} from 'lucide-react'
import { rangeFor } from '@/domain/scenarios'
import { question, grade, validationMessage } from '@/domain/scoring'
import { useLab, setGuess, play, compare, nextLayout, changeLayout, scrub } from '@/state/lab-store'
import { useLocale } from '@/shared/i18n'
import { diamondUnit, flip, format, signed, spinName } from '@/shared/format'
import { Timeline } from '@/features/playback/timeline'
import { RailPicker } from './rail-picker'
import './prediction.css'

function StrikeMark() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="10" cy="10" r="2.2" fill="currentColor" />
    </svg>
  )
}

function PredictionControls() {
  const { t } = useTranslation('prediction')
  const locale = useLocale()
  const { guess, error, layout } = useLab(
    useShallow((s) => ({ guess: s.guess, error: s.error, layout: s.layout })),
  )
  const max = rangeFor(layout)
  return (
    <div className="prediction">
      <div className="spread prediction-head">
        <b>{t('guess')}</b>
        <div className="reading">
          <strong>{format(guess, 1, locale)}</strong> {diamondUnit(guess, locale)}
        </div>
      </div>
      <div className="adjust">
        <button
          type="button"
          aria-label={t('less')}
          disabled={!guess}
          onClick={() => setGuess(guess - 0.1)}
        >
          <Minus aria-hidden="true" />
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
          type="button"
          aria-label={t('more')}
          disabled={guess === max}
          onClick={() => setGuess(guess + 0.1)}
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
      <button type="button" className="primary" disabled={!!error} onClick={play}>
        <StrikeMark />
        {t('shoot')}
      </button>
    </div>
  )
}

function ResultPanel() {
  const { t } = useTranslation('prediction')
  const locale = useLocale()
  const { shot, guess, layout, baseline, phase } = useLab(
    useShallow((s) => ({
      shot: s.shot,
      guess: s.guess,
      layout: s.layout,
      baseline: s.baseline,
      phase: s.phase,
    })),
  )
  const g = grade(shot, layout, guess, locale)
  const prev = baseline && grade(baseline, { ...layout, side: flip(layout.side) }, guess, locale)
  return (
    <section className="results" aria-live="polite">
      {g.result !== undefined && (
        <>
          <div className="spread">
            <b>{baseline ? spinName(layout.side, locale) : t('result')}</b>
            <strong className="result-delta">
              {signed(g.delta, 2, locale)} {diamondUnit(g.delta, locale)}
            </strong>
          </div>
          <p>
            {g.feedback} {g.reason}
          </p>
          {prev?.result !== undefined && (
            <p className="compare-note ice">
              {spinName(flip(layout.side), locale)} {t('arrived')} {format(prev.result, 2, locale)}.{' '}
              {t('change')} {signed(g.result - prev.result, 2, locale)}{' '}
              {diamondUnit(g.result - prev.result, locale)}.
            </p>
          )}
        </>
      )}
      <div className="row">
        <button
          type="button"
          onClick={() => {
            scrub(0)
            play()
          }}
        >
          <RotateCcw aria-hidden="true" />
          {t('replay')}
        </button>
        <button type="button" disabled={phase === 'playing'} className="primary" onClick={compare}>
          <ArrowLeftRight aria-hidden="true" />
          {t('compare')}
        </button>
      </div>
    </section>
  )
}

export function ChallengePanel() {
  const { t } = useTranslation('prediction')
  const locale = useLocale()
  const { layout, phase, revealed, error } = useLab(
    useShallow((s) => ({
      layout: s.layout,
      phase: s.phase,
      revealed: s.revealed,
      error: s.error,
    })),
  )
  const { index, mirror, side, railCount = 2 } = layout
  const inside = mirror === (side === 'right')
  return (
    <>
      <div className="intro">
        <div className="prediction-top">
          <RailPicker
            value={railCount}
            onChange={(count) => changeLayout({ ...layout, railCount: count })}
          />
          <div className="prediction-meta">
            <span className="round-num" aria-label={t('challenge')}>
              {String(2 * index + 1 + Number(mirror)).padStart(2, '0')} / 10
            </span>
            <button type="button" className="shuffle" onClick={nextLayout}>
              <Shuffle aria-hidden="true" />
              {t('next')}
            </button>
          </div>
        </div>
        <h1>{question(layout, locale)}</h1>
        <div className="tags">
          <div className="spec-group">
            <span className="spec-item">
              {mirror ? <ArrowUpRight aria-hidden="true" /> : <ArrowUpLeft aria-hidden="true" />}
              {mirror ? t('rightCut') : t('leftCut')}
            </span>
            <span className="spec-sep" aria-hidden="true">
              ◆
            </span>
            <span className="spec-item">
              <i className="ball" aria-hidden="true" />
              Stun
            </span>
          </div>
          <button
            type="button"
            className="spin"
            aria-label={t('swap')}
            disabled={phase !== 'ready'}
            onClick={() => changeLayout({ ...layout, side: flip(side) })}
          >
            <i className={'ball ' + side} aria-hidden="true" />
            {spinName(side, locale)} <small>· {inside ? 'inside' : 'outside'}</small>
            {phase === 'ready' && <ArrowLeftRight aria-hidden="true" />}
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
              <MousePointerClick aria-hidden="true" />
              {railCount === 3 ? t('longHint') : t('guessHint')}
            </>
          ) : (
            <>
              <Info aria-hidden="true" />
              {t('eventHint')}
            </>
          )}
        </p>
      </div>
    </>
  )
}
