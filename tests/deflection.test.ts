import { expect, it } from 'vitest'
import { deflect, defaultStroke, type Stroke } from '../src/physics/deflection'
import { cloth, slip } from '../src/physics/forces'
import { R, add, defaults, inertia, mass, norm, vec, type Ball } from '../src/physics/model'

const right: Stroke = { tip: 0.35, elevation: 6, pivot: 0.36, speed: 2, slide: 0.2 }

it('rejects non-finite and out-of-range inputs before calculating a stroke', () => {
  for (const [key, min, max] of [
    ['speed', 0.5, 4],
    ['slide', 0.1, 0.35],
    ['elevation', 0, 12],
    ['pivot', 0.2, 0.6],
    ['tip', -0.5, 0.5],
  ] as const) {
    for (const value of [NaN, Infinity, -Infinity, min - 0.001, max + 0.001])
      expect(() => deflect({ ...right, [key]: value })).toThrow(RangeError)
    for (const value of [min, max]) expect(() => deflect({ ...right, [key]: value })).not.toThrow()
  }
})

it('reproduces the center-hit rolling speed, stopping distance and travel time', () => {
  const { speed, slide } = right
  const shot = deflect({ ...right, tip: 0, elevation: 0 })
  const rolling = (5 / 7) * speed
  const t = (speed - rolling) / (slide * defaults.gravity)
  const rollDistance = ((speed + rolling) * t) / 2
  const toStop = rolling / (defaults.rolling * defaults.gravity)
  expect(shot.roll.y).toBeCloseTo(rollDistance, 11)
  expect(shot.stop.y).toBeCloseTo(rollDistance + (rolling * toStop) / 2, 11)
  expect(shot.at(shot.roll.y)!.time).toBeCloseTo(t, 10)
  expect(shot.at(shot.stop.y)!.time).toBeCloseTo(t + toStop, 6)
  for (const elevation of [0, 12]) {
    const center = deflect({ ...right, tip: 0, elevation })
    expect(center.angle).toBeCloseTo(0, 12)
    expect(center.at(1)!.x).toBeCloseTo(0, 12)
    expect(center.at(1)!.bend).toBeCloseTo(0, 12)
  }
})

it('projects the initial squirt from the pivot and keeps a level stroke straight', () => {
  for (const pivot of [0.2, 0.36, 0.6]) {
    const level = deflect({ ...right, elevation: 0, pivot })
    const angle = -Math.asin((right.tip * (R + (0.705 * 0.0254) / 2)) / (pivot + R))
    const slope = Math.tan(angle)
    expect(level.angle).toBeCloseTo(Math.atan(slope), 12)
    expect(level.launch.v.x / level.launch.v.y).toBeCloseTo(slope, 12)
    expect(norm(level.launch.v)).toBeCloseTo(right.speed, 12)
    expect(level.launch.w.z).toBeGreaterThan(0)
    for (const distance of [0, 0.1, level.roll.y, 1.8]) {
      const point = level.at(distance)!
      expect(point.straight).toBeCloseTo(slope * distance, 12)
      expect(point.bend).toBeCloseTo(0, 12)
      expect(point.x).toBeCloseTo(slope * distance, 12)
    }
  }
})

// TP B.1 (Alciatore), example pivots derived from the given squirt angles.
// These check units and geometry, not independent equipment measurements.
it.each([
  [14.231, 2.5],
  [20.199, 1.8],
])('reproduces the %s inch pivot example', (inches, degrees) => {
  const shot = deflect({ ...right, tip: 0.51 / 1.125, elevation: 0, pivot: inches * 0.0254 })
  expect((shot.angle * 180) / Math.PI).toBeCloseTo(-degrees, 3)
})

it('uses the angular impulse of the elevated strike, including the lateral kick', () => {
  const { v, w } = deflect(right).launch
  const alpha = (right.elevation * Math.PI) / 180
  const rx = right.tip * R
  const rear = Math.sqrt(R ** 2 - rx ** 2)
  const ry = -rear * Math.cos(alpha)
  const rz = rear * Math.sin(alpha)
  const jx = mass * v.x
  const jy = mass * v.y
  const jz = -jy * Math.tan(alpha)
  expect(inertia * w.x).toBeCloseTo(ry * jz - rz * jy, 12)
  expect(inertia * w.y).toBeCloseTo(rz * jx - rx * jz, 12)
  expect(inertia * w.z).toBeCloseTo(rx * jy - ry * jx, 12)
})

