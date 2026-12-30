import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Ruler, X } from 'lucide-react'
import type { RealTableCardData } from '@/domain/real-table-card'
import { format, spinName } from '@/shared/format'
import { useLocale } from '@/shared/i18n'
import './real-table-dialog.css'

const ballFill: Record<number, string> = {
  1: '#f0b81d',
  2: '#236ee0',
  3: '#db3627',
  4: '#783cc9',
  5: '#eb721c',
  6: '#1e9654',
  7: '#9c2838',
  8: '#1e2226',
  9: '#f0b81d',
}

export function RealTableDialog({
  data,
  variant = 'compact',
}: {
  data: RealTableCardData
  variant?: 'compact' | 'launcher'
}) {
  const { t } = useTranslation('curriculum')
  const locale = useLocale()
  const dialog = useRef<HTMLDialogElement>(null)

  function formatTipCue() {
    if (!data.stroke) return ''
    const { horizontalTips, verticalTips } = data.stroke.tipCue
    const parts: string[] = []
    if (verticalTips > 0) {
      parts.push(t('realTable.tipHigh', { tips: format(verticalTips, 2, locale) }))
    } else if (verticalTips < 0) {
      parts.push(t('realTable.tipLow', { tips: format(Math.abs(verticalTips), 2, locale) }))
    }
    if (horizontalTips > 0) {
      parts.push(t('realTable.tipRight', { tips: format(horizontalTips, 2, locale) }))
    } else if (horizontalTips < 0) {
      parts.push(t('realTable.tipLeft', { tips: format(Math.abs(horizontalTips), 2, locale) }))
    }
    return parts.length ? parts.join(' · ') : t('realTable.tipCenter')
  }

  function ballName(ball: RealTableCardData['balls'][number]) {
    if (ball.role === 'cue') return t('realTable.cueBall')
    if (ball.role === 'blocker') return t('realTable.blockerBall')
    return t('realTable.targetBall', { number: ball.number ?? ball.id })
  }

  return (
    <>
      <button
        type="button"
        className={variant === 'launcher' ? 'lab-launcher' : 'drill-action-btn'}
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
      >
        <Ruler aria-hidden="true" />
        <span>{t('realTable.trigger')}</span>
      </button>
      {createPortal(
        <dialog
          ref={dialog}
          className="real-table-dialog"
          aria-labelledby="real-table-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close()
          }}
        >
          <div className="dialog-head">
            <h2 id="real-table-title">{t('realTable.title')}</h2>
            <button
              type="button"
              aria-label={t('close')}
              className="close"
              onClick={() => dialog.current?.close()}
            >
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="dialog-body real-table-body">
            <div className="real-table-top">
              <div className="real-table-diagram">
                <svg
                  viewBox="0 0 180 320"
                  width="144"
                  height="256"
                  role="img"
                  aria-label={t('realTable.diagramLabel')}
                >
                  <rect x="24" y="24" width="132" height="264" rx="10" fill="#1b211e" />
                  <rect x="34" y="34" width="112" height="244" rx="4" fill="#0d6952" />
                  {[0, 1, 2, 3, 4].map((dx) => (
                    <g key={`x-${dx}`}>
                      <circle cx={34 + dx * 28} cy={29} r="2" fill="#e6ba5c" />
                      <circle cx={34 + dx * 28} cy={283} r="2" fill="#e6ba5c" />
                      <text
                        x={34 + dx * 28}
                        y={299}
                        textAnchor="middle"
                        fontSize="10"
                        fill="currentColor"
                      >
                        {dx}
                      </text>
                    </g>
                  ))}
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((dy) => (
                    <g key={`y-${dy}`}>
                      <circle cx={29} cy={278 - dy * 30.5} r="1.8" fill="#e6ba5c" />
                      <circle cx={151} cy={278 - dy * 30.5} r="1.8" fill="#e6ba5c" />
                      {dy % 2 === 0 && (
                        <text
                          x={14}
                          y={281 - dy * 30.5}
                          textAnchor="middle"
                          fontSize="10"
                          fill="currentColor"
                        >
                          {dy}
                        </text>
                      )}
                    </g>
                  ))}
                  {data.balls.map((ball) => {
                    const cx = 34 + (ball.diamonds.x / 4) * 112
                    const cy = 278 - (ball.diamonds.y / 8) * 244
                    const fill =
                      ball.role === 'cue'
                        ? '#f8f7f2'
                        : ball.role === 'blocker'
                          ? '#3a4146'
                          : (ballFill[ball.number ?? 1] ?? '#f0b81d')
                    return (
                      <g key={ball.id}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r="7"
                          fill={fill}
                          stroke="#101311"
                          strokeWidth="1.2"
                        />
                        {ball.role === 'target' && (
                          <text
                            x={cx}
                            y={cy + 3}
                            textAnchor="middle"
                            fontSize="8.5"
                            fontWeight="800"
                            fill="#101311"
                          >
                            {ball.number ?? ball.id}
                          </text>
                        )}
                      </g>
                    )
                  })}
                </svg>
              </div>
              <div className="real-table-summary">
                <p className="real-table-preset">
                  <strong>{t(`presets.${data.preset}`)}</strong>
                </p>
                <p className="real-table-origin">{t('realTable.originHelp')}</p>
                <ul className="real-table-coords">
                  {data.balls.map((ball) => (
                    <li key={ball.id}>
                      <span>{ballName(ball)}</span>
                      <b>
                        {t('realTable.coord', {
                          x: format(ball.diamonds.x, 1, locale),
                          y: format(ball.diamonds.y, 1, locale),
                        })}
                      </b>
                    </li>
                  ))}
                </ul>
                {data.stroke && (
                  <div className="real-table-stroke">
                    <div>
                      <span>{t('realTable.speedLabel')}</span>
                      <b>{t(`realTable.speedBands.${data.stroke.speedBand}`)}</b>
                    </div>
                    <div>
                      <span>{t('realTable.tipLabel')}</span>
                      <b>
                        {data.stroke.spinSide
                          ? spinName(data.stroke.spinSide, locale)
                          : formatTipCue()}
                      </b>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <details className="real-table-si">
              <summary>
                {t('realTable.exactDetails')}
                <ChevronDown aria-hidden="true" />
              </summary>
              <table>
                <thead>
                  <tr>
                    <th>{t('realTable.ballCol')}</th>
                    <th>X (cm)</th>
                    <th>Y (cm)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.balls.map((ball) => (
                    <tr key={ball.id}>
                      <td>{ballName(ball)}</td>
                      <td>{format(ball.xCm, 1, locale)}</td>
                      <td>{format(ball.yCm, 1, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.stroke && (
                <p className="real-table-si-meta">
                  {t('realTable.siMeta', {
                    width: format(data.tableWidth * 100, 1, locale),
                    length: format(data.tableLength * 100, 1, locale),
                    speed: format(data.stroke.speedMs, 2, locale),
                    slide: format(data.stroke.slide, 2, locale),
                  })}
                </p>
              )}
            </details>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  )
}
