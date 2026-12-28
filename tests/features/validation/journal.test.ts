import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { L, W, modelVersion, vec } from '@/physics/model'
import { freeStart, practice } from '@/domain/practice'
import { parseDraft, repeatDraft, started } from '@/features/validation/draft'
import { predictions, summarizeTrials } from '@/features/validation/analysis'
import type { Trial, VideoEvidence } from '@/features/validation/types'
import { protocols } from '@/features/validation/types'
import { fittedTrial } from '../../fixtures/fitted-speed'
import { railTrial } from '../../fixtures/rail-trial'

const key = 'pool-physics-lab:trials:v1'
const storage = new Map<string, string>()
let api: typeof import('@/features/validation/journal')

function sample(): Trial {
  return {
    id: 'run-1',
    dateMs: 1776000000000,
    modelVersion,
    protocol: 'custom',
    setup: freeStart(),
    equipment: 'House cue',
    surface: 'Slow cloth',
    sample: 'holdout',
    uncertaintyCm: 0.75,
    contacts: [
      { order: 1, key: 'ball', position: vec(0.8, 1.68), exitAngle: -1.48 },
      { order: 3, key: 'object:pocket:far' },
      {
        order: 4,
        key: 'cue:rail:left',
        entrySpeed: 0.73,
        entryAngle: 42.5,
        spinZ: -108.32,
        exitAngle: 34,
      },
    ],
    cueRest: vec(0.55, 0.85),
    objectRest: 'pocket',
  }
}

function fromVideo(): Trial & { video: VideoEvidence } {
  const trial = sample()
  delete trial.objectRest
  return {
    ...trial,
    id: 'video-1',
    contacts: [],
    video: {
      source: 'user_clip',
      clipId: 'a'.repeat(64),
      fps: 30000 / 1001,
      strikeFrame: 15,
      frames: [
        { frame: 60, position: vec(0.55, 0.852) },
        { frame: 63, position: vec(0.551, 0.85) },
        { frame: 66, position: vec(0.55, 0.85) },
      ],
    },
  }
}

beforeEach(async () => {
  vi.resetModules()
  api = await import('@/features/validation/journal')
  storage.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
  })
})
afterEach(() => vi.unstubAllGlobals())

it('persists isolated raw observations, reconstructs the shot and excludes unrelated data', async () => {
  const input = {
    ...sample(),
    equipment: '  House cue ',
    surface: ' Slow cloth   ',
    grade: 2,
    name: 'Private',
  }
  const saved = api.addTrial(api.loadJournal(), input)
  expect(saved.entries).toStrictEqual([sample()])
  expect([...storage.keys()]).toEqual([key])
  expect(JSON.parse(storage.get(key)!)).toEqual({ schemaVersion: 1, entries: [sample()] })
  input.setup.cue.x = 0.12
  input.contacts[0].position!.y = 1.8
  expect(saved.entries).toEqual([sample()])
  vi.resetModules()
  const reopened = (await import('@/features/validation/journal')).loadJournal()
  expect(reopened).toStrictEqual(saved)
  expect(practice(reopened.entries[0].setup).events).toEqual(practice(sample().setup).events)
})

it('supports categorical observations, gaps, physical boundary measurements and signed throw', () => {
  for (const protocol of protocols) {
    const restOnly = { ...sample(), protocol, contacts: [], cueRest: vec(W, L) }
    expect(api.readTrial(restOnly)).toStrictEqual(restOnly)
  }
  const observation = { ...sample(), cueRest: undefined, objectRest: undefined }
  const contacts = [
    {
      order: 1,
      key: 'ball',
      position: vec(0, 0),
      exitAngle: -90,
      entrySpeed: 10,
      entryAngle: 0,
      spinZ: 10000,
    },
    { order: 4, key: 'cue:rail:near', entryAngle: 90, exitAngle: 90, entrySpeed: 0, spinZ: -10000 },
    { order: 256, key: 'cue:pocket:right' },
  ]
  expect(api.readTrial({ ...observation, contacts })?.contacts).toStrictEqual(contacts)
  const category = [{ order: 2, key: 'ball' }]
  expect(api.readTrial({ ...observation, contacts: category })?.contacts).toStrictEqual(category)
  expect(api.readTrial({ ...observation, contacts: [] })).toBeUndefined()
})

