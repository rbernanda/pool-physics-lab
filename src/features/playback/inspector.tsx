import { useTranslation } from 'react-i18next'
import { railEffect } from '@/physics/forces'
import { dot, norm, perp, type Contact, type Point } from '@/physics/model'
import { forwardSpin, throwDegrees } from '@/physics/kinematics'
import { format, signed, railName } from '@/shared/format'
import { i18n, useLocale, type Locale } from '@/shared/i18n'

const degrees = (radians: number) => (radians * 180) / Math.PI
const heading = (v: Point) => degrees(Math.atan2(v.x, v.y))
const incoming = '#68e6f8'
const outgoing = '#bdf266'

function explain(event: Contact, guided: boolean, locale: Locale) {
  const { kind, id, normal, before, after } = event
  if (kind === 'pocket')
    return i18n.t(id === 'cue' ? 'playback:scratch' : 'playback:pot', { lng: locale })
  if (kind === 'rail') {
    const effect = railEffect(before[id], normal)
    const v = after[id].v
    const angle = degrees(Math.atan2(Math.abs(dot(v, perp(normal))), dot(v, normal)))
    const rebound = format(angle, 1, locale)
    return i18n.t('playback:railRebound', {
      lng: locale,
      effect: i18n.t(`playback:railEffects.${effect}`, { lng: locale }),
      rebound,
    })
  }
  if (guided) return i18n.t('playback:ideal', { lng: locale })
  const angle = throwDegrees(event)
  if (Math.abs(angle) >= 0.05) {
    return i18n.t('playback:throwShift', {
      lng: locale,
      offset: format(Math.abs(angle), 1, locale),
      direction: i18n.t(angle > 0 ? 'playback:directions.left' : 'playback:directions.right', {
        lng: locale,
      }),
    })
  }
  const spin = forwardSpin(before.cue.w, before.cue.v)
  if (Math.abs(spin) < 0.05) return i18n.t('playback:stun', { lng: locale })
  return i18n.t(spin < 0 ? 'playback:draw' : 'playback:follow', { lng: locale })
}

function ContactDiagram({ event }: { event: Contact }) {
  const { normal, before, after, id } = event
  const a = before[id].v,
    b = after[id].v
  return (
    <svg viewBox="-43 -43 86 86" aria-hidden="true">
      <circle r="41.5" fill="#101a16" stroke="#31463e" strokeWidth="1.5" />
      <path
        d="M0 -39V39"
        transform={`rotate(${heading(normal)})`}
        stroke="#aeb9b4"
        strokeDasharray="3 3"
      />
      {norm(a) > 0.0001 && (
        <g transform={`rotate(${heading(a)})`}>
          <path d="M0 35V8M-4 14L0 8L4 14" stroke={incoming} fill="none" strokeWidth="2.5" />
        </g>
      )}
      {norm(b) > 0.0001 && (
        <g transform={`rotate(${heading(b)})`}>
          <path d="M0 -5V-35M-4 -29L0 -35L4 -29" stroke={outgoing} fill="none" strokeWidth="2.5" />
        </g>
      )}
      <circle r="4.2" fill={id === 'cue' ? '#ffffff' : '#f7c348'} />
    </svg>
  )
}

export function Inspector({ event, guided }: { event: Contact; guided: boolean }) {
  const { t } = useTranslation('playback')
  const locale = useLocale()
  const { id, kind, rail, before, after } = event
  const a = before[id],
    b = after[id]
  const title =
    kind === 'ball' ? t('object') : kind === 'pocket' ? t('pocket') : railName(rail!, locale)
  const name = t(id)
  const rows = [
    [
      t('heading'),
      (v: typeof a) => (norm(v.v) < 0.0001 ? '–' : format(heading(v.v), 1, locale) + '°'),
    ],
    [t('speed'), (v: typeof a) => format(norm(v.v), 2, locale)],
    [t('roll'), (v: typeof a) => signed(forwardSpin(v.w, norm(v.v) ? v.v : a.v), 1, locale)],
    [t('side'), (v: typeof a) => signed(v.w.z, 1, locale)],
  ] as const
  return (
    <div className="inspector">
      <div className="contact-head">
        {kind !== 'pocket' && <ContactDiagram event={event} />}
        <div>
          <b>
            {name} · {title} · {format(before.time, 2, locale)} s
          </b>
          <p>{explain(event, guided, locale)}</p>
        </div>
      </div>
      <table aria-label={t(`motion.${id}`)}>
        <thead>
          <tr>
            <th>{name}</th>
            <th className="incoming-col">{t('incoming')}</th>
            <th className="outgoing-col">{t('outgoing')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <td>{label}</td>
              <td>{value(a)}</td>
              <td>{b.gone ? '–' : value(b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <small>
        {kind === 'ball' && t('centerLine')}
        {kind === 'rail' && t('railNormal')} {t('conventions')}
      </small>
    </div>
  )
}
