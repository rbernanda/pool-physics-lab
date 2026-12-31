import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  Crosshair,
  Hand,
  Lightbulb,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react'
import { vec } from '@/physics/model'
import { clock } from '@/domain/playback'
import { setupModel, speedBand, toDiamonds } from '@/domain/multi-setup'
import { aimWindowForStep, drillById } from '@/domain/curriculum'
import { drillStatus, recommendedNextDrill } from '@/domain/curriculum-progress'
import { slideToRollPoints } from '@/domain/cut-geometry'
import { activeStep } from '@/state/curriculum-session'
import {
  advanceCurriculumStep,
  changeSpeed,
  dropCurriculumPrediction,
  editCurriculumShot,
  nudgeCurriculumCue,
  nudgeCurriculumPrediction,
  openCurriculumDrill,
  openDebug,
  pause,
  play,
  restartCurriculumDrill,
  retryCurriculumStep,
  revealCurriculumHint,
  scrub,
  setCurriculumBihMode,
  toggleCurriculumMirror,
  useLab,
} from '@/state/lab-store'
import { format, railName } from '@/shared/format'
import { useLocale } from '@/shared/i18n'
import { TipPad } from '@/features/practice/tip-pad'
import { ContactReadout } from './contact-readout'

function StrikeMark() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="10" cy="10" r="2.2" fill="currentColor" />
    </svg>
  )
}