it('rebuilds only three reviewed centers and one finish alongside older manual records', () => {
  const input = fromVideo()
  const first = input.video.frames[0]
  Object.assign(first.position, { private: 'extra' })
  Object.assign(first, { image: 'data:image' })
  Object.assign(input.video, { filename: 'private.mp4', url: 'blob:local' })
  const manual = api.addTrial(api.loadJournal(), sample())
  const saved = api.addTrial(manual, input)
  first.position.x = 0.1
  expect(saved.entries).toStrictEqual([fromVideo(), sample()])
  expect(api.loadJournal()).toStrictEqual(saved)
  expect(storage.get(key)).not.toMatch(/private|blob:|data:image|extra/)
  const draft = repeatDraft(saved.entries[0])
  expect(started(draft)).toBe(false)
  expect(draft).toMatchObject({ sample: 'holdout', uncertainty: '0.75', initial: input.setup })
  draft.cueRest = { x: '55', y: '85', pocket: false }
  const repeat = parseDraft(draft, 'rerun', 12)
  expect(repeat).toMatchObject({ id: 'rerun', cueRest: vec(0.55, 0.85) })
  expect(repeat).not.toHaveProperty('video')
})

it('preserves reviewed launch evidence but copies only the applied speed to a manual repeat', () => {
  const trial = fittedTrial()
  Object.assign(trial.video.speed, { file: 'private.mp4' })
  Object.assign(trial.video.speed.end, { image: 'data:image' })
  api.addTrial(api.loadJournal(), trial)
  trial.video.speed.end.x = 0
  const [saved] = api.loadJournal().entries
  expect(saved).toStrictEqual(fittedTrial())
  expect(storage.get(key)).not.toMatch(/private|data:image/)
  const draft = repeatDraft(saved)
  draft.cueRest = { x: '67', y: '194', pocket: false }
  const repeat = parseDraft(draft, 'rerun', 456)
  expect(repeat).toMatchObject({ setup: saved.setup })
  expect(repeat).not.toHaveProperty('video')
})

it('rejects a first contact later than the first reviewed rest frame', () => {
  const trial = fittedTrial()
  const firstRest = trial.video.frames[0].frame
  for (const delta of [-1, 0, 1, 40]) {
    trial.video.speed.firstContactFrame = firstRest + delta
    expect(api.readTrial(trial)).toStrictEqual(delta <= 0 ? trial : undefined)
  }
})

it('rejects inconsistent speed evidence and any overlap with the rest checks', () => {
  const trial = fittedTrial()
  const { video, setup } = trial
  for (const speed of [
    null,
    { ...video.speed, method: 'unknown' },
    { ...video.speed, average: 4 },
    { ...video.speed, firstContactFrame: 18 },
  ]) {
    expect(api.readTrial({ ...trial, video: { ...video, speed } })).toBeUndefined()
  }
  expect(api.readTrial({ ...trial, setup: { ...setup, speed: 3 } })).toBeUndefined()
  for (const frame of [17, 18]) {
    video.frames[0].frame = frame
    expect(api.readTrial(trial)).toBeUndefined()
  }
  video.frames[0].frame = 19
  delete video.speed.firstContactFrame
  expect(api.readTrial(trial)).toStrictEqual(trial)
})

