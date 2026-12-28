import {
  R,
  neutralSpeed,
  add,
  dot,
  norm,
  perp,
  scale,
  sub,
  unit,
  type Model,
  type Point,
  type Ball,
} from './model'
const bounded = (x: number, cap: number) => Math.max(-cap, Math.min(x, cap))
export function slip(b: Ball) {
  return add(b.v, perp(b.w), R)
}

/** Impulses are divided by mass. Slip decreases 7/2 as fast as COM speed. */
export function cloth(b: Ball, dt: number, m: Model) {
  if (b.gone) return
  b.w.z -= bounded(b.w.z, m.sideDecay * dt)
  const u = slip(b),
    s = norm(u),
    a = m.gravity * m.slide
  if (s > m.epsilon) {
    if (!a) return
    const sliding = Math.min(dt, s / (3.5 * a))
    const dv = scale(u, (-a * sliding) / s)
    b.v = add(b.v, dv)
    b.w = { ...add(b.w, perp(dv), -2.5 / R), z: b.w.z }
    dt -= sliding
    if (dt <= 0) return
  }
  const speed = norm(b.v)
  b.v = scale(b.v, speed ? Math.max(0, 1 - (m.gravity * m.rolling * dt) / speed) : 0)
  b.w = { ...scale(perp(b.v), 1 / R), z: b.w.z }
}

export function hitRail(b: Ball, n: Point, m: Model) {
  const vn = dot(b.v, n)
  if (vn >= 0) return
  const t = perp(n),
    jn = -(1 + m.railBounce) * vn
  const jt = bounded((R * b.w.z - dot(b.v, t)) / 3.5, m.railGrip * jn)
  b.v = add(add(b.v, n, jn), t, jt)
  b.w.z -= (2.5 * jt) / R
}
export function railEffect(b: Ball, n: Point) {
  const along = dot(b.v, perp(n))
  if (Math.abs(along) < neutralSpeed || Math.abs(R * b.w.z) < neutralSpeed) return 'neutral'
  return along * b.w.z > 0 ? 'running' : 'reverse'
}
/** Normal points from cue to object. Both tangential torques have the same sign. */
export function hitBall(c: Ball, o: Ball, m: Model) {
  const n = unit(sub(o.p, c.p)),
    t = perp(n),
    rel = sub(c.v, o.v)
  const jn = ((1 + m.ballBounce) * dot(rel, n)) / 2
  if (jn <= 0) return
  const jt = bounded(-(dot(rel, t) + R * (c.w.z + o.w.z)) / 7, m.ballGrip * jn)
  const dv = add(scale(n, -jn), t, jt)
  c.v = add(c.v, dv)
  o.v = sub(o.v, dv)
  c.w.z += (2.5 * jt) / R
  o.w.z += (2.5 * jt) / R
}
