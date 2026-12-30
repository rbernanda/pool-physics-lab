import {
  R,
  add,
  defaults,
  dot,
  norm,
  normals,
  sub,
  unit,
  vec,
  type Ball,
  type Contact,
  type Frame,
  type Model,
  type Rail,
  type Result,
} from './model'
import { cloth, hitBall, hitRail } from './forces'

type Collision = Pick<Contact, 'id' | 'rail' | 'normal' | 'kind'> & { dt: number }
const rails = Object.keys(normals) as Rail[]
const ids = ['cue', 'object'] as const
const copy = (b: Ball): Ball => ({ ...b, p: { ...b.p }, v: { ...b.v }, w: { ...b.w } })
const snapshot = ({ time, cue, object }: Frame): Frame => ({
  time,
  cue: copy(cue),
  object: copy(object),
})
function mouth(b: Ball, rail: Rail, m: Model) {
  const { x, y } = b.p
  return rail === 'left' || rail === 'right'
    ? Math.min(y, m.tableLength - y) <= m.cornerMouth ||
        Math.abs(y - m.tableLength / 2) <= m.sideMouth
    : Math.min(x, m.tableWidth - x) <= m.cornerMouth
}
/** Exact line/plane and relative line/circle intersections during one drift. */
function earliest(s: Frame, h: number, m: Model): Collision | undefined {
  let best: Collision | undefined
  for (const id of ids) {
    const b = s[id]
    if (b.gone) continue
    for (const rail of rails) {
      const n = normals[rail],
        speed = -dot(n, b.v)
      if (speed <= m.epsilon) continue
      const distance =
        dot(n, b.p) + (rail === 'right' ? m.tableWidth : rail === 'far' ? m.tableLength : 0) - R
      const dt = Math.max(0, distance / speed)
      if (dt <= h && (!best || dt < best.dt)) best = { dt, id, rail, normal: n, kind: 'rail' }
    }
  }
  const { cue: c, object: o } = s
  if (c.gone || o.gone) return best
  const p = sub(o.p, c.p),
    v = sub(o.v, c.v)
  const approach = -dot(p, v)
  if (approach <= m.epsilon) return best
  const gap = dot(p, p) - 4 * R * R
  const disc = approach ** 2 - dot(v, v) * gap
  if (disc <= 0) return best
  const dt = Math.max(0, gap / (approach + Math.sqrt(disc)))
  if (dt <= h && (!best || dt < best.dt))
    return { dt, id: 'cue', kind: 'ball', normal: unit(add(p, v, dt)) }
  return best
}
function advance(b: Ball, h: number, m: Model) {
  if (b.gone || h === 0) return
  b.p = add(b.p, b.v, h)
  cloth(b, h, m)
}
export function simulate(cue: Ball, object: Ball, options: Partial<Model> = {}): Result {
  const m = { ...defaults, ...options }
  const s = snapshot({ cue, object, time: 0 })
  const frames = [snapshot(s)],
    events: Contact[] = []
  let status: Result['status'] = 'timeout',
    stalls = 0
  const moving = (b: Ball) =>
    !b.gone && (norm(b.v) > m.epsilon || norm(b.w) > m.epsilon || Math.abs(b.w.z) > m.epsilon)
  while (s.time < m.limit - m.epsilon) {
    if (!moving(s.cue) && !moving(s.object)) {
      status = 'rest'
      break
    }
    const h = Math.min(m.step, m.limit - s.time)
    const event = earliest(s, h, m)
    const dt = event?.dt ?? h
    stalls = dt < m.epsilon ? stalls + 1 : 0
    if (stalls > m.stallLimit) {
      status = 'interrupted'
      break
    }
    advance(s.cue, dt, m)
    advance(s.object, dt, m)
    s.time += dt
    if (event) {
      const { id, rail, normal } = event
      const b = s[id]
      const before = snapshot(s)
      if (!rail) hitBall(s.cue, s.object, m)
      else if (mouth(b, rail, m)) {
        event.kind = 'pocket'
        b.gone = true
        b.v = vec()
        b.w = { x: 0, y: 0, z: 0 }
      } else hitRail(b, normal, m)
      const after = snapshot(s)
      events.push({ id, rail, normal, kind: event.kind, before, after })
      frames.push(before, after)
    } else if (s.time - frames.at(-1)!.time >= m.samplePeriod) frames.push(snapshot(s))
  }
  frames.push(snapshot(s))
  return { frames, events, duration: s.time, status }
}
