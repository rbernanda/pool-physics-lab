import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { initial } from '@/domain/scenarios'
import { shotLink } from '@/domain/sharing'
import { freeStart } from '@/domain/practice'
import {
  changeLayout,
  changeSpeed,
  clearLinkNotice,
  compare,
  edit,
  finish,
  loadShotLink,
  nextLayout,
  play,
  prepare,
  selectDrill,
  setGuess,
  undo,
  useLab,
} from '@/state/lab-store'

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  changeLayout(initial)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

it('clamps guesses, advances layouts, records one attempt per round, and supports spin comparison', () => {
  setGuess(99)
  expect(useLab.getState().guess).toBe(4)
  setGuess(-3)
  expect(useLab.getState().guess).toBe(0)
  setGuess(2.34)
  expect(useLab.getState().guess).toBe(2.3)

  const before = useLab.getState().attempts.length
  play()
  expect(useLab.getState().phase).toBe('playing')
  finish()
  expect(useLab.getState().phase).toBe('done')
  expect(useLab.getState().revealed).toBe(true)
  expect(useLab.getState().attempts.length).toBe(before + 1)

  // Comparing spin keeps the original shot as baseline and does not add a second attempt.
  compare()
  finish()
  expect(useLab.getState().baseline).toBeDefined()
  expect(useLab.getState().attempts.length).toBe(before + 1)

  nextLayout()
  expect(useLab.getState().layout.mirror).toBe(true)
  expect(useLab.getState().phase).toBe('ready')
  expect(useLab.getState().baseline).toBeUndefined()
})

it('edits, undoes, saves baseline, and loads shared shot links cleanly', () => {
  selectDrill('cut')
  const startSpeed = useLab.getState().setup!.speed
  expect(edit({ speed: startSpeed + 0.5 })).toBe(true)
  expect(useLab.getState().setup!.speed).toBeCloseTo(startSpeed + 0.5, 6)
  expect(useLab.getState().history).toHaveLength(1)

  undo()
  expect(useLab.getState().setup!.speed).toBeCloseTo(startSpeed, 6)

  changeSpeed(0.25)
  expect(useLab.getState().speed).toBe(0.25)

  play()
  finish()
  prepare(true)
  expect(useLab.getState().phase).toBe('ready')
  expect(useLab.getState().baseline).toBeDefined()

  const url = shotLink('https://example.com/', {
    kind: 'free',
    drill: 'cut',
    setup: freeStart(),
  })
  expect(loadShotLink(new URL(url).hash)).toBe(true)
  expect(useLab.getState().linkNotice).toBe('loaded')
  clearLinkNotice()
  expect(useLab.getState().linkNotice).toBeUndefined()
  expect(loadShotLink('#shot=invalid')).toBe(false)
  expect(useLab.getState().linkNotice).toBe('invalid')
})
