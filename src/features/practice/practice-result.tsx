import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { ArrowLeftRight, Bookmark, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { railEffect } from '@/physics/forces'
import type { Contact, Result } from '@/physics/model'
import { contacts } from '@/domain/scenarios'
import { format, railName, spinName } from '@/shared/format'
import { i18n, useLocale, type Locale } from '@/shared/i18n'
import { compare, play, prepare, scrub, useLab } from '@/state/lab-store'
import { ZoneFeedback } from '@/features/zone/zone-panel'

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
  const { t } = useTranslation('practice')
  const locale = useLocale()
  const { shot, baseline, setup, phase, zone } = useLab(
    useShallow((s) => ({
      shot: s.shot,
      baseline: s.baseline,
      setup: s.setup,
      phase: s.phase,
      zone: s.zone,
    })),
  )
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
        <p className="compare-note ice">
          {t('baseline')} · {outcome(baseline, locale)}{' '}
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
          {t('replay')}
        </button>
        <button
          type="button"
          disabled={disabled || setup?.tip.x === 0}
          className="primary"
          onClick={compare}
        >
          <ArrowLeftRight aria-hidden="true" />
          {t('compare')}
        </button>
      </div>
      {setup?.tip.x === 0 && <small>{t('selectSpin')}</small>}
      {setup && (
        <div className="row">
          <button type="button" onClick={() => prepare(true)}>
            <Bookmark aria-hidden="true" />
            {t('save')}
          </button>
          <button type="button" onClick={() => prepare()}>
            <SlidersHorizontal aria-hidden="true" />
            {t('edit')}
          </button>
        </div>
      )}
    </div>
  )
}
