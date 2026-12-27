import { describe, expect, it } from 'vitest'
import { L, R, W, vec } from '../src/physics/model'
import { freeStart, opposite, practice, straight } from '../src/practice'
import { evaluateZone, moveZone, zoneFor } from '../src/zone'

describe('position targets', () => {
  it('clamps radius and position together, leaving the original target unchanged', () => {
    const zone = zoneFor('cut')
    const small = moveZone(zone, vec(-1, L), 0.01)
    expect(small.radius).toBe(0.08)
    expect(small.center.x).toBeCloseTo(R + 0.08)
    expect(small.center.y).toBeCloseTo(L - R - 0.08)
    const large = moveZone(small, vec(W, -5), 0.3)
    expect(large.radius).toBe(0.24)
    expect(large.center.x).toBeCloseTo(W - R - 0.24)
    expect(large.center.y).toBeCloseTo(R + 0.24)
    expect(moveZone(large, vec(0.5, 1))).toEqual({ center: vec(0.5, 1), radius: 0.24 })
    expect(zone).toEqual(zoneFor('cut'))
    expect(moveZone(zone, vec(NaN, 1))).toEqual(zone)
  })

  it.each([
    ['cut', 3.2],
    ['draw', 2.3],
    ['stop', 2.1],
    ['follow', 1.6],
  ] as const)('makes the %s target reachable with power alone', (kind, speed) => {
    const setup = kind === 'cut' ? freeStart() : straight(kind)
    const zone = zoneFor(kind)
    expect(zone.radius).toBe(0.16)
    expect(moveZone(zone, zone.center)).toEqual(zone)
    expect(evaluateZone(practice(setup), zone).status).toBe(kind === 'stop' ? 'success' : 'outside')
    const solved = evaluateZone(practice({ ...setup, speed }), zone)
    expect(solved.status).toBe('success')
    expect(solved.distance).toBeLessThan(zone.radius)
  })

  it('counts the cue center on the rim, but not one millimeter farther away', () => {
    const shot = practice(straight('stop'))
    const { x, y } = shot.frames.at(-1)!.cue.p
    const zone = { center: vec(x, y + 0.16), radius: 0.16 }
    const onRim = evaluateZone(shot, zone)
    expect(onRim.status).toBe('success')
    expect(onRim.distance).toBeCloseTo(zone.radius, 12)
    const outside = evaluateZone(shot, moveZone(zone, vec(x, y + 0.161)))
    expect(outside.status).toBe('outside')
    expect(outside.distance).toBeCloseTo(0.161, 12)
  })

  it('requires contact and a pot even if the cue comes to rest in the zone', () => {
    const miss = practice({ ...freeStart(), speed: 0.2 })
    const noPot = practice(opposite(freeStart()))
    for (const [shot, status] of [
      [miss, 'miss'],
      [noPot, 'noPot'],
    ] as const) {
      const zone = moveZone(zoneFor('cut'), shot.frames.at(-1)!.cue.p)
      expect(evaluateZone(shot, zone)).toEqual({ status, distance: 0 })
    }
  })

  it('does not report a finishing distance after a scratch or an incomplete simulation', () => {
    const shot = practice({ ...straight('draw'), speed: 2.6 })
    expect(shot.frames.at(-1)!.object.gone).toBe(true)
    const zone = zoneFor('draw')
    expect(evaluateZone(shot, zone)).toEqual({ status: 'scratch' })
    for (const status of ['timeout', 'interrupted'] as const) {
      expect(evaluateZone({ ...shot, status }, zone)).toEqual({ status: 'incomplete' })
    }
  })
})
