import { useTranslation } from 'react-i18next'
import { useLocale } from '@/shared/i18n'
import { format, signed } from '@/shared/format'
import { withinUncertainty, type Comparison, type Reading } from './analysis'
import { contactLabel } from './labels'

export const scalarFields = ['entrySpeed', 'entryAngle', 'spinZ', 'exitAngle'] as const

export function useScalarUnits(ball: boolean) {
  const { t } = useTranslation('validation')
  return {
    entrySpeed: t('entrySpeed') + ' (m/s)',
    entryAngle: t('entryAngle') + ' (°)',
    spinZ: t('spinZ') + ' (RPM)',
    exitAngle: (ball ? t('throw') : t('rebound')) + ' (°)',
  }
}

/** Center on the measurement; invert Y for SVG coordinates and scale to radial uncertainty. */
function PositionDetail({ dx, dy, radius }: { dx: number; dy: number; radius: number }) {
  const scale = 22 / Math.max(radius, Math.hypot(dx, dy))
  const cx = -dx * scale
  const cy = dy * scale
  return (
    <svg className="position-detail" aria-hidden="true" viewBox="-28 -28 56 56">
      <circle r={radius * scale} fill="#67eeff18" stroke="#67eeff" strokeWidth="1.2" />
      <path d={`M0 0L${cx} ${cy}`} stroke="#f8ffff" strokeDasharray="2 2" />
      <circle cx={cx} cy={cy} r="4" stroke="#bdf75d" fill="#14200a" strokeWidth="1.8" />
      <path d="M-7 0H7 M0 -7V7" stroke="#67eeff" strokeWidth="1.6" />
    </svg>
  )
}

export function ReadingsTable({
  observed,
  model,
  error,
  radius,
}: {
  observed: Reading
  model: Reading
  error: Comparison
  radius: number
}) {
  const { t } = useTranslation('validation')
  const locale = useLocale()
  const units = useScalarUnits(observed.key === 'ball')
  const number = (n?: number, delta = false) =>
    n === undefined ? '–' : (delta ? signed : format)(n, 2, locale)
  const name = ({ key }: Reading) =>
    !key ? '–' : key === 'rest' || key === 'pocket' ? t(key) : contactLabel(key, locale)
  const distance = error.distanceCm
  const inside = distance !== undefined && withinUncertainty(distance, radius)
  const match = error.status === 'match'
  const outcome = match && typeof error.marker === 'number' ? t('sameContact') : t(error.status)

  return (
    <>
      <div
        className={
          'trial-outcome' + (inside || (match && distance === undefined) ? '' : ' caution')
        }
      >
        {distance === undefined ? (
          <b>{outcome}</b>
        ) : (
          <>
            <PositionDetail dx={error.dxCm!} dy={error.dyCm!} radius={radius} />
            <div>
              <strong>{number(distance)} cm</strong>
              <b>{inside ? t('inside') : t('outside')}</b>
            </div>
            <span>± {number(radius)} cm</span>
          </>
        )}
      </div>
      {!match && <p>{t('mismatchHint')}</p>}
      <table>
        <thead>
          <tr>
            <th>{t('field')}</th>
            <th className="ice">{t('measured')}</th>
            <th className="chosen">{t('model')}</th>
            <th>{t('error')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{typeof error.marker === 'number' ? t('event') : t('rests')}</th>
            <td>{name(observed)}</td>
            <td>{name(model)}</td>
            <td>–</td>
          </tr>
          {(observed.position || model.position) &&
            (['x', 'y'] as const).map((axis) => (
              <tr key={axis}>
                <th scope="row">{axis.toUpperCase()} (cm)</th>
                <td>{number(observed.position && observed.position[axis] * 100)}</td>
                <td>{number(model.position && model.position[axis] * 100)}</td>
                <td>{number(axis === 'x' ? error.dxCm : error.dyCm, true)}</td>
              </tr>
            ))}
          {scalarFields.map(
            (key) =>
              observed[key] !== undefined && (
                <tr key={key}>
                  <th scope="row">{units[key]}</th>
                  <td>{number(observed[key])}</td>
                  <td>
                    {number(
                      key === 'exitAngle' && (observed.key === 'ball') !== (model.key === 'ball')
                        ? undefined
                        : model[key],
                    )}
                  </td>
                  <td>{number(error[key], true)}</td>
                </tr>
              ),
          )}
        </tbody>
      </table>
      <p>
        {t('difference')} {distance !== undefined && t('positionHint')}
      </p>
    </>
  )
}
