import { expect, it } from 'vitest'
import { incidence, rpm, throwDegrees } from '@/physics/kinematics'
import { R, ball, modelVersion, norm, vec } from '@/physics/model'
import { simulate } from '@/physics/simulate'
import { freeStart, practice } from '@/domain/practice'
import {
  compareReadings,
  predictions,
  sameSeries,
  summarizeTrials,
  summarizeVideoRails,
  withinUncertainty,
} from '@/features/validation/analysis'
import type { Observations, Trial } from '@/features/validation/types'
import { fittedTrial } from '../../fixtures/fitted-speed'
import { railTrial } from '../../fixtures/rail-trial'

const trial = (id: string, changes: Partial<Trial> = {}): Trial => ({
  id,
  dateMs: 1,
  modelVersion,
  protocol: 'cut',
  setup: freeStart(),
  equipment: '9 ft',
  surface: 'worsted',
  sample: 'calibration',
  uncertaintyCm: 1,
  contacts: [],
  ...changes,
})

it('uses the same centers, signs, speeds, and angles as the free solver', () => {
  const shot = practice(freeStart())
  const expected = predictions(shot)
  expect(expected.contacts).toHaveLength(shot.events.length)
  shot.events.forEach((e, i) => {
    const p = expected.contacts[i],
      incoming = e.before[e.id]
    expect(p.order).toBe(i + 1)
    expect(p.position).toEqual(incoming.p)
    expect(p.entrySpeed).toBe(norm(incoming.v))
    expect(p.spinZ).toBe(rpm(incoming.w.z))
    expect(p.entryAngle).toBe(incidence(incoming.v, e.normal))
    if (e.kind === 'ball') {
      expect(p.key).toBe('ball')
      expect(p.exitAngle).toBe(throwDegrees(e))
      expect(p.exitAngle).toBeLessThan(0)
    } else if (e.kind === 'rail') {
      expect(p.key).toBe('cue:rail:' + e.rail)
      expect(p.exitAngle).toBe(incidence(e.after[e.id].v, e.normal))
    } else {
      expect(p.key).toBe('object:pocket:' + e.rail)
      expect(p.exitAngle).toBeUndefined()
    }
  })
  expect(expected.contacts.map((c) => c.key)).toContain('cue:rail:right')
  expect(expected.cueRest).toEqual(shot.frames.at(-1)!.cue.p)
  expect(expected.objectRest).toBe('pocket')
})

it('keeps simultaneous contacts in event order and withholds both rests for an unfinished shot', () => {
  const shot = simulate(ball(vec(R, 1), vec(-1, 0), -10), ball(vec(1, R), vec(0, -1), 12))
  expect(shot.events[0].before.time).toBe(shot.events[1].before.time)
  for (const status of ['timeout', 'interrupted'] as const) {
    const data = predictions({ ...shot, status })
    expect(data.cueRest).toBeUndefined()
    expect(data.objectRest).toBeUndefined()
    expect(data.contacts[0]).toMatchObject({ order: 1, key: 'cue:rail:left', spinZ: rpm(-10) })
    expect(data.contacts[1]).toMatchObject({
      order: 2,
      key: 'object:rail:near',
      spinZ: rpm(12),
      position: vec(1, R),
    })
    expect(compareReadings({ contacts: [], cueRest: vec(1, 1) }, data)).toEqual([
      { marker: 'cueRest', status: 'unavailable' },
    ])
  }
})

const model: Observations = {
  contacts: [
    {
      order: 1,
      key: 'ball',
      position: vec(0.5, 1),
      entrySpeed: 2,
      entryAngle: 20,
      spinZ: -100,
      exitAngle: -2,
    },
    { order: 2, key: 'cue:rail:right', position: vec(1.24, 1.4), entrySpeed: 1 },
    { order: 3, key: 'object:pocket:far', position: vec(0.03, 2.51) },
  ],
  cueRest: vec(0.5, 1),
  objectRest: 'pocket',
}

