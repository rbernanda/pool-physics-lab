import { it, expect, vi, afterEach } from 'vitest'
import { sample, clock, lessonEnd } from '@/domain/playback'
import { guided, initial, contacts } from '@/domain/scenarios'
import { grade } from '@/features/prediction/scoring'
import {
  useLab,
  changeLayout,
  selectDrill,
  play,
  finish,
  compare,
  scrub,
  setGuess,
} from '@/state/lab-store'

afterEach(() => vi.unstubAllGlobals())
it('samples event boundaries after the impulse without changing shot state or grade', () => {
  const shot = guided(initial)
  const frozen = structuredClone(shot)
  const rail = contacts(shot)[0]
  expect(sample(shot, rail.after.time)).toEqual(rail.after)
  expect(sample(shot, 0)).toEqual(shot.frames[0])
  clock.end = lessonEnd(shot)
  for (const speed of [0.25, 1]) {
    clock.speed = speed
    clock.seek(0)
    while (!clock.tick(1 / 60)) sample(shot, clock.time)
    expect(sample(shot, clock.time)).toEqual(sample(shot, lessonEnd(shot)))
  }
  expect(shot).toEqual(frozen)
})
it('counts a submitted answer only once across scrubs, comparisons and replays', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  changeLayout(initial)
  setGuess(1.42)
  play()
  setGuess(3.2)
  finish()
  const attempt = useLab.getState().attempts[0]
  expect(attempt.guess).toBe(1.4)
  scrub(0.1)
  finish()
  play()
  finish()
  compare()
  finish()
  expect(useLab.getState().attempts).toEqual([attempt])
  selectDrill('stop')
  play()
  finish()
  expect(useLab.getState().attempts).toEqual([attempt])
  changeLayout(initial)
  play()
  changeLayout({ ...initial, index: 2 })
  expect(useLab.getState().revealed).toBe(false)
  expect(clock.time).toBe(0)
})
it('ignores repeated timestamps and intervening object rails and rejects scratches', () => {
  const shot = guided(initial)
  const [first, second] = contacts(shot)
  const events = [
    shot.events[0],
    first,
    first,
    { ...first, id: 'object' as const },
    second,
    ...shot.events.filter((e) => e.id === 'object'),
  ]
  expect(contacts({ ...shot, events })).toEqual([first, second])
  const scratched = grade(
    { ...shot, events: [...events, { ...second, kind: 'pocket' }] },
    initial,
    1,
  )
  expect(scratched.error).toContain('Scratch')
  expect(scratched.result).toBeUndefined()
})