it('counts one trial per clip across reload, id, changed strike frame and dataset', () => {
  const trial = fromVideo()
  const log = api.addTrial(api.loadJournal(), trial)
  const duplicate: Trial = {
    ...trial,
    id: 'renamed',
    sample: 'calibration',
    video: { ...trial.video, strikeFrame: 0 },
  }
  expect(api.addTrial(log, duplicate)).toBe(log)
  storage.set(key, JSON.stringify({ schemaVersion: 1, entries: [trial, duplicate] }))
  const reloaded = api.loadJournal()
  expect(reloaded.entries).toStrictEqual([trial])
  expect(reloaded.skipped).toBe(1)
  const expected = predictions(practice(trial.setup))
  expect(summarizeTrials(reloaded.entries, trial, expected, 'cueRest')).toMatchObject({
    total: 1,
    n: 1,
  })
  const nextClip = { ...trial, id: 'video-2', video: { ...trial.video, clipId: 'b'.repeat(64) } }
  const next = api.addTrial(reloaded, nextClip)
  expect(next.entries).toHaveLength(2)
  expect(api.addTrial(api.deleteTrial(next, trial.id), trial).entries).toHaveLength(2)
})

it('rejects malformed video evidence without silently converting it to a manual observation', () => {
  const trial = fromVideo()
  const { video } = trial
  for (const patch of [
    { video: null },
    { cueRest: 'pocket' },
    { cueRest: undefined },
    { cueRest: video.frames[0].position },
    { objectRest: 'pocket' },
    { contacts: [{ order: 1, key: 'ball' }] },
    { uncertaintyCm: 0.1 },
    ...[
      { source: 'synthetic_sample' },
      { source: undefined },
      { clipId: 'private.mp4' },
      { clipId: undefined },
      { fps: 29.97 },
      { fps: '30' },
      { fps: 60 },
      { strikeFrame: -1 },
      { strikeFrame: 60 },
      { strikeFrame: 3.25 },
      { frames: video.frames.slice(1) },
      { frames: [video.frames[0], { frame: 62, gap: 'missing' }, video.frames[2]] },
    ].map((change) => ({ video: { ...video, ...change } })),
  ])
    expect(api.readTrial({ ...trial, ...patch })).toBeUndefined()
})

it('rejects invalid headers, unsafe setups and incomplete rest positions without writing', () => {
  const base = sample()
  for (const patch of [
    { id: '  ' },
    { dateMs: -1 },
    { dateMs: 0.1 },
    { dateMs: 8.64e15 + 1 },
    { dateMs: '5' },
    { modelVersion: '' },
    { protocol: 'other' },
    { equipment: 'x'.repeat(81) },
    { equipment: ' ' },
    { surface: 'y'.repeat(81) },
    { surface: null },
    { sample: 'other' },
    { uncertaintyCm: NaN },
    { uncertaintyCm: 0 },
    { uncertaintyCm: 100.01 },
    { setup: { ...base.setup, tip: vec(0.1, 0.5) } },
    { setup: { ...base.setup, speed: 7 } },
    { cueRest: null },
    { cueRest: { x: 0.1 } },
    { objectRest: 'missing' },
    { objectRest: vec(0, L + 0.01) },
    { objectRest: vec(-0.01, 0) },
    { cueRest: vec(1, Infinity) },
    { contacts: undefined },
    { contacts: {} },
  ])
    expect(api.readTrial({ ...base, ...patch })).toBeUndefined()
  const empty = api.loadJournal()
  expect(api.addTrial(empty, { ...base, uncertaintyCm: Infinity })).toBe(empty)
  expect(storage.size).toBe(0)
})

