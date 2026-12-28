import { expect, it } from 'vitest'
import { ghostContact } from '@/domain/ghost'
import { railEffect } from '@/physics/forces'
import { incidence } from '@/physics/kinematics'
import { R, W, dot, norm, sub, unit, vec } from '@/physics/model'
import { legal, opposite, practice } from '@/domain/practice'
import { protocolSetup } from '@/features/validation/protocols'
import { protocols } from '@/features/validation/types'

it.each(protocols)('provides a legal repeatable %s validation shot through rest', (id) => {
  const setup = protocolSetup(id)
  const shot = practice(setup)
  expect(legal(setup)).toBe(true)
  expect(shot.status).toBe('rest')
  expect(shot.frames.at(-1)!.cue.gone).toBe(false)
  expect(practice(protocolSetup(id)).events).toEqual(shot.events)
})

it('keeps the straight line fixed and changes only the tip to reverse, stop or follow', () => {
  const stop = protocolSetup('stop')
  const displacement = (kind: 'draw' | 'stop' | 'follow') => {
    const setup = protocolSetup(kind)
    expect({ ...setup, tip: stop.tip }).toEqual(stop)
    expect(setup.tip.x).toBe(0)
    const shot = practice(setup)
    expect(shot.events.map((e) => e.kind)).toEqual(['ball', 'pocket'])
    const hit = ghostContact(shot)!
    expect(hit.full).toBe(true)
    expect(shot.frames.at(-1)!.object.gone).toBe(true)
    const direction = unit(sub(setup.object, setup.cue))
    return dot(direction, sub(shot.frames.at(-1)!.cue.p, hit.center))
  }
  expect(displacement('draw')).toBeLessThan(-0.1)
  expect(Math.abs(displacement('stop'))).toBeLessThan(0.001)
  expect(displacement('follow')).toBeGreaterThan(0.1)
})

it('isolates a 30° cut with zero sidespin and measurable rightward throw', () => {
  const shot = practice(protocolSetup('cut'))
  const hit = ghostContact(shot)!
  expect(shot.events).toHaveLength(1)
  expect(hit.event.before.cue.w.z).toBe(0)
  expect(hit.cutDeg).toBeCloseTo(30, 8)
  expect(hit.throwDeg).toBeLessThan(-1)
  expect(hit.throwDeg).toBeGreaterThan(-5)
})

it('compares a single right-rail rebound with identical linear entry and opposite spin', () => {
  const left = protocolSetup('left')
  const right = protocolSetup('right')
  expect(opposite(left)).toEqual(right)
  const rebounds = [left, { ...left, tip: vec() }, right].map((setup) => {
    const shot = practice(setup)
    expect(shot.events).toHaveLength(1)
    const event = shot.events[0]
    expect(event).toMatchObject({ kind: 'rail', rail: 'right', id: 'cue' })
    expect(event.before.cue.p.x).toBeCloseTo(W - R, 10)
    expect(incidence(event.before.cue.v, event.normal)).toBeCloseTo(30, 8)
    expect(shot.frames.at(-1)!.object.p).toEqual(left.object)
    return event
  })
  const [a, , b] = rebounds
  expect(a.before.cue.p).toEqual(b.before.cue.p)
  expect(a.before.cue.v).toEqual(b.before.cue.v)
  expect(norm(a.before.cue.v)).toBeGreaterThan(0)
  expect(a.before.cue.w.z).toBeLessThan(0)
  expect(a.before.cue.w.z).toBe(-b.before.cue.w.z)
  expect(rebounds.map((e) => railEffect(e.before.cue, e.normal))).toEqual([
    'running',
    'netral',
    'reverse',
  ])
  const [running, neutral, reverse] = rebounds.map((e) => incidence(e.after.cue.v, e.normal)!)
  expect(running).toBeGreaterThan(neutral)
  expect(neutral).toBeGreaterThan(reverse)
})
