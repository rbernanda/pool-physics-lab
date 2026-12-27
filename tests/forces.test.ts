import { describe, expect, it } from 'vitest'
import {
  R,
  add,
  ball,
  defaults,
  dot,
  energy,
  launch,
  maxTip,
  norm,
  normals,
  perp,
  scale,
  vec,
} from '../src/physics/model'
import { cloth, hitBall, hitRail, railEffect, slip } from '../src/physics/forces'

const elastic = { ...defaults, ballBounce: 1, ballGrip: 0 }
const energyTolerance = 1e-12 // joules, absolute floating-point allowance per contact

describe('launch and cloth', () => {
  it('rotates the tip basis with the shooter and caps a combined offset', () => {
    const up = launch(vec(), 0, 2, vec(0.3, 0.4))
    const right = launch(vec(), Math.PI / 2, 2, vec(0.6, 0.8))
    expect(up.w.z).toBeGreaterThan(0)
    expect(up.w.x).toBeLessThan(0)
    expect(right.w.z).toBeCloseTo(up.w.z, 10)
    expect(right.w.y).toBeCloseTo(-up.w.x, 10)
    expect(right.w.x).toBeCloseTo(0, 10)
    expect(Math.hypot(norm(right.w), right.w.z)).toBeCloseTo((2.5 * 2 * maxTip) / R, 10)
  })

  it('transitions from a center hit into rolling at 5/7 speed, then stops', () => {
    const b = launch(vec(), 0, 2, vec())
    const transition = 2 / (3.5 * defaults.gravity * defaults.slide)
    cloth(b, transition, defaults)
    expect(b.v.y).toBeCloseTo((2 * 5) / 7, 10)
    expect(norm(slip(b))).toBeCloseTo(0, 10)
    cloth(b, 1, defaults)
    expect(b.v.y).toBeCloseTo((2 * 5) / 7 - defaults.gravity * defaults.rolling, 10)
    cloth(b, 20, defaults)
    expect(energy(b)).toBe(0)
  })

  it('wears off backspin and decays signed sidespin without reversing it', () => {
    const b = launch(vec(), 0, 1, vec(-0.2, -0.2))
    const initial = b.w.z
    expect(b.w.x).toBeGreaterThan(0)
    cloth(b, 0.3, defaults)
    expect(b.w.x).toBeLessThan(0)
    expect(b.w.z).toBeCloseTo(initial + 0.3 * defaults.sideDecay, 10)
    cloth(b, 10, defaults)
    expect(b.w.z).toBe(0)
  })
})

describe('ball contacts', () => {
  it.each([-0.4, 0, 0.4])(
    'transfers full-hit momentum and retains vertical tip offset %s effects',
    (tip) => {
      const cue = launch(vec(), 0, 2, vec(0, tip))
      const object = ball(vec(0, 2 * R))
      const before = energy(cue)
      hitBall(cue, object, elastic)
      expect(norm(cue.v)).toBe(0)
      expect(object.v).toEqual(vec(0, 2))
      expect(Math.abs(energy(cue) + energy(object) - before)).toBeLessThan(energyTolerance)
      cloth(cue, 0.05, defaults)
      expect(Math.sign(cue.v.y)).toBe(Math.sign(tip))
    },
  )

  it('separates ideal stun velocities at right angles on a cut', () => {
    const n = vec(-0.6, 0.8)
    const c = ball(vec(), vec(0, 2))
    const o = ball(scale(n, 2 * R))
    hitBall(c, o, elastic)
    expect(dot(c.v, o.v)).toBeCloseTo(0, 10)
    expect(dot(o.v, n)).toBeCloseTo(1.6, 10)
    expect(c.v.x).toBeGreaterThan(0)
  })

  it('throws the object left on a straight right-spin shot and transfers opposite spin', () => {
    const c = ball(vec(), vec(0, 2), 20)
    const o = ball(vec(0, 2 * R))
    hitBall(c, o, defaults)
    expect(o.v.x).toBeLessThan(0)
    expect(o.w.z).toBeLessThan(0)
    expect(c.w.z).toBeCloseTo(20 + o.w.z, 10)
    expect(add(c.v, o.v)).toEqual(vec(0, 2))
    const outgoing = structuredClone([c, o])
    hitBall(c, o, defaults)
    expect([c, o]).toEqual(outgoing)
  })
})

describe('local cushion effects for identical up-right entries', () => {
  it.each(['right', 'far'] as const)('orders angles from the %s cushion normal', (rail) => {
    const n = normals[rail]
    function rebound(side: number, effect: string) {
      const b = ball(vec(), vec(1, 1), side)
      expect(railEffect(b, n)).toBe(effect)
      hitRail(b, n, defaults)
      expect(b.w.z).not.toBe(side)
      expect(dot(b.v, n)).toBeCloseTo(defaults.railBounce, 10)
      const outgoing = structuredClone(b)
      hitRail(b, n, defaults)
      expect(b).toEqual(outgoing)
      return Math.atan2(Math.abs(dot(b.v, perp(n))), dot(b.v, n))
    }
    const runningSide = rail === 'right' ? -12 : 12
    const reference = rebound(0, 'netral')
    expect(rebound(runningSide, 'running')).toBeGreaterThan(reference)
    expect(rebound(-runningSide, 'reverse')).toBeLessThan(reference)
    expect(railEffect(ball(vec(), scale(n, -1), 12), n)).toBe('netral')
  })
})

it('limits tangential impulses and never adds kinetic energy across grip and slip regimes', () => {
  for (const speed of [0.1, 1, 5]) {
    for (const side of [-150, -1, 0, 1, 150]) {
      const c = ball(vec(), vec(speed, 1), side)
      const o = ball(vec(2 * R, 0), vec(0, -0.3), -10)
      c.w.y = 35
      const before = energy(c) + energy(o)
      const railBall = structuredClone(c)
      hitRail(railBall, normals.right, defaults)
      expect(energy(railBall)).toBeLessThanOrEqual(energy(c) + energyTolerance)
      expect(Math.abs(railBall.v.y - 1)).toBeLessThanOrEqual(
        defaults.railGrip * (speed - railBall.v.x) + 1e-12,
      )
      hitBall(c, o, defaults)
      expect(energy(c) + energy(o)).toBeLessThanOrEqual(before + energyTolerance)
      expect(Math.abs(c.v.y - 1)).toBeLessThanOrEqual(defaults.ballGrip * o.v.x + 1e-12)
      const after = energy(c)
      cloth(c, defaults.step, defaults)
      expect(energy(c)).toBeLessThanOrEqual(after + energyTolerance)
    }
  }
})