it('distinguishes sparse readings, zero measurements and pocket outcomes', () => {
  const results = compareReadings(
    {
      contacts: [{ order: 2, key: 'cue:rail:right', entrySpeed: 0 }],
      cueRest: 'pocket',
      objectRest: 'pocket',
    },
    model,
  )
  expect(results).toEqual([
    { marker: 2, status: 'match', entrySpeed: -1 },
    { marker: 'cueRest', status: 'mismatch' },
    { marker: 'objectRest', status: 'match' },
  ])
  expect(compareReadings({ contacts: [] }, model)).toEqual([])
  expect(compareReadings(model, { contacts: [] })).toEqual(
    [1, 2, 3, 'cueRest', 'objectRest'].map((marker) => ({ marker, status: 'unavailable' })),
  )
})

it('does not realign contacts after a divergent event, even when a later key matches', () => {
  const measurements: Observations = {
    contacts: [
      model.contacts[2],
      { ...model.contacts[1], key: 'object:rail:right' },
      model.contacts[0],
    ],
    cueRest: vec(0.47, 1.04),
  }
  const errors = compareReadings(measurements, model)
  expect(measurements.contacts.map((c) => c.order)).toEqual([3, 2, 1])
  expect(errors[0]).toMatchObject({ marker: 1, status: 'match', distanceCm: 0 })
  expect(errors[1]).toEqual({ marker: 2, status: 'mismatch' })
  expect(errors[2]).toEqual({ marker: 3, status: 'unavailable' })
  expect(errors[3]).toMatchObject({ marker: 'cueRest', status: 'match' })
  expect(errors[3].dxCm).toBeCloseTo(-3)
  expect(errors[3].dyCm).toBeCloseTo(4)
  expect(errors[3].distanceCm).toBeCloseTo(5)
})

it('uses the complete experimental setup and split as the series identity', () => {
  const a = trial('A')
  const s = a.setup
  expect(sameSeries(a, trial('B', { dateMs: 4, uncertaintyCm: 3, cueRest: vec(0.2, 0.5) }))).toBe(
    true,
  )
  const others: Partial<Trial>[] = [
    { modelVersion: 'old' },
    { protocol: 'custom' },
    { equipment: '8 ft' },
    { surface: 'new cloth' },
    { sample: 'holdout' },
    ...[
      { angle: s.angle + 1e-8 },
      { slide: 0.3 },
      { speed: 3 },
      { cue: vec(0.3, 0.6) },
      { object: vec(0.6, 1) },
      { tip: vec(0, 0) },
    ].map((patch) => ({ setup: { ...s, ...patch } })),
  ]
  const rows = others.map((patch, i) => trial(String(i), patch))
  for (const row of rows) expect(sameSeries(a, row)).toBe(false)
  expect(summarizeTrials(rows, a, model, 1)).toMatchObject({ n: 0, total: 0, matched: 0 })
})

it('separates video fits from manually entered speeds even with identical setup values', () => {
  const fitted = fittedTrial()
  const another = fittedTrial()
  another.id = 'fitted-2'
  another.video.clipId = 'd'.repeat(64)
  another.video.speed.originalSpeed = 1.8
  const manual = { ...fitted, id: 'manual', video: undefined }
  const legacy = {
    ...fitted,
    id: 'legacy',
    video: { ...fitted.video, clipId: 'e'.repeat(64), speed: undefined },
  }
  expect(sameSeries(fitted, another)).toBe(true)
  expect(sameSeries(legacy, manual)).toBe(true)
  expect(sameSeries(fitted, legacy)).toBe(false)
  expect(sameSeries(fitted, manual)).toBe(false)
  const all = [manual, legacy, fitted, another]
  const expected = predictions(practice(fitted.setup))
  expect(summarizeTrials(all, fitted, expected, 'cueRest')).toMatchObject({ total: 2, n: 2 })
})

