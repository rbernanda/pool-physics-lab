import { expect, it } from 'vitest'
import { ball, vec, type Contact } from '@/physics/model'
import { multiBall, type MultiBallContact } from '@/physics/multi-model'
import {
  closestOnSegment,
  forwardSpin,
  incidence,
  rpm,
  throwDegrees,
  throwDegreesMulti,
} from '@/physics/kinematics'

it('computes forward spin, rpm, and incidence angles accurately', () => {
  expect(rpm(2 * Math.PI)).toBeCloseTo(60, 10)
  // Rolling along +Y has angular velocity along -X (perp((0,1)) = (-1,0))
  expect(forwardSpin(vec(-10, 0), vec(0, 2))).toBeCloseTo(10, 10)
  expect(forwardSpin(vec(10, 0), vec(0, 2))).toBeCloseTo(-10, 10)
  expect(incidence(vec(0, 0), vec(0, -1))).toBeNull()
  expect(incidence(vec(1, -1), vec(0, -1))).toBeCloseTo(45, 10)
  expect(incidence(vec(0, -3), vec(0, -1))).toBeCloseTo(0, 10)
})

it('computes signed throw angle and closest point on a segment', () => {
  const contact: Contact = {
    kind: 'ball',
    id: 'cue',
    normal: vec(0, 1),
    before: { time: 0, cue: ball(vec()), object: ball(vec()) },
    after: { time: 0, cue: ball(vec()), object: ball(vec(), vec(-1, 1)) },
  }
  expect(throwDegrees(contact)).toBeCloseTo(45, 10)

  const mid = closestOnSegment(vec(1, 2), vec(0, 0), vec(2, 0))
  expect(mid.point).toEqual(vec(1, 0))
  expect(mid.distance).toBeCloseTo(2, 10)

  const clamped = closestOnSegment(vec(-5, 0), vec(0, 0), vec(2, 0))
  expect(clamped.point).toEqual(vec(0, 0))
  expect(clamped.distance).toBeCloseTo(5, 10)

  const multiContact: MultiBallContact = {
    kind: 'ball',
    a: 'cue',
    b: '2',
    normal: vec(0, 1),
    before: { time: 0, balls: [multiBall('cue', vec()), multiBall('2', vec())] },
    after: { time: 0, balls: [multiBall('cue', vec()), multiBall('2', vec(), vec(-1, 1))] },
  }
  expect(throwDegreesMulti(multiContact)).toBeCloseTo(45, 10)
})
