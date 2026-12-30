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
  type Model,
  type Point,
  type Rail,
} from './model'
import { cloth, hitBall, hitRail } from './forces'
import type { MultiBall, MultiContact, MultiFrame, MultiResult } from './multi-model'

type Collision =
  | { kind: 'rail'; index: number; rail: Rail; normal: Point; dt: number }
  | { kind: 'ball'; a: number; b: number; normal: Point; dt: number }

const rails = Object.keys(normals) as Rail[]

const copyBall = (b: MultiBall): MultiBall => ({
  id: b.id,
  p: { ...b.p },
  v: { ...b.v },
  w: { ...b.w },
  gone: b.gone,
})

const snapshot = (frame: MultiFrame): MultiFrame => ({
  time: frame.time,
  balls: frame.balls.map(copyBall),
})

function mouth(b: MultiBall, rail: Rail, m: Model) {
  const { x, y } = b.p
  return rail === 'left' || rail === 'right'
    ? Math.min(y, m.tableLength - y) <= m.cornerMouth ||
        Math.abs(y - m.tableLength / 2) <= m.sideMouth
    : Math.min(x, m.tableWidth - x) <= m.cornerMouth
}

/** Exact line/plane and pairwise relative line/circle intersections during one drift. */
function earliestMulti(balls: MultiBall[], h: number, m: Model): Collision | undefined {
  let best: Collision | undefined
  const count = balls.length

  for (let i = 0; i < count; i++) {
    const b = balls[i]
    if (b.gone) continue
    for (const rail of rails) {
      const n = normals[rail],
        speed = -dot(n, b.v)
      if (speed <= m.epsilon) continue
      const distance =
        dot(n, b.p) + (rail === 'right' ? m.tableWidth : rail === 'far' ? m.tableLength : 0) - R
      const dt = Math.max(0, distance / speed)
      if (dt <= h && (!best || dt < best.dt)) {
        best = { kind: 'rail', index: i, rail, normal: n, dt }
      }
    }
  }

  for (let i = 0; i < count - 1; i++) {
    const a = balls[i]
    if (a.gone) continue
    for (let j = i + 1; j < count; j++) {
      const b = balls[j]
      if (b.gone) continue
      const p = sub(b.p, a.p),
        v = sub(b.v, a.v)
      const approach = -dot(p, v)
      if (approach <= m.epsilon) continue
      const gap = dot(p, p) - 4 * R * R
      const disc = approach ** 2 - dot(v, v) * gap
      if (disc <= 0) continue
      const dt = Math.max(0, gap / (approach + Math.sqrt(disc)))
      if (dt <= h && (!best || dt < best.dt)) {
        best = { kind: 'ball', a: i, b: j, normal: unit(add(p, v, dt)), dt }
      }
    }
  }

  return best
}

function advance(b: MultiBall, h: number, m: Model) {
  if (b.gone || h === 0) return
  b.p = add(b.p, b.v, h)
  cloth(b, h, m)
}

export function simulateMulti(
  balls: readonly MultiBall[],
  options: Partial<Model> = {},
): MultiResult {
  const seen = new Set<string>()
  for (const b of balls) {
    if (!b.id || seen.has(b.id)) {
      throw new RangeError(`Duplicate or empty ball id: ${b.id}`)
    }
    seen.add(b.id)
  }

  const m = { ...defaults, ...options }
  const s = snapshot({ time: 0, balls: balls as MultiBall[] })
  const frames = [snapshot(s)],
    events: MultiContact[] = []
  let status: MultiResult['status'] = 'timeout',
    stalls = 0
  const stallCap =
    options.stallLimit !== undefined || s.balls.length <= 2
      ? m.stallLimit
      : Math.max(m.stallLimit, s.balls.length * 8)

  const moving = (b: MultiBall) =>
    !b.gone && (norm(b.v) > m.epsilon || norm(b.w) > m.epsilon || Math.abs(b.w.z) > m.epsilon)

  while (s.time < m.limit - m.epsilon) {
    if (!s.balls.some(moving)) {
      status = 'rest'
      break
    }
    const h = Math.min(m.step, m.limit - s.time)
    const event = earliestMulti(s.balls, h, m)
    const dt = event?.dt ?? h
    stalls = dt < m.epsilon ? stalls + 1 : 0
    if (stalls > stallCap) {
      status = 'interrupted'
      break
    }
    for (const b of s.balls) advance(b, dt, m)
    s.time += dt
    if (event) {
      const before = snapshot(s)
      if (event.kind === 'ball') {
        const a = s.balls[event.a],
          b = s.balls[event.b]
        hitBall(a, b, m)
        const after = snapshot(s)
        events.push({ kind: 'ball', a: a.id, b: b.id, normal: event.normal, before, after })
        frames.push(before, after)
      } else {
        const b = s.balls[event.index]
        let kind: 'rail' | 'pocket' = 'rail'
        if (mouth(b, event.rail, m)) {
          kind = 'pocket'
          b.gone = true
          b.v = vec()
          b.w = { x: 0, y: 0, z: 0 }
        } else {
          hitRail(b, event.normal, m)
        }
        const after = snapshot(s)
        events.push({ kind, id: b.id, rail: event.rail, normal: event.normal, before, after })
        frames.push(before, after)
      }
    } else if (s.time - frames.at(-1)!.time >= m.samplePeriod) {
      frames.push(snapshot(s))
    }
  }

  frames.push(snapshot(s))
  return { frames, events, duration: s.time, status }
}
