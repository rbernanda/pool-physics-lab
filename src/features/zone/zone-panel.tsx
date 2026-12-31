import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { CheckCircle2, Crosshair, Move, Target } from 'lucide-react'
import { W, add, type Result } from '@/physics/model'
import { i18n, useLocale, type Locale } from '@/shared/i18n'
import { diamondUnit, format } from '@/shared/format'
import { arrowSteps } from '@/shared/keyboard'
import { useLab, toggleZone, placeZone, adjustZone } from '@/state/lab-store'
import { evaluateZone, type Zone } from '@/domain/zone'
import './zone.css'

export function ZoneControls() {
  const { t } = useTranslation('zone')
  const locale = useLocale()
  const { zone, placing } = useLab(
    useShallow((s) => ({ zone: s.zone ?? s.multiStudio?.zone, placing: s.placing })),
  )
  return (
    <div className="zone-picker">
      <div className="spread">
        <button type="button" role="switch" aria-checked={!!zone} onClick={toggleZone}>
          <Target aria-hidden="true" />
          {t('title')}
          <i aria-hidden="true" />
        </button>
        {zone && (
          <button
            type="button"
            className="move-target"
            aria-pressed={placing}
            aria-describedby="zone-key"
            onClick={() => placeZone(!placing)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') placeZone(false)
              if (arrowSteps[e.key]) {
                e.preventDefault()
                adjustZone(add(zone.center, arrowSteps[e.key], e.shiftKey ? 0.001 : 0.01))
              }
            }}
          >
            <Move aria-hidden="true" />
            {placing ? t('cancel') : t('move')}
          </button>
        )}
      </div>
      {zone && (
        <>
          <div className="spread sizes" role="group" aria-label={t('radius')}>
            <span>{t('radius')}</span>
            {[8, 16, 24].map((cm) => (
              <button
                type="button"
                key={cm}
                aria-pressed={zone.radius === cm / 100}
                onClick={() => adjustZone(zone.center, cm / 100)}
              >
                {cm} cm
              </button>
            ))}
          </div>
          <p>{placing ? t('place') : t('aim')}</p>
          <span className="zone-description" id="zone-key" aria-live="polite">
            {t('instructions')} {t('center')} {format(zone.center.x * 100, 1, locale)} cm,{' '}
            {format(zone.center.y * 100, 1, locale)} cm.
          </span>
        </>
      )}
    </div>
  )
}

function difference(current: number, base: number, locale: Locale) {
  const delta = current - base
  if (Math.abs(delta) < 0.0005) return i18n.t('zone:same', { lng: locale })
  return (
    format(Math.abs(delta) * 100, 1, locale) +
    ' cm ' +
    i18n.t(delta < 0 ? 'zone:closer' : 'zone:farther', { lng: locale })
  )
}

export function ZoneFeedback({
  zone,
  shot,
  baseline,
}: {
  zone: Zone
  shot: Result
  baseline?: Result
}) {
  const { t } = useTranslation('zone')
  const locale = useLocale()
  const { distance, status } = evaluateZone(shot, zone)
  const previous = baseline && evaluateZone(baseline, zone)
  const success = status === 'success'
  return (
    <section className={'zone-result ' + (success ? 'hit' : '')}>
      <div className="spread">
        <b>
          {success ? <CheckCircle2 aria-hidden="true" /> : <Crosshair aria-hidden="true" />}
          {t(status)}
        </b>
        <span>
          {t('radius')} {Math.round(zone.radius * 100)} cm
        </span>
      </div>
      {distance !== undefined && (
        <>
          <div>
            {format(distance * 100, 1, locale)} cm {t('distance')} ·{' '}
            {format((4 * distance) / W, 2, locale)}{' '}
            {diamondUnit(Number(((4 * distance) / W).toFixed(2)), locale)}
          </div>
          {previous?.distance !== undefined && (
            <div className="ice">{difference(distance, previous.distance, locale)}</div>
          )}
        </>
      )}
    </section>
  )
}
