import { expect, it } from 'vitest'
import { ghostContact } from '../src/ghost'
import { L, R, W, dot, norm, sub, vec, type Point } from '../src/physics/model'
import { freeStart, opposite, practice, straight, type Setup } from '../src/practice'

function mirror(s: Setup): Setup {
  const reflect = (p: Point) => vec(W - p.x, p.y)
  return { ...opposite(s), cue: reflect(s.cue), object: reflect(s.object), angle: -s.angle }
}

const kick = {
  ...freeStart(),
  cue: vec(0.5, 2.2),
  object: vec(0.52, 1.95),
  tip: vec(0.09, 0.05),
  speed: 2.6,
}

it('anchors the ghost at the incoming cue center and keeps a geometric tangent despite throw', () => {
  const shot = practice(freeStart())
  const hit = ghostContact(shot)!
  expect(hit.event).toBe(shot.events[0])
  expect(hit.center).toBe(hit.event.before.cue.p)
  expect(hit.object).toBe(hit.event.before.object.p)
  expect(norm(sub(hit.object, hit.center))).toBeCloseTo(2 * R, 12)
  expect(hit.normal).toBe(hit.event.normal)
  expect(hit.railFirst).toBe(false)
  expect(hit.roll).toBe('stun')
  expect(hit.cutDeg).toBeCloseTo((Math.atan(0.93) * 180) / Math.PI, 9)
  expect(hit.throwDeg).toBeLessThan(0)
  expect(dot(hit.normal, hit.tangent)).toBeCloseTo(0, 13)
  expect(norm(hit.tangent)).toBeCloseTo(1, 13)
  expect(dot(hit.tangent, hit.event.before.cue.v)).toBeGreaterThan(0)
  expect(Math.abs(dot(hit.normal, hit.event.after.cue.v))).toBeGreaterThan(0.01)
})

it.each([freeStart(), kick])('mirrors cuts, tangent direction, spin and signed throw', (setup) => {
  const a = ghostContact(practice(setup))!
  const b = ghostContact(practice(mirror(setup)))!
  expect(b.center.x).toBeCloseTo(W - a.center.x, 10)
  expect(b.center.y).toBeCloseTo(a.center.y, 10)
  expect(b.cutDeg).toBeCloseTo(a.cutDeg, 9)
  expect(b.throwDeg).toBeCloseTo(-a.throwDeg, 9)
  expect(b.roll).toBe(a.roll)
  for (const k of ['normal', 'tangent'] as const) {
    expect(b[k].x).toBeCloseTo(-a[k].x, 10)
    expect(b[k].y).toBeCloseTo(a[k].y, 10)
  }
})

it('measures entry after the first rail, even when the object starts behind the cue', () => {
  const shot = practice(kick)
  const hit = ghostContact(shot)!
  expect(shot.events[0].kind).toBe('rail')
  expect(hit.railFirst).toBe(true)
  expect(hit.event).toBe(shot.events[1])
  const v = hit.event.before.cue.v
  expect(v.y).toBeLessThan(0)
  expect(hit.cutDeg).toBeCloseTo((Math.acos(dot(v, hit.normal) / norm(v)) * 180) / Math.PI, 10)
  expect(dot(hit.tangent, v)).toBeGreaterThan(0)
})

it.each(['draw', 'follow'] as const)(
  'recognizes a full %s hit with no tangential entry',
  (kind) => {
    const hit = ghostContact(practice(straight(kind)))!
    expect(hit.full).toBe(true)
    expect(hit.cutDeg).toBe(0)
    expect(hit.roll).toBe(kind)
    expect(hit.throwDeg).toBeCloseTo(0, 10)
    expect(norm(hit.tangent)).toBeCloseTo(1, 12)
    expect(dot(hit.normal, hit.tangent)).toBeCloseTo(0, 12)
    expect(dot(hit.tangent, hit.event.before.cue.v)).toBeCloseTo(0, 12)
  },
)

it('distinguishes a shallow grazing contact from a near miss', () => {
  const setup = { ...freeStart(), cue: vec(0.5, 1), speed: 1, tip: vec() }
  const atOffset = (offset: number) =>
    ghostContact(
      practice({
        ...setup,
        object: vec(setup.cue.x + 2 * R + offset, 1.2),
      }),
    )
  const hit = atOffset(-1e-9)!
  expect(hit.cutDeg).toBeGreaterThan(89.9)
  expect(hit.cutDeg).toBeLessThan(90)
  expect(Number.isFinite(hit.throwDeg)).toBe(true)
  expect(dot(hit.normal, hit.tangent)).toBeCloseTo(0, 12)
  expect(atOffset(1e-6)).toBeUndefined()
})

it('does not invent contact geometry for an early stop or a scratch before impact', () => {
  const stop = practice({ ...freeStart(), speed: 0.2 })
  expect(stop.events).toHaveLength(0)
  expect(ghostContact(stop)).toBeUndefined()
  const scratch = practice({ ...freeStart(), cue: vec(0.5, L / 2), tip: vec(), angle: Math.PI / 2 })
  expect(scratch.events[0].kind).toBe('pocket')
  expect(ghostContact(scratch)).toBeUndefined()
})