it.each(['cue', 'object'] as const)(
  'allows only the other ball to continue after a %s pocket',
  (id) => {
    const other = id === 'cue' ? 'object' : 'cue'
    const pocket = { order: 2, key: id + ':pocket:right' }
    const trial = { ...sample(), contacts: [pocket], cueRest: undefined, objectRest: undefined }
    expect(api.readTrial(trial)?.contacts).toEqual([pocket])
    const both = {
      ...trial,
      contacts: [
        pocket,
        { order: 3, key: other + ':rail:left' },
        { order: 5, key: other + ':pocket:far' },
      ],
      cueRest: 'pocket',
      objectRest: 'pocket',
    }
    expect(api.readTrial(both)).toStrictEqual(both)
    expect(api.readTrial({ ...trial, [id + 'Rest']: vec(0.65, 1.8) })).toBeUndefined()
    for (const key of ['ball', id + ':rail:left', id + ':pocket:right']) {
      expect(api.readTrial({ ...trial, contacts: [pocket, { order: 4, key }] })).toBeUndefined()
    }
  },
)

it('rejects malformed, duplicated or out-of-order contacts', () => {
  const ball = { key: 'ball', order: 1 }
  const rail = { key: 'object:rail:right', order: 2 }
  const invalid = [
    [null],
    [ball, ball],
    [rail, ball],
    Array(257).fill(ball),
    [{ ...rail, key: 'object:rail:top' }],
    [{ ...rail, key: 'object:pocket:left', exitAngle: 0 }],
    [{ ...rail, key: 'unknown:rail:left' }],
    [{ ...rail, exitAngle: -0.01 }],
    ...[
      { order: 0 },
      { order: 257 },
      { order: 1.3 },
      { order: '1' },
      { entrySpeed: -0.1 },
      { entrySpeed: 10.1 },
      { entryAngle: -1 },
      { entryAngle: 91 },
      { spinZ: 10001 },
      { spinZ: -10001 },
      { spinZ: NaN },
      { exitAngle: -90.01 },
      { exitAngle: Infinity },
      { position: null },
      { position: { x: 1 } },
      { position: vec(W + 0.001, 0.1) },
      { position: vec(0, -0.1) },
    ].map((patch) => [{ ...ball, ...patch }]),
  ]
  for (const contacts of invalid) expect(api.readTrial({ ...sample(), contacts })).toBeUndefined()
})

it('orders records newest first, retains prior models and skips corrupt and duplicate entries', () => {
  const old = { ...sample(), id: 'old', modelVersion: 'planar-0', dateMs: 0 }
  storage.set(
    key,
    JSON.stringify({ schemaVersion: 1, entries: [old, null, sample(), sample(), {}] }),
  )
  const log = api.loadJournal()
  expect(log.entries).toEqual([sample(), old])
  expect(log.skipped).toBe(3)
  expect(api.addTrial(log, sample())).toBe(log)
  expect(api.deleteTrial(log, 'absent')).toBe(log)
  const newer = {
    ...sample(),
    id: 'new',
    dateMs: sample().dateMs + 1,
    sample: 'calibration' as const,
  }
  const added = api.addTrial(log, newer)
  expect(added.entries).toEqual([newer, sample(), old])
  expect(added.skipped).toBe(0)
  const kept = api.deleteTrial(added, sample().id)
  expect(kept.entries).toEqual([newer, old])
  expect(api.loadJournal()).toEqual(kept)
})

it.each(['{', 'null', '{"schemaVersion":1,"entries":{}}', '{"schemaVersion":2,"entries":[]}'])(
  'preserves unrecognized storage and retains local edits for this session (%s)',
  (raw) => {
    storage.set(key, raw)
    const log = api.loadJournal()
    expect(log).toMatchObject({ temporary: true, unsupported: true, entries: [] })
    const added = api.addTrial(log, sample())
    expect(api.loadJournal()).toEqual(added)
    expect(storage.get(key)).toBe(raw)
  },
)

it.each(['read', 'write'])(
  'keeps session additions and deletions after a %s failure',
  (failure) => {
    function denied(): never {
      throw new Error('Unavailable')
    }
    if (failure === 'read') localStorage.getItem = denied
    else localStorage.setItem = denied
    const added = api.addTrial(api.loadJournal(), sample())
    expect(added).toMatchObject({ entries: [sample()], temporary: true, unsupported: false })
    expect(api.loadJournal()).toEqual(added)
    api.deleteTrial(added, sample().id)
    expect(api.loadJournal().entries).toHaveLength(0)
    expect(storage.has(key)).toBe(false)
  },
)

