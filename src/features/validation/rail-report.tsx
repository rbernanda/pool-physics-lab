import { useTranslation } from 'react-i18next'
import { useLocale } from '@/shared/i18n'
import { format, railName, signed } from '@/shared/format'
import type { RailReading } from '@/domain/rail'
import type { RailComparison } from '@/domain/rail-comparison'
import './rail-report.css'

/** Orient the schematic with the local rail across the top; increasing table coordinate goes right. */
function Diagram({ reading: r }: { reading: RailReading }) {
  const { t } = useTranslation('video', { keyPrefix: 'rail' })
  const axis = r.rail === 'left' || r.rail === 'right' ? 'y' : 'x'
  function ray(i: 0 | 2) {
    const entry = i === 0
    const v = entry ? r.entry : r.exit
    const sign = Math.sign(r.points[i + 1][axis] - r.points[i][axis]) * (entry ? -1 : 1)
    const a = (v.angle * Math.PI) / 180
    const x = sign * Math.sin(a),
      y = Math.cos(a)
    const color = entry ? '#7feefa' : '#ffd375'
    const point = (scale: number) => 132 + x * scale + ',' + (14 + y * scale)
    const extent = ((v.high - v.angle) * Math.PI) / 180
    const edge = (offset: number) => {
      const theta = sign * a + offset
      return 132 + 91 * Math.sin(theta) + ',' + (14 + 91 * Math.cos(theta))
    }
    const k = entry ? -1 : 1
    const tilt = (Math.atan2(k * y, k * x) * 180) / Math.PI
    return (
      <g stroke={color} fill={color}>
        <path
          d={'M132,14 L' + edge(-extent) + ' A91,91 0 0 0 ' + edge(extent) + ' Z'}
          stroke="none"
          fillOpacity={0.17}
        />
        <line
          x1={132}
          y1={14}
          x2={132 + x * 91}
          y2={14 + y * 91}
          strokeWidth={3}
          strokeDasharray={entry ? undefined : '6 3'}
        />
        <path
          transform={'translate(' + point(entry ? 44 : 72) + ') rotate(' + tilt + ')'}
          d="M 6 0 L -5 -4 L -5 4 Z"
        />
      </g>
    )
  }
  return (
    <svg className="rail-diagram" viewBox="0 0 264 129" aria-hidden="true">
      <path d="M12 9H252" stroke="#5a8081" strokeWidth={9} strokeLinecap="round" />
      <path d="M132 14V106" stroke="#a2b1be" strokeDasharray="3 4" strokeWidth={1.5} />
      {ray(0)}
      {ray(2)}
      <circle cx="132" cy="14" r="5" fill="white" />
      <text x="132" y="121" fill="#c9d0da" fontSize="12" textAnchor="middle">
        {t('line')} · 0°
      </text>
    </svg>
  )
}

export function RailReport({
  reading: r,
  comparison: m,
  diagram = true,
}: {
  reading: RailReading
  comparison?: RailComparison
  diagram?: boolean
}) {
  const { t } = useTranslation('video', { keyPrefix: 'rail' })
  const { t: v } = useTranslation('video')
  const locale = useLocale()
  const angle = (x: number) => format(x, 1, locale) + '°'
  const diff = (x: number | undefined) => (x === undefined ? '–' : signed(x, 1, locale) + '°')
  const long = r.rail === 'left' || r.rail === 'right'
  function direction(d: number) {
    if (!d) return t('unresolved')
    const target = long ? (d > 0 ? 'far' : 'near') : d > 0 ? 'right' : 'left'
    return t('toward') + ' ' + railName(target, locale).toLowerCase()
  }
  const contact = (s: NonNullable<RailComparison['actual']>) =>
    s === 'ball' ? t('ball') : s === 'pocket' ? t('hole') : railName(s, locale)
  const actual = m?.actual
  const message =
    m?.status === 'mismatch'
      ? t('mismatch') + ' ' + (actual ? contact(actual) : '–')
      : m?.status === 'missing'
        ? t('missing')
        : m?.status === 'direction'
          ? t('opposite')
          : t('blocked')
  return (
    <section className={'rail-report' + (m ? ' rail-comparison' : '')}>
      <h3>
        {t('title')} · {railName(r.rail, locale)} · F {r.frame}
      </h3>
      {r.previous.length > 0 && (
        <p>
          {r.previous.map((e) => contact(e.kind) + ' F ' + e.frame).join(' → ')} →{' '}
          {railName(r.rail, locale)}
        </p>
      )}
      {diagram && <Diagram reading={r} />}
      <div className="rail-angles">
        {(['entry', 'exit'] as const).map((key, i) => {
          const value = r[key]
          return (
            <div key={key}>
              <span>
                {t(key)} · F {r.frames[2 * i]}–{r.frames[2 * i + 1]}
              </span>
              <strong>{angle(value.angle)}</strong>
              <span>
                {angle(value.low)}–{angle(value.high)}
              </span>
              <p>{direction(value.direction)}</p>
            </div>
          )
        })}
      </div>
      <p>{t('bounds')}</p>
      {m &&
        (m.status !== 'match' ? (
          <p role="status">{message}</p>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>{v('observed')}</th>
                  <th>{v('model')}</th>
                  <th>Δ</th>
                </tr>
              </thead>
              <tbody>
                {(['entry', 'exit'] as const).map((key) => (
                  <tr key={key}>
                    <th scope="row">{t(key)}</th>
                    <td>{angle(r[key].angle)}</td>
                    <td>{angle(m[key]!)}</td>
                    <td>{diff(key === 'entry' ? m.deltaEntry : m.deltaExit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>{t('delta')}</p>
            {m.instantEntry !== undefined && m.instantExit !== undefined && (
              <b>
                {t('instant')} · {angle(m.instantEntry)} → {angle(m.instantExit)} ·{' '}
                {m.effect === 'neutral' ? t('neutral') : m.effect}
              </b>
            )}
            <p>{t('explain')}</p>
            {m.timing && (
              <div className="rail-timing">
                <h4>{t('timingTitle')}</h4>
                <p>{t('timingNote')}</p>
                <table className="rail-timing-table" aria-label={t('timingTitle')}>
                  <thead>
                    <tr>
                      <th>{t('timingOffset')}</th>
                      <th>{t('entry')}</th>
                      <th>{t('exit')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {m.timing.map((row) => (
                      <tr key={row.offset} data-nominal={row.offset === 0 ? 'true' : undefined}>
                        <th scope="row">
                          {row.offset === 0
                            ? t('timingNominal')
                            : t('timingFrame', { offset: signed(row.offset, 1, locale) })}
                        </th>
                        <td>
                          {row.status === 'match' ? (
                            <>
                              <span className="timing-val">{angle(row.entry!)}</span>
                              <small className="timing-delta">Δ {diff(row.deltaEntry)}</small>
                            </>
                          ) : (
                            '–'
                          )}
                        </td>
                        <td>
                          {row.status === 'match' ? (
                            <>
                              <span className="timing-val">{angle(row.exit!)}</span>
                              <small className="timing-delta">Δ {diff(row.deltaExit)}</small>
                            </>
                          ) : (
                            '–'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {m.timing
                  .filter((row) => row.status !== 'match')
                  .map((row) => (
                    <p key={row.offset} className="timing-note">
                      {t('timingUnavailable', {
                        offset: signed(row.offset, 1, locale),
                        reason: t(row.status === 'direction' ? 'timingDirection' : 'timingWindow'),
                      })}
                    </p>
                  ))}
              </div>
            )}
          </>
        ))}
    </section>
  )
}
