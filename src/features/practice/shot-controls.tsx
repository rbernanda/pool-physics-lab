import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { add, type Id, type Point } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { setupModel } from '@/domain/multi-setup'
import { format } from '@/shared/format'
import { useLocale } from '@/shared/i18n'
import { arrowSteps } from '@/shared/keyboard'
import { edit, editMultiStudio, type MultiStudioSession } from '@/state/lab-store'
import { TipPad } from './tip-pad'

export function ShotControls({
  setup,
  multiStudio,
}: {
  setup?: Setup
  multiStudio?: MultiStudioSession
}) {
  const { t } = useTranslation('practice')
  const locale = useLocale()
  const start = useRef(true)

  const angle = multiStudio ? multiStudio.shotInput.angle : setup!.angle
  const speed = multiStudio ? multiStudio.shotInput.speed : setup!.speed
  const tip: Point = multiStudio ? multiStudio.shotInput.tip : setup!.tip
  const slide = multiStudio ? setupModel(multiStudio.setup).slide : setup!.slide

  function applyRange(key: 'angle' | 'speed' | 'slide', raw: number) {
    if (multiStudio) {
      if (key === 'slide') editMultiStudio({ slide: raw }, start.current)
      else editMultiStudio({ shot: { [key]: raw } }, start.current)
    } else {
      edit({ [key]: raw }, start.current)
    }
    start.current = false
  }

  function range(
    key: 'angle' | 'speed' | 'slide',
    valueRaw: number,
    label: string,
    min: number,
    max: number,
    step: number,
    suffix: string,
    factor = 1,
  ) {
    const value = valueRaw * factor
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
          onChange={(e) => applyRange(key, +e.target.value / factor)}
        />
      </label>
    )
  }

  function nudge(id: Id, e: React.KeyboardEvent) {
    if (!setup || !arrowSteps[e.key]) return
    e.preventDefault()
    edit({ [id]: add(setup[id], arrowSteps[e.key], e.shiftKey ? 0.001 : 0.01) })
  }

  return (
    <section className="panel">
      {range('angle', angle, t('aim'), -180, 180, 0.1, '°', 180 / Math.PI)}
      {range('speed', speed, t('power'), 0.2, 5, 0.1, ' m/s')}
      {range('slide', slide, t('friction'), 0.1, 0.35, 0.01, '')}
      <div className="tip-section">
        <b>{t('tip')}</b>
        <TipPad
          tip={tip}
          onChange={
            multiStudio ? (nextTip) => editMultiStudio({ shot: { tip: nextTip } }) : undefined
          }
        />
      </div>
      {setup && (
        <details>
          <summary>
            {t('keyboard')} <ChevronDown aria-hidden="true" />
          </summary>
          <p>{t('keyHelp')}</p>
          <div className="row">
            {(['cue', 'object'] as const).map((id) => (
              <button type="button" key={id} onKeyDown={(e) => nudge(id, e)}>
                {t(id)}
              </button>
            ))}
          </div>
        </details>
      )}
    </section>
  )
}
