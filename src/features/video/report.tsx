import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { format, signed } from '@/shared/format'
import type { VideoComparison, Mark } from './analysis'
import { cutTime } from './frames'

export function Summary({ result, radius }: { result: VideoComparison; radius: number }) {
  const { t } = useTranslation('video')
  const locale = useLocale()
  const number = (v?: number) => (v === undefined ? '–' : format(v, 2, locale))
  return (
    <>
      <h3>
        {t('metrics')} · ± {number(radius)} cm
      </h3>
      <table className="clip-metrics">
        <thead>
          <tr>
            <th></th>
            <th>n</th>
            <th>{t('mean')}</th>
            <th>RMSE</th>
            <th>{t('within')}</th>
          </tr>
        </thead>
        <tbody>
          {(['model', 'drawing'] as const).map((key) => {
            const s = result[key]
            return (
              <tr key={key}>
                <th scope="row">{t(key)}</th>
                <td>{s.n}</td>
                <td>{number(s.meanCm)}</td>
                <td>{number(s.rmseCm)}</td>
                <td>{s.n ? s.within + ' / ' + s.n : '–'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>{t('compareHint')}</p>
    </>
  )
}
type LogProps = {
  marks: Mark[]
  result?: VideoComparison
  fps: number
  frame: number
  seek: (frame: number) => void
  remove: (time: number) => void
}

export function FrameLog({ marks, result, fps, frame, seek, remove }: LogProps) {
  const { t } = useTranslation('video')
  const locale = useLocale()
  const number = (v: number) => format(v, 2, locale)
  const end = cutTime(marks)
  const selected = result?.rows.find((r) => Math.round(r.mark.time * fps) === frame)
  const model = selected?.model
  return (
    <>
      <h3>
        {t('marks')} · {marks.length}
      </h3>
      {model && (
        <div className="clip-delta">
          <b>
            F {frame} · ΔX {signed(model.dxCm, 2, locale)} cm · ΔY {signed(model.dyCm, 2, locale)}{' '}
            cm
          </b>
          <p>{t('sign')}</p>
        </div>
      )}
      {marks.length === 0 ? (
        <p>{t('none')}</p>
      ) : (
        <div className="clip-log">
          <table>
            <thead>
              <tr>
                <th>Frame</th>
                {result ? (
                  <>
                    <th>Δ {t('model')}</th>
                    <th>Δ {t('drawing')}</th>
                  </>
                ) : (
                  <>
                    <th>X (cm)</th>
                    <th>Y (cm)</th>
                    <th />
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {marks.map((mark, i) => {
                const row = result?.rows[i],
                  f = Math.round(mark.time * fps)
                return (
                  <tr key={f} aria-current={f === frame}>
                    <td>
                      <button
                        type="button"
                        aria-label={t('seek') + ' ' + f}
                        onClick={() => seek(f)}
                      >
                        F {f}
                      </button>
                    </td>
                    {'gap' in mark ? (
                      <td colSpan={2}>{t(mark.gap)}</td>
                    ) : mark.time >= end ? (
                      <td colSpan={2}>{t('cut')} · –</td>
                    ) : row ? (
                      <>
                        <td>{row.model ? number(row.model.distanceCm) + ' cm' : '–'}</td>
                        <td>{row.drawing ? number(row.drawing.distanceCm) + ' cm' : '–'}</td>
                      </>
                    ) : (
                      <>
                        <td>{number(mark.position.x * 100)}</td>
                        <td>{number(mark.position.y * 100)}</td>
                      </>
                    )}
                    {!result && (
                      <td>
                        <button
                          type="button"
                          aria-label={t('remove') + ' ' + f}
                          onClick={() => remove(mark.time)}
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
