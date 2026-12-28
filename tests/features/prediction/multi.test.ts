import { it, expect, vi, afterEach } from 'vitest'
import { threeRailPairs, contacts, guided, initial, validate, type Layout } from '@/domain/scenarios'
import { L, W } from '@/physics/model'
import { flip } from '@/shared/format'
import { grade, question } from '@/features/prediction/scoring'
import { lessonEnd } from '@/domain/playback'
import {
  useLab,
  changeLayout,
  nextLayout,
  play,
  scrub,
  finish,
  compare,
  setGuess,
} from '@/state/lab-store'
import { attemptsFor } from '@/features/prediction/progress'
const multi: Layout = { ...initial, railCount: 3 }
it.each(threeRailPairs.map((_, index) => index))(
  'validates the full third-rail route and both mirrored spins for layout %i',
  (index) => {
    for (const side of ['left', 'right'] as const) {
      const layout = { ...multi, index, side }
      const mirrored = { ...layout, mirror: true, side: flip(side) as 'left' | 'right' }
      const a = guided(layout)
      const b = guided(mirrored)
      expect(validate(a, layout)).toBeUndefined()
      expect(validate(b, mirrored)).toBeUndefined()
      const [first, second, third] = contacts(a)
      expect([first.rail, second.rail, third.rail]).toEqual(['right', 'far', 'left'])
      expect(
        contacts(b)
          .slice(0, 3)
          .map((e) => e.rail),
      ).toEqual(['left', 'far', 'right'])
      expect(third.before.cue.p.x + contacts(b)[2].before.cue.p.x).toBeCloseTo(W, 8)
      const g = grade(a, layout, 4)
      expect(g.result).toBe((8 * (L - third.before.cue.p.y)) / L)
      expect(g.delta).toBe(g.result! - 4)
      expect(g.result).toBeCloseTo(grade(b, mirrored, 4).result!, 7)
      expect(lessonEnd(a, 3)).toBe(third.after.time)
      expect(lessonEnd(a, 3)).toBeGreaterThan(second.after.time)
    }
  },
)
it('handles missing, wrong and duplicated contacts and signs relative to the player', () => {
  const r = guided(multi)
  const [first, second, third] = contacts(r)
  const truncated = r.events.filter((e) => e.id === 'object' || e.before.time < third.before.time)
  expect(validate({ ...r, events: truncated }, multi)).toBe('shortOfThird')
  expect(validate({ ...r, events: [...truncated, { ...third, rail: 'right' }] }, multi)).toBe(
    'wrongRails',
  )
  const noise = { ...r, events: [...truncated, second, { ...first, id: 'object' as const }, third] }
  expect(grade(noise, multi, 0, 'en').feedback).toContain('closer')
  expect(grade(noise, multi, 8).feedback).toContain('lebih jauh')
  expect(question(multi)).toContain('rail kiri')
  expect(question({ ...multi, mirror: true }, 'en')).toContain('on the right rail')
})
afterEach(() => {
  vi.unstubAllGlobals()
})
it('separates mode history, locks guesses, resets state and inspects the second bounce', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  changeLayout(initial)
  play()
  finish()
  changeLayout(multi)
  expect(useLab.getState().guess).toBe(4)
  setGuess(9)
  expect(useLab.getState().guess).toBe(8)
  setGuess(6.34)
  play()
  setGuess(1)
  finish()
  const s = useLab.getState()
  expect(s.guess).toBe(6.3)
  expect(s.shot.events[s.inspect!]).toBe(contacts(s.shot)[1])
  scrub(0)
  play()
  finish()
  compare()
  finish()
  const { attempts } = useLab.getState()
  expect(attemptsFor(attempts, 2)).toHaveLength(1)
  expect(attemptsFor(attempts, 3).map((a) => a.guess)).toEqual([6.3])
  nextLayout()
  expect(useLab.getState().layout).toMatchObject({ railCount: 3, mirror: true })
  expect(useLab.getState().baseline).toBeUndefined()
  changeLayout(initial)
  expect(useLab.getState().guess).toBe(2)
})
