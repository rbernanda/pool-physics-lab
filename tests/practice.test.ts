import { describe, expect, it } from 'vitest'
import { L, R, W, dot, maxTip, norm, sub, vec } from '../src/physics/model'
import { freeStart, legal, opposite, practice, straight, tipPoint } from '../src/practice'

describe('free practice setup', () => {
  it('enforces ball separation, rail clearance and all six open mouths', () => {
    const s = freeStart()
    expect(legal(s)).toBe(true)
    const inside = vec(0.4, 1)
    expect(legal({ ...s, cue: inside, object: vec(inside.x + 2 * R, 1) })).toBe(true)
    for (const p of [s.object, vec(R - 0.001, 0.8), vec(0.8, L - R + 0.001), vec(NaN, 0.4)]) {
      expect(legal({ ...s, cue: p })).toBe(false)
    }
    for (const x of [R, W - R]) {
      for (const y of [R, L / 2, L - R]) {
        expect(legal({ ...s, object: vec(x, y) })).toBe(false)
      }
      expect(legal({ ...s, object: vec(x, 0.7) })).toBe(true)
    }
    expect(() => practice({ ...s, cue: s.object })).toThrow(RangeError)
  })

  it('clips an offset radially without changing the intended direction', () => {
    const s = freeStart()
    const tip = vec(-0.6, 0.8)
    expect(legal({ ...s, tip })).toBe(false)
    expect(tipPoint(tip)).toEqual(vec(-0.3, 0.4))
    expect(norm(tipPoint(tip))).toBe(maxTip)
    expect(tipPoint(s.tip)).toEqual(s.tip)
    expect(legal({ ...s, tip: tipPoint(tip) })).toBe(true)
  })

  it('lets actual throw change the pot when only sidespin changes', () => {
    const s = freeStart()
    const other = opposite(s)
    expect(other).toEqual({ ...s, tip: vec(-s.tip.x, s.tip.y) })
    expect(opposite(other)).toEqual(s)
    const a = practice(s)
    const b = practice(other)
    expect(a.status).toBe('rest')
    expect(a.events[0].kind).toBe('ball')
    expect(Math.abs(a.events[0].before.cue.w.x)).toBeLessThan(0.1)
    expect(a.events[0].after.object.v.x).not.toBeCloseTo(b.events[0].after.object.v.x, 3)
    expect(a.frames.at(-1)?.object.gone).toBe(true)
    expect(b.frames.at(-1)?.object.gone).toBe(false)
  })

  it('responds independently to aim, launch speed and sliding friction', () => {
    const s = freeStart()
    const miss = practice({ ...s, angle: Math.PI / 2 })
    expect(miss.status).toBe('rest')
    expect(miss.events.some((e) => e.kind === 'ball')).toBe(false)
    const slow = practice({ ...s, speed: 0.2 })
    expect(slow.events).toHaveLength(0)
    const fast = practice(s)
    const sticky = practice({ ...s, slide: 0.3 })
    expect(fast.events[0].before.cue.v.y).toBeGreaterThan(sticky.events[0].before.cue.v.y)
    expect(fast.events[0].before.cue.w.x).toBeGreaterThan(sticky.events[0].before.cue.w.x)
  })
})

it.each(['draw', 'stop', 'follow'] as const)(
  'full-hit %s pots and moves the cue as expected',
  (kind) => {
    const s = straight(kind)
    expect(legal(s)).toBe(true)
    const shot = practice(s)
    const hit = shot.events[0]
    const last = shot.frames.at(-1)!
    expect(shot.status).toBe('rest')
    expect(hit.kind).toBe('ball')
    expect(last.object.gone).toBe(true)
    expect(last.cue.gone).toBe(false)
    const displacement = sub(last.cue.p, hit.before.cue.p)
    if (kind === 'stop') expect(norm(displacement)).toBeLessThan(0.002)
    if (kind === 'draw') expect(dot(displacement, hit.normal)).toBeLessThan(-0.2)
    if (kind === 'follow') expect(dot(displacement, hit.normal)).toBeGreaterThan(0.2)
  },
)
