import { it, expect } from 'vitest'
import { straight } from '@/domain/practice'
import { modelVersion, vec } from '@/physics/model'
import { protocols } from '@/features/validation/types'
import { protocolSetup } from '@/features/validation/protocols'
import {
  analysisOnly,
  readyToMeasure,
  matchingProtocol,
  videoTrial,
  type Plan,
} from '@/features/video/trial'
import type { RestWindow } from '@/features/validation/video-rest'
import { measureSpeed, speedEvidence } from '@/features/video/speed'
import { railTrial } from '../../fixtures/rail-trial'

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

it('keeps a reviewed rebound separate from contact events and cross-checks the launch cutoff', () => {
  const { setup, video, uncertaintyCm } = railTrial()
  const { rail, fps, strikeFrame, frames } = video
  const input = {
    setup,
    fps,
    strikeFrame,
    uncertaintyCm,
    firstContactFrame: rail.frame,
    endFrame: 18,
    marks: [
      { time: strikeFrame / fps, position: setup.cue },
      { time: 18 / fps, position: vec(0.878, 1.495) },
    ],
  }
  const measured = measureSpeed(input)
  if (!measured.ok || measured.value.launch === undefined) throw new Error('Invalid launch fixture')
  const speed = speedEvidence(input, measured)!
  const effective = { ...setup, speed: measured.value.launch }
  const save = (firstContactFrame: number) =>
    videoTrial(
      plan,
      clip,
      effective,
      fps,
      strikeFrame,
      uncertaintyCm,
      frames,
      'bounce',
      12345,
      { ...speed, firstContactFrame },
      rail,
    )
  const saved = save(36)
  expect(saved).toMatchObject({
    sample: 'holdout',
    cueRest: frames[2].position,
    contacts: [],
    video: { speed, rail },
  })
  expect(saved!.video!.rail!.points[0]).not.toBe(rail.points[0])
  expect(save(35)).toBeUndefined()
  rail.previous.push({ frame: 25, kind: 'ball' })
  expect(save(36)).toBeUndefined()
  expect(save(25)?.video?.rail).toStrictEqual(rail)
})
