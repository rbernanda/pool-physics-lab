import {
  defaults,
  dot,
  norm,
  perp,
  scale,
  sub,
  unit,
  type Contact,
  type Point,
  type Result,
} from './physics/model'

export type GhostContact = {
  event: Contact
  center: Point
  object: Point
  normal: Point
  tangent: Point
  full: boolean
  cutDeg: number
  roll: 'draw' | 'stun' | 'follow'
  throwDeg: number
  railFirst: boolean
}

/** Angular speed about the axis of forward roll, in rad/s for this heading. */
export function forwardSpin(w: Point, v: Point) {
  return dot(w, perp(unit(v)))
}

/** Signed deflection of the impulse on the object ball, positive to the left of the normal. */
export function throwDegrees({ before, after, normal }: Contact) {
  const impulse = sub(after.object.v, before.object.v)
  return (Math.atan2(dot(impulse, perp(normal)), dot(impulse, normal)) * 180) / Math.PI
}

/** Use the incoming state at the first ball hit, including any earlier rail effects.
 * The tangent is a geometric reference. A full hit has no preferred tangent direction. */
export function ghostContact(shot: Result): GhostContact | undefined {
  const index = shot.events.findIndex((e) => e.kind === 'ball')
  if (index < 0) return
  const event = shot.events[index]
  const {
    normal,
    before: { cue, object },
  } = event
  const speed = norm(cue.v)
  const approach = dot(cue.v, normal)
  if (cue.gone || object.gone || speed <= defaults.epsilon || approach <= 0) return

  const axis = perp(normal)
  const along = dot(cue.v, axis)
  const full = Math.abs(along) <= defaults.epsilon * speed
  const spin = forwardSpin(cue.w, cue.v)
  return {
    event,
    center: cue.p,
    object: object.p,
    normal,
    tangent: !full && along < 0 ? scale(axis, -1) : axis,
    full,
    cutDeg: full ? 0 : (Math.atan2(Math.abs(along), approach) * 180) / Math.PI,
    roll: Math.abs(spin) < 0.05 ? 'stun' : spin < 0 ? 'draw' : 'follow',
    throwDeg: throwDegrees(event),
    railFirst: shot.events.slice(0, index).some((e) => e.kind === 'rail' && e.id === 'cue'),
  }
}
