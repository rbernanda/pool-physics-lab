import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clock, frameAt, lessonEnd } from '@/domain/playback'
import { freeStart, practice } from '@/domain/practice'
import { initial } from '@/domain/scenarios'
import {
  changeLayout,
  changeSpeed,
  closeDebug,
  compare,
  edit,
  finish,
  openDebug,
  openShot,
  pause,
  play,
  prepare,
  scrub,
  seekFrame,
  selectDrill,
  useLab,
} from '@/state/lab-store'
import { zoneFor } from '@/domain/zone'

const state = useLab.getState

beforeEach(() => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  changeLayout(initial)
})
afterEach(() => vi.unstubAllGlobals())

it.each([2, 3] as const)('only opens the full trace of a revealed %i-rail lesson', (railCount) => {
  changeLayout({ ...initial, railCount })
  const { shot, attempts } = state()
  openDebug()
  expect(state().debug).toBeUndefined()
  play()
  pause()
  openDebug()
  expect(state().debug).toBeUndefined()
  finish()
  const result = state()
  expect(result.attempts).toHaveLength(attempts.length + 1)
  const contact = shot.events[result.inspect!]
  const index = shot.frames.indexOf(contact.before)
  expect(frameAt(shot, contact.after.time)).toBe(index + 1)
  expect(clock.end).toBe(lessonEnd(shot, railCount))
  openDebug()
  expect(clock.end).toBe(shot.duration)
  expect(state().debug?.index).toBe(index)
  expect(clock.time).toBe(contact.before.time)
  seekFrame(index + 1)
  expect(clock.time).toBe(contact.before.time)
  expect(state().debug?.index).toBe(index + 1)
  changeSpeed(1)
  play()
  finish()
  expect(state().debug?.index).toBe(shot.frames.length - 1)
  expect(clock.time).toBe(shot.duration)
  play()
  expect(clock.time).toBe(0)
  clock.tick(0.2)
  pause()
  expect(state().debug?.index).toBe(frameAt(shot, 0.2))
  closeDebug()
  expect(state()).toEqual(result)
  expect(state().shot).toBe(shot)
  expect(clock.end).toBe(lessonEnd(shot, railCount))
  expect(clock.time).toBe(clock.end)
  expect(clock.speed).toBe(result.speed)
})

it('preserves a scrubbed instant and the comparison across debug sessions', () => {
  play()
  finish()
  const original = state()
  compare()
  finish()
  scrub(0.025)
  openDebug()
  const index = frameAt(state().shot, 0.025)
  expect(state().debug?.index).toBe(index)
  for (const invalid of [-1, NaN, 1.5, state().shot.frames.length]) seekFrame(invalid)
  expect(state().debug?.index).toBe(index)
  closeDebug()
  expect(state().phase).toBe('paused')
  expect(clock.time).toBe(0.025)
  expect(state().baseline).toBe(original.shot)
  expect(state().attempts).toBe(original.attempts)
  openDebug()
  changeLayout(initial)
  expect(state().debug).toBeUndefined()
  expect(clock.end).toBe(0)
})

it('loading a saved setup clears debug, undo and baseline, then waits for an explicit strike', () => {
  const { attempts } = state()
  selectDrill('draw')
  play()
  finish()
  prepare(true)
  edit({ speed: 3 })
  play()
  finish()
  openDebug()
  play()
  expect(state().baseline).toBeDefined()
  expect(state().history).toHaveLength(1)
  const setup = freeStart()
  const zone = zoneFor('cut')
  const previousResult = state().shot
  openShot({ setup, drill: 'cut', zone })
  expect(state()).toMatchObject({
    phase: 'ready',
    revealed: false,
    inspect: undefined,
    debug: undefined,
    baseline: undefined,
    history: [],
    drill: 'cut',
    setup,
    zone,
  })
  expect(state().shot).toBe(previousResult)
  expect(clock.time).toBe(0)
  expect(clock.end).toBe(0)
  openDebug()
  expect(state().debug).toBeUndefined()
  play()
  finish()
  const shot = state().shot
  expect(shot).toEqual(practice(setup))
  play()
  finish()
  expect(state().shot).toBe(shot)
  expect(state().attempts).toBe(attempts)
})
