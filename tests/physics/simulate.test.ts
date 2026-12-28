import { expect, it } from 'vitest'
import { R, W, L, vec, ball, norm, sub, energy, launch } from '@/physics/model'
import { simulate } from '@/physics/simulate'
import { contacts, initial, positions, guidedModel, guided, validate } from '@/domain/scenarios'
import { format, signed } from '@/shared/format'
import { grade, question } from '@/features/prediction/scoring'
it('reproduces the ideal no-loss regression, independent of gameplay tuning', () => {
  const p = positions(initial)
  const ideal = simulate(ball(p.cue, vec(0, 3)), ball(p.object), {
    ...guidedModel,
    railBounce: 1,
    railGrip: 0,
    slide: 0,
    rolling: 0,
    sideDecay: 0,
    limit: 1,
  })
  const [a, b] = contacts(ideal)
  expect(norm(sub(a.before.cue.p, vec(1.241425, 2.092656)))).toBeLessThan(0.001)
  expect(Math.abs((b.before.cue.p.x * 4) / W - 2.49177)).toBeLessThan(0.01)
})
it.each([0, 1, 2, 3, 4, 5])(
  'pots, orders, conserves energy and mirrors both spins for pair %i',
  (index) => {
    for (const side of ['left', 'right'] as const) {
      const l = { index, side, mirror: false }
      const mirror = {
        ...l,
        mirror: true,
        side: side === 'right' ? ('left' as const) : ('right' as const),
      }
      const a = guided(l),
        b = guided(mirror)
      expect(validate(a, l)).toBeUndefined()
      expect(validate(b, mirror)).toBeUndefined()
      expect(a.events).toHaveLength(b.events.length)
      a.events.forEach((e, i) => {
        const f = b.events[i]
        expect(e.before.time).toBeCloseTo(f.before.time, 7)
        for (const id of ['cue', 'object'] as const) {
          expect(e.before[id].p.x + f.before[id].p.x).toBeCloseTo(W, 7)
          expect(e.before[id].p.y).toBeCloseTo(f.before[id].p.y, 7)
        }
        expect(energy(e.after.cue) + energy(e.after.object)).toBeLessThanOrEqual(
          energy(e.before.cue) + energy(e.before.object) + 1e-12,
        )
      })
    }
  },
)
it('detects a fast full hit within a step and avoids separating repeats', () => {
  const r = simulate(ball(vec(0.5, 1), vec(0, 50)), ball(vec(0.5, 1.08)), { limit: 0.002 })
  expect(r.events.map((e) => e.kind)).toEqual(['ball'])
  expect(r.events[0].before.cue.p.y).toBeCloseTo(1.08 - 2 * R, 10)
  expect(r.status).toBe('timeout')
})
it('captures side and corner scratches before rail response and settles', () => {
  for (const c of [ball(vec(0.2, L / 2), vec(-2, 0)), ball(vec(0.2, 0.2), vec(-2, -2))]) {
    const r = simulate(c, ball(vec(0.7, 1)))
    expect(r.events.map((e) => e.kind)).toEqual(['pocket'])
    expect(r.status).toBe('rest')
    expect(r.frames.at(-1)?.cue.gone).toBe(true)
  }
})
it('residual rotation on a stationary ball can cause motion and eventually rests', () => {
  const c = ball(vec(0.5, 1))
  c.w.x = 24
  const r = simulate(c, ball(vec(0.8, 1)))
  expect(r.frames.at(-1)!.cue.p.y).toBeLessThan(1)
  expect(r.status).toBe('rest')
})
it('decays sidespin and develops roll with distance, deterministically', () => {
  const shoot = (y: number) => simulate(launch(vec(0.5, 0.4), 0, 2, vec(0.2, 0)), ball(vec(0.5, y)))
  const a = shoot(0.7),
    b = shoot(1.3)
  expect(b).toEqual(shoot(1.3))
  expect(b.events[0].before.cue.w.z).toBeLessThan(a.events[0].before.cue.w.z)
  expect(b.events[0].before.cue.w.x).toBeLessThan(0)
})
it('scores from distinct cue contacts, rejects invalid events, localizes signed errors', () => {
  const r = guided(initial),
    g = grade(r, initial, 2)
  expect(g.delta).toBe((contacts(r)[1].before.cue.p.x * 4) / W - 2)
  expect(g.feedback).toContain('kanan')
  expect(grade(r, initial, 4).feedback).toContain('kiri')
  expect(signed(-0.004)).toBe('0,00')
  expect(format(1.55)).toBe('1,6')
  expect(signed(0.125)).toBe('+0,13')
  expect(question({ ...initial, mirror: true })).toContain('rail kiri')
  expect(grade({ ...r, events: [] }, initial, 2).result).toBeUndefined()
  expect(
    grade({ ...r, events: r.events.filter((e) => e.id === 'cue') }, initial, 2).error,
  ).toContain('tujuan')
  expect(
    grade(
      { ...r, events: r.events.filter((e) => e.rail !== 'far' || e.id === 'object') },
      initial,
      2,
    ).error,
  ).toContain('berhenti')
  expect(grade(r, { ...initial, index: 5 }, 2).error).toContain('Urutan')
})
