import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { multiGhostContact, predictCueContactState } from '@/domain/cut-geometry'
import { activeStep, type CurriculumSession } from '@/state/curriculum-session'
import { format } from '@/shared/format'
import { useLocale } from '@/shared/i18n'

export function ContactReadout({
  session,
  revealed,
}: {
  session: CurriculumSession
  revealed: boolean
}) {
  const { t } = useTranslation('curriculum')
  const locale = useLocale()
  const step = activeStep(session)

  const preview = useMemo(
    () => predictCueContactState(session.currentSetup, session.shotInput, step.targetBall),
    [session.currentSetup, session.shotInput, step.targetBall],
  )

  const revealedContact = useMemo(() => {
    if (!revealed || !session.lastOutcome) return undefined
    return multiGhostContact(session.currentSetup, session.shotInput, session.lastOutcome).contact
  }, [revealed, session.currentSetup, session.shotInput, session.lastOutcome])

  if (!step.targetBall || step.requiredCueRailsBeforeHit?.length) return null

  const showOverlap =
    (step.aimMode !== 'locked' && (session.hintRevealed || revealed)) ||
    (session.drill.kind === 'predict-cloth' && (session.hintRevealed || revealed))
  const showArrival =
    step.tipMode !== 'locked' ||
    session.drill.kind === 'predict-cloth' ||
    session.hintRevealed ||
    revealed
  const showThrow =
    revealed &&
    revealedContact !== undefined &&
    (step.guideOverlay === 'throw' || Math.abs(revealedContact.throwDeg) >= 0.05)

  if (!showOverlap && !showArrival && !showThrow) return null

  const cueShift = (preview.signedOverlapOffset ?? 0) * 22
  const throwAbs = revealedContact ? format(Math.abs(revealedContact.throwDeg), 2, locale) : '0'
  const throwDir =
    revealedContact && Math.abs(revealedContact.throwDeg) >= 0.05
      ? t(revealedContact.throwDeg > 0 ? 'readout.throwLeft' : 'readout.throwRight')
      : t('readout.throwNone')

  return (
    <section className="contact-readout" aria-label={t('readout.label')}>
      {showOverlap && (
        <div className="readout-overlap">
          <svg viewBox="0 0 76 36" width="76" height="36" aria-hidden="true">
            <circle cx="38" cy="18" r="11.5" fill="#f0b81d" stroke="#181c1a" strokeWidth="1.2" />
            <circle cx="38" cy="18" r="5.2" fill="#fffbf0" />
            {preview.hitsTarget && (
              <circle
                cx={38 + cueShift}
                cy="18"
                r="11.5"
                fill="#ffffffc8"
                stroke="#181c1a"
                strokeWidth="1.4"
              />
            )}
          </svg>
          <div className="readout-text">
            <span>{t('readout.cutThickness')}</span>
            <b>
              {preview.hitsTarget && preview.fraction && preview.cutDeg !== undefined
                ? `${t(`fractions.${preview.fraction}`)} · ${format(preview.cutDeg, 1, locale)}°`
                : t('readout.missAim')}
            </b>
          </div>
        </div>
      )}

      {showArrival && (
        <div className="readout-arrival">
          <span>{t('readout.atContact')}</span>
          <strong className={`arrival-pill ${preview.arrivalRoll ?? 'none'}`}>
            {!preview.hitsTarget
              ? t('readout.noContact')
              : !preview.reachesTarget
                ? t('readout.shortOfBall')
                : t(`readout.arrival.${preview.arrivalRoll ?? 'follow'}`)}
          </strong>
        </div>
      )}

      {showThrow && revealedContact && (
        <div className="readout-throw">
          <span>{t('readout.throwLabel')}</span>
          <strong className="throw-pill">
            {Math.abs(revealedContact.throwDeg) >= 0.05
              ? t('readout.throwValue', { angle: throwAbs, dir: throwDir })
              : throwDir}
          </strong>
        </div>
      )}
    </section>
  )
}