function MultiTimeline() {
  const { t } = useTranslation(['playback', 'debug', 'curriculum'])
  const locale = useLocale()
  const { phase, speed, outcome, setup, inspect, revealed, debugEnabled } = useLab(
    useShallow((s) => ({
      phase: s.phase,
      speed: s.speed,
      outcome: s.curriculumSession?.lastOutcome,
      setup: s.curriculumSession?.currentSetup,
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

  if (!outcome || !setup) return null
  const result = outcome.result
  const hasTransitions = revealed && slideToRollPoints(result, setupModel(setup)).length > 0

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
        {result.events.map(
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
        )}
      </div>
      {hasTransitions && (
        <p className="slide-roll-note">
          <span className="s2r-mark" aria-hidden="true" />
          {t('curriculum:readout.slideToRollKey')}
        </p>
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

export function MultiDrillPanel() {
  const { t } = useTranslation(['curriculum', 'practice'])
  const locale = useLocale()
  const { session, phase, revealed, curriculumRecords, attempts } = useLab(
    useShallow((s) => ({
      session: s.curriculumSession,
      phase: s.phase,
      revealed: s.revealed,
      curriculumRecords: s.curriculumRecords,
      attempts: s.attempts,
    })),
  )

  if (!session) return null
  const step = activeStep(session)
  const ready = phase === 'ready'
  const isPredictCloth = session.drill.kind === 'predict-cloth'
  const totalSteps = session.drill.steps.length
  const hasMoreSteps = session.stepIndex < totalSteps - 1
  const drillDef = drillById(session.drillId)!
  const status = drillStatus(drillDef, curriculumRecords, attempts)
  const record = curriculumRecords[session.drillId]
  const otherSideDone = session.mirrored ? record?.originalPassedClean : record?.mirrorPassedClean
  const nextRecommended = recommendedNextDrill(curriculumRecords, attempts)

  const aimWin = aimWindowForStep(step, session.currentSetup)
  const angleDeg = (session.shotInput.angle * 180) / Math.PI
  const speedReading = format(session.shotInput.speed, 1, locale) + ' m/s'
  const bandLabel = t(`curriculum:realTable.speedBands.${speedBand(session.shotInput.speed)}`)
  const verticalPresets = [
    { key: 'draw', y: -0.38 },
    { key: 'stop', y: -0.2 },
    { key: 'center', y: 0 },
    { key: 'follow', y: 0.25 },
  ] as const

  const m = setupModel(session.currentSetup)
  const predictedDiamonds = session.predictedPoint ? toDiamonds(session.predictedPoint, m) : null
  const cueBall = session.currentSetup.balls.find((b) => b.role === 'cue')
  const cueDiamonds = cueBall ? toDiamonds(cueBall.p, m) : null
  const showShotPanel =
    !isPredictCloth &&
    (step.aimMode !== 'locked' ||
      step.tipMode !== 'locked' ||
      step.requiredCueRails ||
      step.requiredCueRailsBeforeHit ||
      step.requiredObjectRails ||
      step.ballInHand ||
      step.zone ||
      step.nextShape)

  function failureExplanation() {
    const ev = session?.lastEval
    if (!ev || ev.passed) return ''
    if (ev.failureCode === 'bad-shape' && ev.shape?.reasons.length) {
      const firstReason = ev.shape.reasons[0]
      return t(`curriculum:shapeReasons.${firstReason}`, {
        cut: format(ev.shape.cutDeg, 1, locale),
      })
    }
    if (ev.failureCode === 'outside-zone' && ev.zone) {
      return t('curriculum:failures.outside-zone', {
        cm: format(ev.zone.distanceMeters * 100, 1, locale),
      })
    }
    if (ev.failureCode === 'prediction-far' && ev.prediction) {
      return t('curriculum:failures.prediction-far', {
        cm: format(ev.prediction.distanceMeters * 100, 1, locale),
        diamonds: format(ev.prediction.distanceDiamonds, 2, locale),
      })
    }
    return t(`curriculum:failures.${ev.failureCode ?? 'unfinished'}`)
  }

  return (
    <div className="controls">
      <ContactReadout session={session} revealed={revealed} />

      {ready ? (
        <>
          <button
            type="button"
            className="primary"
            disabled={isPredictCloth && !session.predictedPoint}
            onClick={play}
          >
            <StrikeMark />
            {t('curriculum:shoot')}
          </button>

          {session.hintRevealed ? (
            <div className="drill-hint-box" role="note">
              <Lightbulb aria-hidden="true" />
              <p>{t(`curriculum:${step.hintKey}`)}</p>
            </div>
          ) : (
            <button type="button" className="hint-trigger" onClick={revealCurriculumHint}>
              <Lightbulb aria-hidden="true" />
              {t('curriculum:showHint')}
            </button>
          )}

          {isPredictCloth && (
            <section
              className="panel predict-cloth-panel"
              aria-label={t('curriculum:predictCloth.label')}
            >
              <div className="spread">
                <b>{t('curriculum:predictCloth.heading')}</b>
                {predictedDiamonds && (
                  <span className="predict-coords">
                    {t('curriculum:realTable.coord', {
                      x: format(predictedDiamonds.x, 1, locale),
                      y: format(predictedDiamonds.y, 1, locale),
                    })}
                  </span>
                )}
              </div>
              <p className="predict-help">
                {session.predictedPoint
                  ? t('curriculum:predictCloth.placedHelp')
                  : t('curriculum:predictCloth.emptyHelp')}
              </p>
              <div className="row predict-actions">
                {!session.predictedPoint && (
                  <button type="button" onClick={dropCurriculumPrediction}>
                    <Crosshair aria-hidden="true" />
                    {t('curriculum:predictCloth.dropMarker')}
                  </button>
                )}
                {session.predictedPoint && (
                  <div
                    className="nudge-pad"
                    role="group"
                    aria-label={t('curriculum:predictCloth.nudgeGroup')}
                  >
                    <button
                      type="button"
                      aria-label={t('curriculum:predictCloth.nudgeLeft')}
                      onClick={() => nudgeCurriculumPrediction(vec(-0.05, 0))}
                    >
                      <ArrowLeft aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('curriculum:predictCloth.nudgeUp')}
                      onClick={() => nudgeCurriculumPrediction(vec(0, 0.05))}
                    >
                      <ArrowUp aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('curriculum:predictCloth.nudgeDown')}
                      onClick={() => nudgeCurriculumPrediction(vec(0, -0.05))}
                    >
                      <ArrowDown aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('curriculum:predictCloth.nudgeRight')}
                      onClick={() => nudgeCurriculumPrediction(vec(0.05, 0))}
                    >
                      <ArrowRight aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {step.ballInHand && (
            <section className="panel bih-panel" aria-label={t('curriculum:bih.label')}>
              <div className="spread">
                <b>{t('curriculum:bih.heading')}</b>
                {cueDiamonds && (
                  <span className="bih-coords">
                    {t('curriculum:realTable.coord', {
                      x: format(cueDiamonds.x, 1, locale),
                      y: format(cueDiamonds.y, 1, locale),
                    })}
                  </span>
                )}
              </div>
              <div
                className="bih-mode-group"
                role="group"
                aria-label={t('curriculum:bih.modeGroup')}
              >
                <button
                  type="button"
                  aria-pressed={session.bihMode === 'place'}
                  onClick={() => setCurriculumBihMode('place')}
                >
                  <Hand aria-hidden="true" />
                  <span>{t('curriculum:bih.placeCue')}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={session.bihMode === 'aim'}
                  onClick={() => setCurriculumBihMode('aim')}
                >
                  <Crosshair aria-hidden="true" />
                  <span>{t('curriculum:bih.aimShot')}</span>
                </button>
              </div>
              <p className="bih-help">
                {session.bihMode === 'place'
                  ? t('curriculum:bih.placeHelp')
                  : t('curriculum:bih.aimHelp')}
              </p>
              {session.bihMode === 'place' && (
                <div className="nudge-pad" role="group" aria-label={t('curriculum:bih.nudgeGroup')}>
                  <button
                    type="button"
                    aria-label={t('curriculum:bih.nudgeLeft')}
                    onClick={() => nudgeCurriculumCue(vec(-0.04, 0))}
                  >
                    <ArrowLeft aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('curriculum:bih.nudgeUp')}
                    onClick={() => nudgeCurriculumCue(vec(0, 0.04))}
                  >
                    <ArrowUp aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('curriculum:bih.nudgeDown')}
                    onClick={() => nudgeCurriculumCue(vec(0, -0.04))}
                  >
                    <ArrowDown aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('curriculum:bih.nudgeRight')}
                    onClick={() => nudgeCurriculumCue(vec(0.04, 0))}
                  >
                    <ArrowRight aria-hidden="true" />
                  </button>
                </div>
              )}
            </section>
          )}

          {showShotPanel && (
            <section className="panel drill-controls-panel">
              {step.aimMode !== 'locked' && (
                <div className="aim-control">
                  <span className="spread">
                    <span>{t('practice:aim')}</span>
                    <b>{format(angleDeg, 1, locale)}°</b>
                  </span>
                  <div className="aim-row">
                    <button
                      type="button"
                      aria-label={t('curriculum:nudgeLeft')}
                      onClick={() =>
                        editCurriculumShot({
                          angle: (Math.max(aimWin.minDeg, angleDeg - 0.1) * Math.PI) / 180,
                        })
                      }
                    >
                      <Minus aria-hidden="true" />
                    </button>
                    <input
                      type="range"
                      aria-label={t('practice:aim')}
                      aria-valuetext={`${format(angleDeg, 1, locale)}°`}
                      min={aimWin.minDeg}
                      max={aimWin.maxDeg}
                      step={0.1}
                      value={Math.max(aimWin.minDeg, Math.min(aimWin.maxDeg, angleDeg))}
                      onChange={(e) =>
                        editCurriculumShot({ angle: (+e.target.value * Math.PI) / 180 })
                      }
                    />
                    <button
                      type="button"
                      aria-label={t('curriculum:nudgeRight')}
                      onClick={() =>
                        editCurriculumShot({
                          angle: (Math.min(aimWin.maxDeg, angleDeg + 0.1) * Math.PI) / 180,
                        })
                      }
                    >
                      <Plus aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              <label>
                <span className="spread">
                  <span>{t('practice:power')}</span>
                  <b>
                    {speedReading} · {bandLabel}
                  </b>
                </span>
                <input
                  type="range"
                  aria-label={t('practice:power')}
                  aria-valuetext={speedReading}
                  min={0.5}
                  max={4.5}
                  step={0.1}
                  value={session.shotInput.speed}
                  onChange={(e) => editCurriculumShot({ speed: +e.target.value })}
                />
              </label>

              {step.tipMode === 'vertical' && (
                <div className="vertical-tip">
                  <label>
                    <span className="spread">
                      <span>{t('curriculum:verticalTip')}</span>
                      <b>{format(session.shotInput.tip.y, 2, locale)} R</b>
                    </span>
                    <input
                      type="range"
                      aria-label={t('curriculum:verticalTip')}
                      aria-valuetext={`${format(session.shotInput.tip.y, 2, locale)} R`}
                      min={-0.5}
                      max={0.5}
                      step={0.05}
                      value={session.shotInput.tip.y}
                      onChange={(e) => editCurriculumShot({ tip: vec(0, +e.target.value) })}
                    />
                  </label>
                  <div className="tip-preset-row">
                    {verticalPresets.map((preset) => (
                      <button
                        type="button"
                        key={preset.key}
                        aria-pressed={Math.abs(session.shotInput.tip.y - preset.y) < 0.03}
                        onClick={() => editCurriculumShot({ tip: vec(0, preset.y) })}
                      >
                        {t(`curriculum:tipPresets.${preset.key}`)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step.tipMode === 'full' && (
                <div className="tip-section">
                  <b>{t('practice:tip')}</b>
                  <TipPad
                    tip={session.shotInput.tip}
                    onChange={(tip) => editCurriculumShot({ tip })}
                  />
                </div>
              )}
            </section>
          )}
        </>
      ) : (
        <>
          {revealed && session.lastEval && (
            <section
              className={session.lastEval.passed ? 'results drill-pass' : 'results drill-fail'}
              aria-live="polite"
            >
              <div className="spread">
                <b>
                  {session.lastEval.passed
                    ? hasMoreSteps
                      ? t('curriculum:stepPassed', { step: session.stepIndex + 1 })
                      : session.runClean
                        ? status === 'mastered'
                          ? t('curriculum:drillMastered')
                          : t('curriculum:drillPassedClean')
                        : t('curriculum:drillPassedPracticed')
                    : t('curriculum:shotMissed')}
                </b>
                {session.lastEval.zone && (
                  <strong className={session.lastEval.zone.inside ? 'chosen' : ''}>
                    {format(session.lastEval.zone.distanceMeters * 100, 1, locale)} cm
                  </strong>
                )}
                {session.lastEval.prediction && (
                  <strong className={session.lastEval.prediction.inside ? 'chosen' : ''}>
                    {format(session.lastEval.prediction.distanceMeters * 100, 1, locale)} cm ·{' '}
                    {format(session.lastEval.prediction.distanceDiamonds, 2, locale)} d
                  </strong>
                )}
                {session.lastEval.shape && (
                  <strong className={session.lastEval.shape.passed ? 'chosen' : ''}>
                    {format(session.lastEval.shape.cutDeg, 1, locale)}°
                  </strong>
                )}
              </div>

              <p>
                {session.lastEval.passed
                  ? hasMoreSteps
                    ? t('curriculum:readyForNextShot', { next: session.stepIndex + 2 })
                    : session.runClean
                      ? t('curriculum:cleanPassNote')
                      : t('curriculum:assistedPassNote')
                  : failureExplanation()}
              </p>

              <div className="row drill-result-actions">
                {session.lastEval.passed && hasMoreSteps && (
                  <button type="button" className="primary" onClick={advanceCurriculumStep}>
                    {t('curriculum:nextShot', { next: session.stepIndex + 2 })}
                    <ChevronRight aria-hidden="true" />
                  </button>
                )}

                {!session.lastEval.passed && (
                  <>
                    <button type="button" className="primary" onClick={retryCurriculumStep}>
                      <RotateCcw aria-hidden="true" />
                      {t('curriculum:retryShot')}
                    </button>
                    {(session.stepIndex > 0 || session.retriedInRun || session.usedHintInRun) && (
                      <button type="button" onClick={restartCurriculumDrill}>
                        {t('curriculum:restartClean')}
                      </button>
                    )}
                  </>
                )}

                {session.lastEval.passed && !hasMoreSteps && (
                  <>
                    {!session.runClean && (
                      <button type="button" className="primary" onClick={restartCurriculumDrill}>
                        <RotateCcw aria-hidden="true" />
                        {t('curriculum:restartClean')}
                      </button>
                    )}
                    {session.drill.mirrorable && !otherSideDone && (
                      <button
                        type="button"
                        className={session.runClean ? 'primary' : ''}
                        onClick={toggleCurriculumMirror}
                      >
                        <ArrowLeftRight aria-hidden="true" />
                        {t('curriculum:tryMirrored')}
                      </button>
                    )}
                    {nextRecommended !== session.drillId && (
                      <button
                        type="button"
                        className={session.runClean && otherSideDone ? 'primary' : ''}
                        onClick={() => openCurriculumDrill(nextRecommended, false)}
                      >
                        {t('curriculum:nextDrill')}
                        <ChevronRight aria-hidden="true" />
                      </button>
                    )}
                    <button type="button" onClick={restartCurriculumDrill}>
                      <RotateCcw aria-hidden="true" />
                      {t('curriculum:replayDrill')}
                    </button>
                  </>
                )}
              </div>
            </section>
          )}
          <MultiTimeline />
        </>
      )}
    </div>
  )
}