it('reports observed minus modeled values with a separate n for each measurement', () => {
  const first = trial('A', {
    contacts: [
      {
        order: 1,
        key: 'ball',
        position: vec(0.53, 0.96),
        entryAngle: 22,
        spinZ: -120,
        exitAngle: 0,
      },
    ],
    uncertaintyCm: 5,
  })
  const second = trial('B', {
    contacts: [{ order: 1, key: 'ball', position: vec(0.5, 1.01), entryAngle: 16, spinZ: 0 }],
    uncertaintyCm: 0.9,
  })
  const samples = [
    first,
    first,
    second,
    trial('C', { contacts: [{ order: 1, key: 'ball', entrySpeed: 1.5 }] }),
    trial('D', { contacts: [{ order: 1, key: 'cue:rail:right', entrySpeed: 4 }] }),
    trial('E', { cueRest: vec(0.4, 1) }),
    trial('F', { ...second, id: 'F', sample: 'holdout' }),
  ]
  const summary = summarizeTrials(samples, first, model, 1)
  expect(summary).toMatchObject({
    total: 5,
    matched: 3,
    mismatched: 1,
    unavailable: 1,
    n: 2,
    within: 1,
    entryAngle: { n: 2, mae: 3, bias: -1 },
    entrySpeed: { n: 1, mae: 0.5, bias: -0.5 },
    spinZ: { n: 2, mae: 60, bias: 40 },
    exitAngle: { n: 1, mae: 2, bias: 2 },
  })
  expect(summary.meanDistanceCm).toBeCloseTo(3)
  expect(summary.rmseCm).toBeCloseTo(Math.sqrt(13))
  expect(summary.biasXCm).toBeCloseTo(1.5)
  expect(summary.biasYCm).toBeCloseTo(-1.5)
  expect(withinUncertainty(5, 5)).toBe(true)
  expect(withinUncertainty(5.000001, 5)).toBe(false)
})

it('leaves absent metrics undefined even for a successful pocket prediction', () => {
  const sample = trial('A', { objectRest: 'pocket' })
  const summary = summarizeTrials([sample], sample, model, 'objectRest')
  expect(summary).toMatchObject({ n: 0, matched: 1, within: 0, total: 1 })
  expect(summary.meanDistanceCm).toBeUndefined()
  expect(summary.rmseCm).toBeUndefined()
  expect(summary.biasXCm).toBeUndefined()
  expect(summary.biasYCm).toBeUndefined()
  expect(summary.exitAngle).toEqual({ n: 0 })
})

it('summarizes repeated video rail interval angles separately from manual instantaneous contacts', () => {
  const first = railTrial()
  const second = railTrial()
  second.id = 'rail-2'
  second.video.clipId = 'e'.repeat(64)
  second.video.rail = {
    ...second.video.rail,
    entry: { ...second.video.rail.entry, angle: second.video.rail.entry.angle + 2 },
    exit: { ...second.video.rail.exit, angle: second.video.rail.exit.angle + 4 },
  }
  const wrongRail = railTrial()
  wrongRail.id = 'rail-mismatch'
  wrongRail.video.clipId = 'f'.repeat(64)
  wrongRail.video.rail = { ...wrongRail.video.rail, rail: 'left' }

  const differentSplit = railTrial()
  differentSplit.id = 'rail-cal'
  differentSplit.sample = 'calibration'

  const manual = {
    ...first,
    id: 'manual-contact',
    video: undefined,
    contacts: [{ order: 1, key: 'cue:rail:right' as const, exitAngle: 40 }],
  }

  const shot = practice(first.setup)
  const all = [first, first, second, wrongRail, differentSplit, manual]
  const railSummary = summarizeVideoRails(all, first, shot)
  expect(railSummary.total).toBe(3)
  expect(railSummary.matched).toBe(2)
  expect(railSummary.mismatched).toBe(1)
  expect(railSummary.unavailable).toBe(0)
  expect(railSummary.entry.n).toBe(2)
  expect(railSummary.exit.n).toBe(2)

  // Manual instantaneous contact summary stays completely isolated from video interval angles.
  const contactSummary = summarizeTrials(all, manual, predictions(shot), 1)
  expect(contactSummary.exitAngle.n).toBe(1)

  // Missing shot (different model version) leaves all video rail trials unavailable with blank metrics.
  const archived = summarizeVideoRails(all, first, undefined)
  expect(archived).toEqual({
    total: 3,
    matched: 0,
    mismatched: 0,
    unavailable: 3,
    entry: { n: 0 },
    exit: { n: 0 },
  })
  expect(summarizeVideoRails(all, manual, shot).total).toBe(0)
})
