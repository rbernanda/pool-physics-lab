import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { CircleDashed } from 'lucide-react'
import { cutFractionId } from '@/domain/cut-geometry'
import { useLab, toggleGuide } from '@/state/lab-store'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import './guide.css'

export function GhostToggle() {
  const enabled = useLab((s) => !!s.guide || !!s.multiStudio?.guide)
  return (
    <button type="button" className="ghost-toggle" aria-pressed={enabled} onClick={toggleGuide}>
      <CircleDashed aria-hidden="true" />
      Ghost Ball
    </button>
  )
}

export function GhostGuide() {
  const { t } = useTranslation('ghost')
  const locale = useLocale()
  const { guide, multiStudio, revealed } = useLab(
    useShallow((s) => ({
      guide: s.guide,
      multiStudio: s.multiStudio,
      revealed: s.revealed,
    })),
  )

  if (multiStudio) {
    if (!multiStudio.guide) return null
    const data = multiStudio.guideData
    const hit = data?.contact
    if (!hit) {
      return (
        <aside className="ghost-note">
          {data?.outcome.status === 'rest' ? t('miss') : t('unknown')}
        </aside>
      )
    }
    const angle = format(Math.abs(hit.throwDeg), 2, locale)
    const direction = hit.throwDeg > 0 ? t('left') : t('right')
    const shift = t('throwShift', { angle, direction })
    const fraction = t(`fractions.${hit.fraction}`)
    return (
      <aside className="ghost-note" aria-label="Ghost Ball">
        <div className="spread">
          <b>{hit.full ? t('full') : `Cut ${format(hit.cutDeg, 1, locale)}° · ${fraction}`}</b>
          {hit.railFirst && <span>{t('first')}</span>}
          <span>{hit.arrivalRoll}</span>
        </div>
        <div className="guide-key">
          <span>{t('centers')}</span>
          <span>{t('tangent')} · 90°</span>
          {!hit.full && <span>{t('follow30')}</span>}
        </div>
        <p>
          {hit.full && t('noCut')} {(!hit.full || hit.arrivalRoll !== 'stun') && t(hit.arrivalRoll)}
          {revealed && Math.abs(hit.throwDeg) >= 0.05 && ' ' + shift}
        </p>
      </aside>
    )
  }

  if (!guide) return null
  const hit = guide.contact
  if (!hit)
    return (
      <aside className="ghost-note">
        {guide.shot.status === 'rest' ? t('miss') : t('unknown')}
      </aside>
    )
  const angle = format(Math.abs(hit.throwDeg), 2, locale)
  const direction = hit.throwDeg > 0 ? t('left') : t('right')
  const shift = t('throwShift', { angle, direction })
  const fraction = t(`fractions.${cutFractionId(hit.cutDeg)}`)
  return (
    <aside className="ghost-note" aria-label="Ghost Ball">
      <div className="spread">
        <b>{hit.full ? t('full') : `Cut ${format(hit.cutDeg, 1, locale)}° · ${fraction}`}</b>
        {hit.railFirst && <span>{t('first')}</span>}
        <span>{hit.roll}</span>
      </div>
      <div className="guide-key">
        <span>{t('centers')}</span>
        <span>{t('tangent')} · 90°</span>
        {!hit.full && <span>{t('follow30')}</span>}
      </div>
      <p>
        {hit.full && t('noCut')} {(!hit.full || hit.roll !== 'stun') && t(hit.roll)}
        {revealed && Math.abs(hit.throwDeg) >= 0.005 && ' ' + shift}
      </p>
    </aside>
  )
}
