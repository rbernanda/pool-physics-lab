import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import {
  ArrowLeftRight,
  Bookmark,
  CheckCircle2,
  Crosshair,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { railEffect } from '@/physics/forces'
import type { Contact, Result } from '@/physics/model'
import { contacts } from '@/domain/scenarios'
import { setupModel } from '@/domain/multi-setup'
import { evaluateZone as evaluateMultiZone } from '@/domain/shape'
import { compareStudioRoutes } from '@/domain/studio'
import { diamondUnit, format, railName, spinName } from '@/shared/format'
import { i18n, useLocale, type Locale } from '@/shared/i18n'
import { compare, play, prepare, scrub, useLab } from '@/state/lab-store'
import { ZoneFeedback } from '@/features/zone/zone-panel'
import { RouteCompareCard } from './route-compare'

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
  if (effect === 'neutral') return i18n.t('practice:neutral', { lng: locale })
  const side = first.before.cue.w.z > 0 ? 'right' : 'left'
  const explanation = i18n.t('practice:farRebound', {
    lng: locale,
    rail: railName('far', locale).toLowerCase(),
    spin: i18n.t(`practice:farSpin.${side}`, { lng: locale }),
    effect,
  })
  return explanation + ' ' + i18n.t(`practice:${effect}`, { lng: locale })
}

export function PracticeResult() {
  const { t } = useTranslation(['practice', 'zone'])
  const locale = useLocale()
  const { shot, baseline, setup, multiStudio, phase, zone } = useLab(
    useShallow((s) => ({
      shot: s.shot,
      baseline: s.baseline,
      setup: s.setup,
      multiStudio: s.multiStudio,
      phase: s.phase,
      zone: s.zone,
    })),
  )

  if (multiStudio?.outcome) {
    const out = multiStudio.outcome
    const m = setupModel(multiStudio.setup)
    const cueEnd = out.nextSetup.balls.find((b) => b.role === 'cue')?.p
    const multiZoneEval =
      multiStudio.zone && cueEnd
        ? evaluateMultiZone(cueEnd, multiStudio.zone.center, multiStudio.zone.radius, m)
        : undefined
    const comparison = multiStudio.routeA
      ? compareStudioRoutes(multiStudio.setup, multiStudio.routeA.outcome, out, multiStudio.zone)
      : undefined
    const pottedText = out.potted.length
      ? t('practice:multiPotted', { balls: out.potted.map((p) => p.id).join(', ') })
      : t('practice:multiNoPot')
    const headline = [
      out.status !== 'rest' ? t('practice:incomplete') : '',
      pottedText,
      out.scratched ? t('practice:scratch') : '',
    ]
      .filter(Boolean)
      .join(' ')

    return (
      <div className="results" aria-live="polite">
        <b>{headline}</b>
        {multiZoneEval && multiStudio.zone && (
          <section className={`zone-result ${multiZoneEval.inside ? 'hit' : ''}`}>
            <div className="spread">
              <b>
                {multiZoneEval.inside ? (
                  <CheckCircle2 aria-hidden="true" />
                ) : (
                  <Crosshair aria-hidden="true" />
                )}
                {multiZoneEval.inside ? t('practice:cueInZone') : t('practice:cueOutZone')}
              </b>
              <span>
                {t('zone:radius')} {Math.round(multiStudio.zone.radius * 100)} cm
              </span>
            </div>
            <div>
              {format(multiZoneEval.distanceMeters * 100, 1, locale)} cm {t('zone:distance')} ·{' '}
              {format(multiZoneEval.distanceDiamonds, 2, locale)}{' '}
              {diamondUnit(Number(multiZoneEval.distanceDiamonds.toFixed(2)), locale)}
            </div>
          </section>
        )}
        <p>
          {t('practice:initial')} ·{' '}
          {multiStudio.shotInput.tip.x === 0
            ? t('practice:noSide')
            : multiStudio.shotInput.tip.x > 0
              ? t('practice:right')
              : t('practice:left')}{' '}
          · {format(multiStudio.shotInput.speed, 1, locale)} m/s
        </p>
        {comparison && <RouteCompareCard comparison={comparison} />}
        <div className="row">
          <button
            type="button"
            onClick={() => {
              scrub(0)
              play()
            }}
          >
            <RotateCcw aria-hidden="true" />
            {t('practice:replay')}
          </button>
          <button type="button" className="primary" onClick={() => prepare(true)}>
            <Bookmark aria-hidden="true" />
            {multiStudio.routeA ? t('practice:updateRouteA') : t('practice:pinRouteA')}
          </button>
          <button type="button" onClick={() => prepare()}>
            <SlidersHorizontal aria-hidden="true" />
            {t('practice:edit')}
          </button>
        </div>
      </div>
    )
  }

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
          {t('practice:initial')} ·{' '}
          {setup.tip.x === 0
            ? t('practice:noSide')
            : setup.tip.x > 0
              ? t('practice:right')
              : t('practice:left')}{' '}
          · {format(setup.speed, 1, locale)} m/s
        </p>
      )}
      {baseline && (
        <p className="compare-note ice">
          {t('practice:baseline')} · {outcome(baseline, locale)}{' '}
          {baseline.frames[0].cue.w.z !== 0 &&
            spinName(baseline.frames[0].cue.w.z > 0 ? 'right' : 'left', locale) + '.'}
        </p>
      )}
      {!setup && first && <p>{farRebound(first, locale)}</p>}
      <div className="row">
        <button
          type="button"
          onClick={() => {
            scrub(0)
            play()
          }}
        >
          <RotateCcw aria-hidden="true" />
          {t('practice:replay')}
        </button>
        <button
          type="button"
          disabled={disabled || setup?.tip.x === 0}
          className="primary"
          onClick={compare}
        >
          <ArrowLeftRight aria-hidden="true" />
          {t('practice:compare')}
        </button>
      </div>
      {setup?.tip.x === 0 && <small>{t('practice:selectSpin')}</small>}
      {setup && (
        <div className="row">
          <button type="button" onClick={() => prepare(true)}>
            <Bookmark aria-hidden="true" />
            {t('practice:save')}
          </button>
          <button type="button" onClick={() => prepare()}>
            <SlidersHorizontal aria-hidden="true" />
            {t('practice:edit')}
          </button>
        </div>
      )}
    </div>
  )
}
