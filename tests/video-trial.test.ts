import { it, expect } from 'vitest'
import { straight } from '../src/practice'
import { modelVersion, vec } from '../src/physics/model'
import { protocols } from '../src/validation/types'
import { protocolSetup } from '../src/validation/protocols'
import {
  analysisOnly,
  readyToMeasure,
  matchingProtocol,
  videoTrial,
  type Plan,
} from '../src/video/trial'
import type { RestWindow } from '../src/validation/videoRest'
const clip = 'a'.repeat(64)
const setup = straight('stop')
const plan: Plan = { purpose: 'holdout', equipment: '  Table A ', surface: 'Cloth B', real: true }
const frames: RestWindow = [
  { frame: 60, position: vec(0.66, 1.8) },
  { frame: 64, position: vec(0.661, 1.805) },
  { frame: 69, position: vec(0.663, 1.804) },
]
const trial = (p: Plan, key?: string) =>
  videoTrial(p, key, setup, 30, 15, 1, frames, 'test-id', 12345)
it('carries over full-precision inputs and one observed finish with no invented readings', () => {
  const t = trial(plan, clip)!
  expect(t).toEqual({
    setup,
    id: 'test-id',
    dateMs: 12345,
    modelVersion,
    sample: 'holdout',
    equipment: 'Table A',
    surface: 'Cloth B',
    uncertaintyCm: 1,
    protocol: 'stop',
    contacts: [],
    cueRest: frames[2].position,
    video: { source: 'user_clip', fps: 30, strikeFrame: 15, clipId: clip, frames },
  })
  expect(t.cueRest).not.toBe(frames[2].position)
  expect(trial({ ...plan, purpose: 'calibration' }, clip)?.sample).toBe('calibration')
})
it('permits analysis while keeping unverified clips and incomplete plans out of the journal', () => {
  expect(readyToMeasure(analysisOnly)).toBe(true)
  expect(trial(analysisOnly, clip)).toBeUndefined()
  expect(trial(plan)).toBeUndefined()
  for (const p of [
    { ...plan, real: false },
    { ...plan, equipment: '  ' },
    { ...plan, surface: '' },
  ]) {
    expect(readyToMeasure(p, clip)).toBe(false)
    expect(trial(p, clip)).toBeUndefined()
  }
})
it('uses a protocol only for an exact match of the launch and layout', () => {
  for (const protocol of protocols) expect(matchingProtocol(protocolSetup(protocol))).toBe(protocol)
  expect(matchingProtocol({ ...setup, speed: setup.speed + 1e-6 })).toBe('custom')
})
