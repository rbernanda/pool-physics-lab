import { describe, expect, it } from 'vitest'
import { R, ball, defaults, launch, norm, sub, vec } from '@/physics/model'
import { modelForPreset, tablePresetIds } from '@/physics/presets'
import { ballById, multiBall, totalEnergy, withBallId, type MultiBall } from '@/physics/multi-model'
import { simulate } from '@/physics/simulate'
import { simulateMulti } from '@/physics/multi-simulate'
import { guidedModel, positions } from '@/domain/scenarios'
import { straight } from '@/domain/practice'

const energyTolerance = 1e-12

function mirrorBall(b: MultiBall, tableWidth: number): MultiBall {
  return {
    id: b.id,
    p: vec(tableWidth - b.p.x, b.p.y),
    v: vec(-b.v.x, b.v.y),
    w: { x: b.w.x, y: -b.w.y, z: -b.w.z },
    gone: b.gone,
  }
}

describe('simulateMulti (planar-2)', () => {
  it.each([0, 1, 2, 3, 4, 5])(
    'matches planar-1 bit-for-bit across all 2-ball guided layouts for pair %i',
    (index) => {
      for (const mirror of [false, true]) {
        for (const side of ['left', 'right'] as const) {
          const { impact, object } = positions({ index, mirror, side })
          const spin = 55 * (side === 'right' ? 1 : -1)
          const cue = ball(impact, vec(0, 3.3), spin)
          const obj = ball(object)

          const legacy = simulate(cue, obj, guidedModel)
          const multi = simulateMulti(
            [withBallId('cue', cue), withBallId('object', obj)],
            guidedModel,
          )

          expect(multi.status).toBe(legacy.status)
          expect(multi.duration).toBeCloseTo(legacy.duration, 12)
          expect(multi.events).toHaveLength(legacy.events.length)
          expect(multi.frames).toHaveLength(legacy.frames.length)

          multi.events.forEach((ev, i) => {
            const ref = legacy.events[i]
            expect(ev.kind).toBe(ref.kind)
            expect(ev.before.time).toBeCloseTo(ref.before.time, 12)
            expect(ballById(ev.after, 'cue')).toMatchObject(ref.after.cue)
            expect(ballById(ev.after, 'object')).toMatchObject(ref.after.object)
          })
        }
      }
    },
  )

  it.each(['draw', 'stop', 'follow'] as const)(
    'matches planar-1 on straight %s practice shots',
    (kind) => {
      const s = straight(kind)
      const cue = launch(s.cue, s.angle, s.speed, s.tip)
      const obj = ball(s.object)

      const legacy = simulate(cue, obj, { slide: s.slide })
      const multi = simulateMulti([withBallId('cue', cue), withBallId('object', obj)], {
        slide: s.slide,
      })

      expect(multi.status).toBe('rest')
      expect(multi.duration).toBeCloseTo(legacy.duration, 12)
      const lastMulti = multi.frames.at(-1)!
      const lastLegacy = legacy.frames.at(-1)!
      expect(ballById(lastMulti, 'cue')?.p.x).toBeCloseTo(lastLegacy.cue.p.x, 12)
      expect(ballById(lastMulti, 'cue')?.p.y).toBeCloseTo(lastLegacy.cue.p.y, 12)
      expect(ballById(lastMulti, 'object')?.gone).toBe(lastLegacy.object.gone)
    },
  )

  it('transfers momentum through a 5-ball frozen Newton cradle without stalling', () => {
    const startY = 1.0
    const balls: MultiBall[] = [
      multiBall('cue', vec(0.6, startY - 0.15), vec(0, 2.2)),
      multiBall('1', vec(0.6, startY)),
      multiBall('2', vec(0.6, startY + 2 * R)),
      multiBall('3', vec(0.6, startY + 4 * R)),
      multiBall('4', vec(0.6, startY + 6 * R)),
    ]

    const result = simulateMulti(balls, { ballBounce: 1, ballGrip: 0 })
    expect(result.status).toBe('rest')

    const ballHits = result.events.filter((e) => e.kind === 'ball')
    expect(ballHits.slice(0, 4).map((e) => `${e.a}-${e.b}`)).toEqual(['cue-1', '1-2', '2-3', '3-4'])

    const end = result.frames.at(-1)!
    expect(ballById(end, '4')!.p.y).toBeGreaterThan(ballById(end, '3')!.p.y + 0.4)
    for (const ev of result.events) {
      expect(totalEnergy(ev.after)).toBeLessThanOrEqual(totalEnergy(ev.before) + energyTolerance)
    }
  })

  it('splits a symmetric frozen 3-ball triangle cluster and conserves energy', () => {
    const apex = vec(0.635, 1.4)
    const rowDy = Math.sqrt(3) * R
    const balls: MultiBall[] = [
      multiBall('cue', vec(0.635, 0.9), vec(0, 2.8)),
      multiBall('1', apex),
      multiBall('2', vec(apex.x - R, apex.y + rowDy)),
      multiBall('3', vec(apex.x + R, apex.y + rowDy)),
    ]

    const result = simulateMulti(balls)
    expect(result.status).toBe('rest')
    const end = result.frames.at(-1)!
    const b2 = ballById(end, '2')!
    const b3 = ballById(end, '3')!
    expect(b2.p.x).toBeLessThan(apex.x - 0.1)
    expect(b3.p.x).toBeGreaterThan(apex.x + 0.1)
    for (const ev of result.events) {
      expect(totalEnergy(ev.after)).toBeLessThanOrEqual(totalEnergy(ev.before) + energyTolerance)
    }
  })

  it.each(tablePresetIds)(
    'preserves horizontal mirror symmetry and energy bounds on %s multi-ball layouts',
    (preset) => {
      const m = modelForPreset(preset)
      const balls: MultiBall[] = [
        withBallId(
          'cue',
          launch(vec(m.tableWidth * 0.35, m.tableLength * 0.25), 0.18, 2.9, vec(0.25, -0.15)),
        ),
        multiBall('1', vec(m.tableWidth * 0.46, m.tableLength * 0.56)),
        multiBall('2', vec(m.tableWidth * 0.62, m.tableLength * 0.72)),
        multiBall('blocker', vec(m.tableWidth * 0.24, m.tableLength * 0.64)),
      ]
      const mirrored = balls.map((b) => mirrorBall(b, m.tableWidth))

      const a = simulateMulti(balls, m)
      const b = simulateMulti(mirrored, m)

      expect(a.status).toBe('rest')
      expect(b.status).toBe('rest')
      expect(a.events).toHaveLength(b.events.length)

      a.events.forEach((ev, idx) => {
        const rev = b.events[idx]
        expect(ev.kind).toBe(rev.kind)
        expect(ev.before.time).toBeCloseTo(rev.before.time, 7)
        expect(totalEnergy(ev.after)).toBeLessThanOrEqual(totalEnergy(ev.before) + energyTolerance)
        for (const ballA of ev.after.balls) {
          const ballB = ballById(rev.after, ballA.id)!
          expect(ballA.gone).toBe(ballB.gone)
          expect(ballA.p.x + ballB.p.x).toBeCloseTo(m.tableWidth, 7)
          expect(ballA.p.y).toBeCloseTo(ballB.p.y, 7)
        }
      })
    },
  )

  it('pockets two balls sequentially into the same corner without phantom collision', () => {
    const m = modelForPreset('9ft-club')
    const balls: MultiBall[] = [
      multiBall('cue', vec(0.5, m.tableLength - 0.5), vec(-1.5, 1.5)),
      multiBall('1', vec(0.25, m.tableLength - 0.25), vec(-2.5, 2.5)),
    ]

    const result = simulateMulti(balls, m)
    expect(result.status).toBe('rest')
    const pocketedIds = result.events.flatMap((e) => (e.kind === 'pocket' ? [e.id] : []))
    expect(pocketedIds).toEqual(['1', 'cue'])
    expect(result.events.some((e) => e.kind === 'ball')).toBe(false)
    const end = result.frames.at(-1)!
    expect(ballById(end, '1')?.gone).toBe(true)
    expect(ballById(end, 'cue')?.gone).toBe(true)
  })

  it('rejects duplicate or empty IDs, settles immediately when idle, and stays deterministic', () => {
    expect(() =>
      simulateMulti([multiBall('1', vec(0.5, 0.5)), multiBall('1', vec(0.7, 0.5))]),
    ).toThrow(RangeError)
    expect(() => simulateMulti([multiBall('', vec(0.5, 0.5))])).toThrow(RangeError)

    const idle = simulateMulti([multiBall('cue', vec(0.5, 0.5)), multiBall('1', vec(0.7, 0.9))])
    expect(idle.status).toBe('rest')
    expect(idle.duration).toBe(0)
    expect(idle.events).toHaveLength(0)

    const setup = [
      withBallId('cue', launch(vec(0.4, 0.6), 0.12, 2.4, vec(-0.2, 0.1))),
      multiBall('1', vec(0.49, 1.2)),
      multiBall('2', vec(0.58, 1.7)),
    ]
    const first = simulateMulti(setup)
    const second = simulateMulti(setup)
    expect(first).toEqual(second)
    expect(norm(sub(ballById(first.frames.at(-1)!, 'cue')!.p, vec(0.4, 0.6)))).toBeGreaterThan(0.1)
    expect(defaults.tableWidth).toBe(1.27)
  })
})
