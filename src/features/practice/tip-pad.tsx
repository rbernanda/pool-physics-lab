import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowUp, CircleDot } from 'lucide-react'
import { add, vec, type Point } from '@/physics/model'
import { tipPoint } from '@/domain/practice'
import { format } from '@/shared/format'
import { useLocale } from '@/shared/i18n'
import { arrowSteps } from '@/shared/keyboard'
import { edit } from '@/state/lab-store'

const rotations = [-45, 0, 45, -90, 0, 90, -135, 180, 135]

export function TipPad({
  tip,
  onChange,
}: {
  tip: Point
  onChange?: (tip: Point, start: boolean) => void
}) {
  const { t } = useTranslation('practice')
  const locale = useLocale()
  const tips = t('tips', { returnObjects: true })
  const start = useRef(false)
  const update = (value: Point, isStart = true) => {
    if (onChange) onChange(value, isStart)
    else edit({ tip: value }, isStart)
  }

  function point(e: React.PointerEvent<HTMLDivElement>) {
    if (e.type === 'pointerdown') {
      start.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const b = e.currentTarget.getBoundingClientRect()
    const value = tipPoint(
      vec((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height),
    )
    update(value, start.current)
    start.current = false
  }

  return (
    <div className="tip-control">
      <div className="tip-ball-col">
        <div
          className="sphere"
          tabIndex={0}
          role="group"
          aria-label={t('tipKeys')}
          onPointerDown={point}
          onPointerMove={point}
          onKeyDown={(e) => {
            if (arrowSteps[e.key]) {
              e.preventDefault()
              update(tipPoint(add(tip, arrowSteps[e.key], 0.025)))
            }
          }}
        >
          <i style={{ left: (tip.x + 1) * 50 + '%', top: (1 - tip.y) * 50 + '%' }} />
        </div>
        <small>
          {format(tip.x, 2, locale)} · {format(tip.y, 2, locale)} R
        </small>
      </div>
      <div className="tip-grid">
        {tips.map((name, i) => (
          <button
            type="button"
            key={i}
            aria-label={name}
            title={name}
            onClick={() =>
              update(tipPoint(vec(((i % 3) - 1) * 0.36, (1 - Math.floor(i / 3)) * 0.36)))
            }
          >
            {i === 4 ? (
              <CircleDot aria-hidden="true" />
            ) : (
              <ArrowUp
                aria-hidden="true"
                style={{ transform: 'rotate(' + rotations[i] + 'deg)' }}
              />
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
