import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { vec } from '@/physics/model'
import { clock } from '@/domain/playback'
import { freeStart, practice, straight } from '@/domain/practice'
import { initial } from '@/domain/scenarios'
import { shotLink } from '@/features/sharing/sharing'
import {
  adjustZone,
  changeLayout,
  compare,
  edit,
  finish,
  loadShotLink,
  openDebug,
  openShot,
  play,
  prepare,
  selectDrill,
  toggleGuide,
  toggleZone,
  undo,
  useLab,
} from '@/state/lab-store'
import { zoneFor } from '@/domain/zone'

const state = useLab.getState
beforeEach(() => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  changeLayout(initial)
})
afterEach(() => vi.unstubAllGlobals())

it('only offers a first contact in editable practice and uses that same trajectory on strike', () => {
  const attempts = state().attempts
  toggleGuide()
  expect(state().guide).toBeUndefined()
  selectDrill('cut')
  toggleGuide()
  const guide = state().guide!
  expect(guide.contact?.event).toBe(guide.shot.events[0])
  expect(state().revealed).toBe(false)
  expect(clock.end).toBe(0)
  toggleZone()
  adjustZone(vec(0.66, 1.75))
  undo()
  expect(state().guide).toBe(guide)
  play()
  expect(state().shot).toBe(guide.shot)
  finish()
  compare()
  expect(state().shot).not.toBe(guide.shot)
  expect(state().guide?.shot).toBe(state().shot)
  expect(state().guide?.contact?.event).toBe(state().shot.events[0])
  expect(state().baseline).toBe(guide.shot)
  finish()
  toggleGuide()
  toggleGuide()
  expect(state().guide?.shot).toBe(state().shot)
  expect(state().attempts).toBe(attempts)
  selectDrill('far')
  toggleGuide()
  expect(state().guide).toBeUndefined()
})

it('recomputes after valid edits, resets and undo without keeping a stale hit', () => {
  selectDrill('cut')
  toggleGuide()
  const original = state().guide!
  expect(edit({ cue: state().setup!.object })).toBe(false)
  expect(state().guide).toBe(original)
  edit({ speed: 0.2 })
  expect(state().guide?.contact).toBeUndefined()
  expect(state().guide?.shot.events).toHaveLength(0)
  undo()
  expect(state().guide?.contact).toEqual(original.contact)
  selectDrill('draw')
  expect(state().guide?.contact).toMatchObject({ full: true, roll: 'draw' })
  play()
  finish()
  prepare(true)
  const previous = state().shot
  edit({ tip: vec(0, 0.3) })
  expect(state().guide?.contact?.roll).toBe('follow')
  play()
  expect(state().shot).toEqual(practice(state().setup!))
  expect(state().baseline).toBe(previous)
  finish()
  openShot({ drill: 'stop', setup: straight('stop') })
  expect(state().guide).toBeUndefined()
  expect(state().baseline).toBeUndefined()
})

it('validates before replacing state and clears all prior work when following a new link', () => {
  const attempts = state().attempts
  selectDrill('draw')
  toggleGuide()
  edit({ speed: 2.4 })
  play()
  finish()
  prepare(true)
  play()
  finish()
  openDebug()
  play()
  const old = state()
  const end = clock.end
  expect(loadShotLink('#shot=broken')).toBe(false)
  expect(state()).toEqual({ ...old, linkNotice: 'invalid' })
  expect(clock.end).toBe(end)
  const url = 'https://example.com/'
  const data = { drill: 'cut', setup: freeStart(), zone: zoneFor('cut') } as const
  expect(loadShotLink(new URL(shotLink(url, { kind: 'free', ...data })).hash)).toBe(true)
  expect(state()).toMatchObject({
    ...data,
    guide: undefined,
    phase: 'ready',
    revealed: false,
    history: [],
    baseline: undefined,
    debug: undefined,
  })
  expect(clock.end).toBe(0)
  toggleGuide()
  const layout = { ...initial, mirror: true, railCount: 3 } as const
  expect(loadShotLink(new URL(shotLink(url, { kind: 'guided', layout })).hash)).toBe(true)
  expect(state()).toMatchObject({
    layout,
    phase: 'ready',
    revealed: false,
    guess: 4,
    setup: undefined,
    guide: undefined,
    drill: undefined,
    zone: undefined,
  })
  expect(state().attempts).toBe(attempts)
  openDebug()
  expect(state().debug).toBeUndefined()
})
