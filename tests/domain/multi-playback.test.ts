import { describe, expect, it } from 'vitest'
import { vec } from '@/physics/model'
import { ballById, multiBall } from '@/physics/multi-model'
import { simulateMulti } from '@/physics/multi-simulate'
import { multiFrameAt, sampleMulti } from '@/domain/multi-playback'

describe('multi-ball playback interpolation', () => {
  it('selects post-impulse snapshots on timestamp ties and interpolates ball positions smoothly', () => {
    const result = simulateMulti([
      multiBall('cue', vec(0.5, 0.6), vec(0, 2.2)),
      multiBall('1', vec(0.5, 1.1)),
      multiBall('2', vec(0.9, 1.5)),
    ])

    const hit = result.events.find((e) => e.kind === 'ball')!
    const indexAtHit = multiFrameAt(result, hit.before.time)
    expect(result.frames[indexAtHit]).toBe(hit.after)

    // Midpoint between launch and first ball hit
    const midTime = hit.before.time / 2
    const sampled = sampleMulti(result, midTime)
    expect(sampled.time).toBeCloseTo(midTime, 10)
    const cue = ballById(sampled, 'cue')!
    expect(cue.p.y).toBeGreaterThan(0.6)
    expect(cue.p.y).toBeLessThan(hit.before.balls[0].p.y)
    // Stationary 2-ball stays pinned
    expect(ballById(sampled, '2')!.p).toEqual(vec(0.9, 1.5))

    // Sampling at or beyond duration returns final resting snapshot
    expect(sampleMulti(result, result.duration + 1)).toBe(result.frames.at(-1))
  })
})
