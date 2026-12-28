import { add, defaults, dot, norm, perp, sub, unit, type Contact, type Point } from './model'

/** Angular speed about the axis of forward roll, in rad/s for this heading. */
export function forwardSpin(w: Point, v: Point) {
  return dot(w, perp(unit(v)))
}

/** Signed deflection of the impulse on the object ball, positive to the left of the normal. */
export function throwDegrees({ before, after, normal }: Contact) {
  const impulse = sub(after.object.v, before.object.v)
  return (Math.atan2(dot(impulse, perp(normal)), dot(impulse, normal)) * 180) / Math.PI
}

export const rpm = (radPerSec: number) => (radPerSec * 60) / (2 * Math.PI)

/** Acute angle in degrees from the normal line, independent of its orientation. */
export function incidence(v: Point, n: Point): number | null {
  if (norm(v) <= defaults.epsilon || norm(n) <= defaults.epsilon) return null
  return (Math.atan2(Math.abs(dot(v, perp(n))), Math.abs(dot(v, n))) * 180) / Math.PI
}

/** Closest point on segment [a, b] to p, and its Euclidean distance to p. */
export function closestOnSegment(p: Point, a: Point, b: Point): { point: Point; distance: number } {
  const v = sub(b, a)
  const len2 = dot(v, v)
  const t = len2 ? Math.max(0, Math.min(1, dot(sub(p, a), v) / len2)) : 0
  const point = add(a, v, t)
  return { point, distance: norm(sub(p, point)) }
}
