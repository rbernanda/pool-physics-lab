import { expect, it, vi, afterEach } from 'vitest'
import { vec } from '@/physics/model'
import { initial } from '@/domain/scenarios'
import {
  adjustZone,
  changeLayout,
  compare,
  edit,
  finish,
  placeZone,
  play,
  prepare,
  selectDrill,
  toggleZone,
  undo,
  useLab,
} from '@/state/lab-store'
import { zoneFor, evaluateZone } from '@/domain/zone'
import { practice, straight } from '@/domain/practice'

const state = useLab.getState
afterEach(() => {
  changeLayout(initial)
  vi.unstubAllGlobals()
})
it('locks the target at submission and keeps it through replay, edits and spin comparison', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  selectDrill('cut')
  toggleZone()
  const zone = state().zone
  edit({ speed: 3.2 })
  play()
  toggleZone()
  adjustZone(vec(0.5, 0.5))
  expect(state().zone).toBe(zone)
  finish()
  expect(evaluateZone(state().shot, zone!).status).toBe('success')
  play()
  finish()
  const reference = state().shot
  compare()
  finish()
  expect(state().baseline).toBe(reference)
  expect(state().zone).toBe(zone)
  expect(state().attempts).toHaveLength(0)
  prepare(true)
  adjustZone(vec(0.3, 1))
  expect(state().baseline).toBeDefined()
  expect(state().zone?.center).toEqual(vec(0.3, 1))
  selectDrill('stop')
  expect(state().zone).toEqual(zoneFor('stop'))
  selectDrill('far')
  expect(state().zone).toBeUndefined()
  selectDrill('draw')
  expect(state().zone).toBeUndefined()
})
it('undoes a full drag in one step and leaves the shot identical', () => {
  selectDrill('stop')
  toggleZone()
  placeZone(true)
  adjustZone(vec(0.5, 0.6))
  adjustZone(vec(0.8, 0.9), 0.08, false)
  undo()
  expect(state().zone).toEqual(zoneFor('stop'))
  expect(state().placing).toBe(false)
  expect(practice(state().setup!)).toEqual(practice(straight('stop')))
  undo()
  expect(state().zone).toBeUndefined()
})
it('does not award a position just for passing through the circle', () => {
  const shot = practice(straight('follow'))
  const center = shot.events[0].before.cue.p
  expect(evaluateZone(shot, { center, radius: 0.08 }).status).toBe('outside')
})
