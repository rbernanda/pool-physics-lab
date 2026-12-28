import { useTranslation } from 'react-i18next'
import { useLocale } from '@/shared/i18n'
import { R, type Point, type Result } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { format } from '@/shared/format'

type PlanProps = {
  setup: Setup
  showLaunch?: boolean
  shot?: Result
  measured?: Point
  predicted?: Point
  uncertainty?: number
}

const x = (p: Point) => p.x * 100
const y = (p: Point) => 254 - p.y * 100
const rails = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => n * 31.75)

export function TablePlan({
  setup,
  shot,
  showLaunch,
  measured,
  predicted,
  uncertainty,
}: PlanProps) {
  const { t } = useTranslation('validation')
  const locale = useLocale()
  const number = (value: number, precision = 2) => format(value, precision, locale)
  const { cue, object, angle } = setup
  const pos = (p: Point) => number(x(p)) + ' · ' + number(p.y * 100) + ' cm'
  return (
    <div className="trial-plan">
      <svg viewBox="-10 -10 147 274" role="img" aria-label={t('setup')}>
        <rect x="-9" y="-9" width="145" height="272" rx="7" fill="#31363d" />
        <rect width="127" height="254" stroke="#179477" strokeWidth="2" fill="#075647" />
        {rails.slice(1, -1).map((v) => (
          <g key={v} stroke="#ffffff30" strokeWidth=".4">
            <path d={`M0 ${v}h127`} />
            {v < 127 && <path d={`M${v} 0v254`} />}
            {[0, 127].map((k) => (
              <circle key={k} r=".75" fill="#e4ded3" cx={k === 0 ? -5 : 132} cy={v} />
            ))}
            {v < 127 &&
              [-5, 259].map((k) => <circle key={k} r=".75" fill="#e4ded3" cy={k} cx={v} />)}
          </g>
        ))}
        {[0, 127].map((cx) =>
          [0, 127, 254].map((cy) => (
            <circle key={cx + '-' + cy} cx={cx} cy={cy} r="5.5" fill="#090f13" />
          )),
        )}
        {shot ? (
          (['cue', 'object'] as const).map((id) => (
            <polyline
              key={id}
              fill="none"
              stroke={id === 'cue' ? '#fff' : '#ffd162'}
              strokeWidth=".9"
              opacity=".85"
              points={shot.frames.map((f) => x(f[id].p) + ',' + y(f[id].p)).join(' ')}
            />
          ))
        ) : (
          <g transform={`translate(${x(cue)} ${y(cue)}) rotate(${(angle * 180) / Math.PI})`}>
            <path d="M0 -4V-23 M-3 -19L0 -23L3 -19" fill="none" stroke="white" strokeWidth="1.2" />
          </g>
        )}
        <circle
          r={R * 100}
          cx={x(object)}
          cy={y(object)}
          fill="#ffc852"
          stroke="#162c25"
          strokeWidth=".6"
        />
        <circle
          r={R * 100}
          cx={x(cue)}
          cy={y(cue)}
          fill="white"
          stroke="#162c25"
          strokeWidth=".6"
        />
        {predicted && (
          <circle
            cx={x(predicted)}
            cy={y(predicted)}
            r="3.5"
            stroke="#bdf75d"
            fill="#14200a"
            strokeWidth="1.7"
          />
        )}
        {measured && (
          <g
            transform={`translate(${x(measured)} ${y(measured)})`}
            stroke="#67eeff"
            strokeWidth="1.25"
          >
            {predicted && (
              <path
                d={`M0 0L${x(predicted) - x(measured)} ${y(predicted) - y(measured)}`}
                strokeDasharray="2 2"
              />
            )}
            <circle r={uncertainty} fill="#67eeff22" strokeWidth=".65" />
            <path d="M-5 0h10M0 -5v10" strokeWidth="2.5" stroke="#062632" />
            <path d="M-5 0h10M0 -5v10" />
          </g>
        )}
      </svg>
      <div>
        <b>{t('setup')}</b>
        <dl>
          <dt>{t('cue')} · X / Y</dt>
          <dd>{pos(cue)}</dd>
          <dt>{t('object')} · X / Y</dt>
          <dd>{pos(object)}</dd>
          <dt>
            {t('aim')} / {t('slide')}
          </dt>
          <dd>
            {number((angle * 180) / Math.PI)}° · {number(setup.slide)}
          </dd>
          {showLaunch && (
            <>
              <dt>{t('speed')}</dt>
              <dd>{number(setup.speed)} m/s</dd>
              <dt>Tip X / Y</dt>
              <dd>
                {number(setup.tip.x, 4)} · {number(setup.tip.y, 4)} R
              </dd>
            </>
          )}
        </dl>
        {measured && <b className="ice">+ {t('measured')}</b>}
        {predicted && <b className="chosen">○ {t('model')}</b>}
      </div>
    </div>
  )
}