it.each([1, 2])('avoids overwriting another tab’s version %i update', (schemaVersion) => {
  const log = api.addTrial(api.loadJournal(), sample())
  const raw = JSON.stringify({ schemaVersion, entries: [sample(), { ...sample(), id: 'other' }] })
  storage.set(key, raw)
  const deleted = api.deleteTrial(log, sample().id)
  expect(deleted).toMatchObject({ temporary: true, unsupported: schemaVersion === 2, entries: [] })
  expect(storage.get(key)).toBe(raw)
  expect(api.loadJournal()).toEqual(deleted)
})

it('stores only raw rail evidence and remeasures on reload without adding a contact trial', async () => {
  const trial = railTrial()
  const { rail } = trial.video
  Object.assign(rail, { model: { time: 0.71 }, entry: { angle: 82 }, exit: { angle: 83 } })
  Object.assign(rail.points[0], { filename: 'private.mp4' })
  const log = api.addTrial(api.loadJournal(), trial)
  const stored = JSON.parse(storage.get(key)!).entries
  expect(stored).toHaveLength(1)
  const { frame, frames, points, previous } = railTrial().video.rail
  expect(stored[0].video.rail).toStrictEqual({ rail: 'right', frame, frames, points, previous })
  rail.points[0].x = 0
  expect(log.entries).toStrictEqual([railTrial()])
  vi.resetModules()
  const reopened = await import('@/features/validation/journal')
  const saved = reopened.loadJournal()
  expect(saved).toStrictEqual(log)
  const [row] = saved.entries
  expect(reopened.addTrial(saved, { ...row, id: 'duplicate' })).toBe(saved)
  const expected = predictions(practice(row.setup))
  expect(summarizeTrials(saved.entries, row, expected, 'cueRest')).toMatchObject({ total: 1, n: 1 })
  expect(summarizeTrials(saved.entries, row, expected, 1)).toMatchObject({
    matched: 0,
    entryAngle: { n: 0 },
    exitAngle: { n: 0 },
  })
  expect(reopened.addTrial(saved, sample()).temporary).toBe(false)
  expect(reopened.loadJournal().entries).toStrictEqual([sample(), railTrial()])
})

it('skips malformed or overlapping rail evidence without downgrading to a finish-only trial', () => {
  const trial = railTrial()
  const { video } = trial
  const r = video.rail
  for (const rail of [
    null,
    { ...r, rail: 'top' },
    { ...r, rail: 'left' },
    { ...r, frame: 35 },
    { ...r, frames: [30, 35, 38] },
    { ...r, frames: [30, 35, 38, 38] },
    { ...r, frames: [30, 35, 38, 44.5] },
    { ...r, points: [...r.points.slice(0, 3), vec(-1, 2)] },
    { ...r, points: r.points.slice(1) },
    { ...r, previous: [{ frame: 29, kind: 'pocket' }] },
    {
      ...r,
      previous: [
        { frame: 29, kind: 'left' },
        { frame: 28, kind: 'ball' },
      ],
    },
    { ...r, previous: [{ frame: 33, kind: 'ball' }] },
  ])
    expect(api.readTrial({ ...trial, video: { ...video, rail } })).toBeUndefined()
  expect(
    api.readTrial({ ...trial, contacts: [{ order: 1, key: 'cue:rail:right' }] }),
  ).toBeUndefined()
  video.frames[0].frame = r.frames[3]
  storage.set(key, JSON.stringify({ schemaVersion: 1, entries: [trial, sample()] }))
  expect(api.loadJournal()).toMatchObject({ entries: [sample()], skipped: 1 })
  video.frames[0].frame++
  expect(api.readTrial(trial)).toStrictEqual(trial)
})