it('reverses the lateral path and spin under mirroring while preserving timing', () => {
  const a = deflect(right)
  const b = deflect({ ...right, tip: -right.tip })
  expect(a.angle).toBeLessThan(0)
  expect(b.angle).toBeCloseTo(-a.angle, 12)
  expect(a.launch.w.y).toBeGreaterThan(0)
  expect(b.launch.w.y).toBeCloseTo(-a.launch.w.y, 12)
  expect(b.launch.w.z).toBeCloseTo(-a.launch.w.z, 12)
  expect(b.roll.y).toBeCloseTo(a.roll.y, 12)
  expect(b.stop.y).toBeCloseTo(a.stop.y, 12)
  for (const distance of [0.05, a.roll.y, 1, 2, a.stop.y]) {
    const p = a.at(distance)!
    const q = b.at(distance)!
    expect(p.bend).toBeGreaterThan(0)
    expect(p.x).toBeCloseTo(p.straight + p.bend, 12)
    expect(q.x).toBeCloseTo(-p.x, 12)
    expect(q.bend).toBeCloseTo(-p.bend, 12)
    expect(q.straight).toBeCloseTo(-p.straight, 12)
    expect(q.time).toBeCloseTo(p.time, 12)
  }
})

it('increases bend with greater elevation, lower speed or earlier grip at fixed distance', () => {
  const base = deflect(right)
  for (const change of [{ elevation: 12 }, { speed: 1.5 }, { slide: 0.35 }]) {
    const adjusted = deflect({ ...right, ...change })
    expect(adjusted.angle).toBeCloseTo(base.angle, 12)
    expect(adjusted.at(1.5)!.bend).toBeGreaterThan(base.at(1.5)!.bend)
  }
  expect(deflect({ ...right, slide: 0.35 }).roll.y).toBeLessThan(base.roll.y)
  expect(deflect({ ...right, elevation: 12 }).at(1.5)!.x).toBeGreaterThan(0)
  expect(deflect({ ...right, speed: 4 }).at(1.5)!.x).toBeLessThan(0)
})

it('turns smoothly into a straight rolling path at the end of sliding', () => {
  const shot = deflect(right)
  const { x, y } = shot.roll
  expect(shot.at(y)!.x).toBeCloseTo(x, 12)
  const slope = (shot.stop.x - x) / (shot.stop.y - y)
  const h = 1e-5
  expect((x - shot.at(y - h)!.x) / h).toBeCloseTo(slope, 5)
  expect((shot.at(y + h)!.x - x) / h).toBeCloseTo(slope, 9)
  expect(shot.at(y + 1)!.x).toBeCloseTo(x + slope, 12)
})

it('samples without state drift and leaves impossible measurement planes unreported', () => {
  const shot = deflect({ ...defaultStroke, speed: 0.5 })
  for (const y of [-1e-8, NaN, Infinity, shot.stop.y + 1e-8, 1]) expect(shot.at(y)).toBeUndefined()
  expect(shot.at(0)!.time).toBeCloseTo(0, 12)
  const first = shot.at(0.1)
  expect(shot.at(shot.stop.y)!.x).toBeCloseTo(shot.stop.x, 12)
  expect(shot.at(0.1)).toEqual(first)
  expect(deflect({ ...defaultStroke, speed: 0.5 }).at(0.1)).toEqual(first)
})

// Independently advance the existing cloth law in small intervals. The
// trapezoidal position integral is exact within a constant-acceleration phase.
function integrate(launch: Ball, slide: number, duration: number) {
  const model = { ...defaults, slide }
  const b = structuredClone(launch)
  const steps = Math.ceil(duration / (defaults.step / 4))
  const dt = duration / steps
  for (let i = 0; i < steps; i++) {
    const previous = b.v
    cloth(b, dt, model)
    b.p = add(b.p, add(previous, b.v), dt / 2)
  }
  return b
}

it('agrees with independent cloth integration before, at and after the transition', () => {
  for (const stroke of [right, { ...right, tip: -0.5, elevation: 12, speed: 4, slide: 0.1 }]) {
    const shot = deflect(stroke)
    expect(shot.launch.p).toEqual(vec())
    for (const distance of [0.05, shot.roll.y, shot.roll.y + 1]) {
      const point = shot.at(distance)!
      const b = integrate(shot.launch, stroke.slide, point.time)
      expect(b.p.x).toBeCloseTo(point.x, 6)
      expect(b.p.y).toBeCloseTo(distance, 6)
      if (distance >= shot.roll.y) expect(norm(slip(b))).toBeCloseTo(0, 9)
    }
  }
})
