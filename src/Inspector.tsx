import { railEffect } from './physics/forces'
import { dot, norm, perp, sub, unit, type Contact, type Point } from './physics/model'
import { format, signed, railName } from './scoring'
import { useLocale, type Locale } from './i18n'
import { inspectorCopy } from './inspectorCopy'

const degrees = (radians: number) => (radians * 180) / Math.PI
const heading = (v: Point) => degrees(Math.atan2(v.x, v.y))
const incoming = '#64eaff'
const outgoing = '#bdf75d'

/** Project horizontal rotation onto the axis of forward roll for this heading. */
function roll(w: Point, v: Point) {
  return dot(w, perp(unit(v)))
}

function explain(event: Contact, guided: boolean, locale: Locale) {
  const copy = inspectorCopy[locale]
  const { kind, id, normal, before, after } = event
  if (kind === 'pocket') return id === 'cue' ? copy.scratch : copy.pot
  if (kind === 'rail') {
    const effect = railEffect(before[id], normal)
    const v = after[id].v
    const angle = degrees(Math.atan2(Math.abs(dot(v, perp(normal))), dot(v, normal)))
    const rebound = format(angle, 1, locale)
    if (locale === 'en') {
      const label = effect === 'netral' ? 'Neutral' : effect === 'running' ? 'Running' : 'Reverse'
      return `${label} spin. The ball rebounds at ${rebound}° from the rail normal.`
    }
    return `Spin ${effect}. Pantulan membentuk sudut ${rebound}° dari garis normal rail.`
  }
  if (guided) return copy.ideal
  const impulse = sub(after.object.v, before.object.v)
  const angle = degrees(Math.atan2(dot(impulse, perp(normal)), dot(impulse, normal)))
  if (Math.abs(angle) >= 0.05) {
    const offset = format(Math.abs(angle), 1, locale)
    return locale === 'en'
      ? `Throw shifts the push on the 1-ball ${offset}° to the ${angle > 0 ? 'left' : 'right'} of the line of centers.`
      : `Throw menggeser arah dorongan pada bola 1 sebesar ${offset}° ke ${angle > 0 ? 'kiri' : 'kanan'} dari garis pusat.`
  }
  const spin = roll(before.cue.w, before.cue.v)
  if (Math.abs(spin) < 0.05) return copy.stun
  return spin < 0 ? copy.draw : copy.follow
}

function ContactDiagram({ event }: { event: Contact }) {
  const { normal, before, after, id } = event
  const a = before[id].v,
    b = after[id].v
  return (
    <svg viewBox="-43 -43 86 86" aria-hidden="true">
      <circle r="42" fill="#101215" />
      <path
        d="M0 -41V41"
        transform={`rotate(${heading(normal)})`}
        stroke="#bdc0ca"
        strokeDasharray="3 3"
      />
      {norm(a) > 0.0001 && (
        <g transform={`rotate(${heading(a)})`}>
          <path d="M0 36V8M-4 14L0 8L4 14" stroke={incoming} fill="none" strokeWidth="2.5" />
        </g>
      )}
      {norm(b) > 0.0001 && (
        <g transform={`rotate(${heading(b)})`}>
          <path d="M0 -5V-36M-4 -30L0 -36L4 -30" stroke={outgoing} fill="none" strokeWidth="2.5" />
        </g>
      )}
      <circle r="4" fill={id === 'cue' ? '#fff' : '#ffc852'} />
    </svg>
  )
}

export function Inspector({ event, guided }: { event: Contact; guided: boolean }) {
  const locale = useLocale()
  const copy = inspectorCopy[locale]
  const { id, kind, rail, before, after } = event
  const a = before[id],
    b = after[id]
  const title =
    kind === 'ball' ? copy.object : kind === 'pocket' ? copy.pocket : railName(rail!, locale)
  const name = copy[id]
  const rows = [
    [
      copy.heading,
      (v: typeof a) => (norm(v.v) < 0.0001 ? '—' : format(heading(v.v), 1, locale) + '°'),
    ],
    [copy.speed, (v: typeof a) => format(norm(v.v), 2, locale)],
    [copy.roll, (v: typeof a) => signed(roll(v.w, norm(v.v) ? v.v : a.v), 1, locale)],
    [copy.side, (v: typeof a) => signed(v.w.z, 1, locale)],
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
      <table aria-label={locale === 'en' ? name + ' motion' : 'Gerak ' + name.toLowerCase()}>
        <thead>
          <tr>
            <th>{name}</th>
            <th style={{ color: incoming }}>{copy.incoming}</th>
            <th style={{ color: outgoing }}>{copy.outgoing}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <td>{label}</td>
              <td>{value(a)}</td>
              <td>{b.gone ? '—' : value(b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <small>
        {kind === 'ball' && copy.centerLine}
        {kind === 'rail' && copy.railNormal} {copy.conventions}
      </small>
    </div>
  )
}
