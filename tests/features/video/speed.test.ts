import { describe, it, expect } from 'vitest'
import { R, W, vec, add } from '@/physics/model'
import { straight } from '@/domain/practice'
import { calibrate } from '@/features/video/projection'
import { exampleCorners } from '@/features/video/frames'
import {
  measureSpeed,
  readSpeedEvidence,
  speedEvidence,
  speedFields,
  type SpeedInput,
} from '@/features/video/speed'
const setup = straight('stop')
const strikeFrame = 15,
  fps = 30
const map = calibrate(exampleCorners)!
function mark(frame: number, x: number, y: number) {
  return { time: frame / fps, position: map.toWorld(vec(x / 480, y / 800))! }
}
const a = mark(15, 179, 281),
  b = mark(18, 219, 241)
const sample: SpeedInput = {
  setup,
  fps,
  strikeFrame,
  endFrame: 18,
  uncertaintyCm: 1,
  marks: [a, b],
}
const run = (input: Partial<SpeedInput> = {}) => measureSpeed({ ...sample, ...input })
describe('a marked launch interval', () => {
  it('recovers a physically plausible estimate from the encoded straight stop sample without reading its preset speed', () => {
    const result = run({ setup: { ...setup, speed: 0.31 } })
    expect(result).toEqual(run())
    if (!result.ok) throw Error(result.reason)
    expect(result.distanceM).toBeCloseTo(0.2, 2)
    expect(result.value.average).toBeCloseTo(2, 2)
    // These taps use whole pixels. Test their actual 40 × 40 pixel chord,
    // with 48 drift-then-kick steps through the sliding phase.
    const average = (Math.hypot(40, 40) * 1.27) / 360 / 0.1
    expect(result.value.launch).toBeCloseTo(average + (0.2 * 9.81 * (0.1 - 1 / 480)) / 2, 10)
    expect(Math.abs(result.value.launch! - 2.1)).toBeLessThan(0.01)
    expect(result.value.position[0]).toBeCloseTo(1.8, 2)
    expect(result.value.timing[1]).toBeCloseTo(average * 1.5, 10)
    expect(setup.speed).toBe(2.1)
  })
  it('rejects unmarked strike/end, duplicate indices and incorrect windows', () => {
    expect(run({ marks: [b] })).toMatchObject({ reason: 'start' })
    expect(run({ marks: [a] })).toMatchObject({ reason: 'end' })
    expect(run({ endFrame: 16 })).toMatchObject({ reason: 'window' })
    expect(run({ endFrame: 23 })).toMatchObject({ reason: 'window' })
    expect(run({ marks: [a, a, b] })).toMatchObject({ reason: 'invalid' })
    expect(run({ marks: [a, { ...b, time: b.time + 0.001 }] })).toMatchObject({ reason: 'invalid' })
  })
  it.each(['occluded', 'missing', 'cut'] as const)(
    'rejects %s marks at either endpoint or within but ignores later gaps',
    (gap) => {
      for (const marks of [
        [{ time: a.time, gap }, b],
        [a, { time: 16 / fps, gap }, b],
        [a, { time: b.time, gap }],
      ]) {
        expect(run({ marks })).toEqual({ ok: false, reason: 'gap' })
      }
      expect(run({ marks: [a, b, { time: 19 / fps, gap }] })).toEqual(run())
    },
  )
  it('respects an observed contact even when the endpoint alone does not indicate one', () => {
    expect(run({ firstContactFrame: 18 })).toMatchObject({ reason: 'contact' })
    expect(run({ firstContactFrame: 17 })).toMatchObject({ reason: 'contact' })
    expect(run({ firstContactFrame: 19 })).toEqual(run())
    expect(run({ endFrame: 21, marks: [a, mark(21, 251, 209)] })).toMatchObject({
      reason: 'contact',
    })
  })
  it('rejects pass-through of an object and a rail approach within marking tolerance', () => {
    const s = { ...setup, cue: vec(0.95, 1.6), angle: Math.PI / 2, object: vec(1.05, 1.6) }
    const marks = [
      { time: a.time, position: s.cue },
      { time: b.time, position: add(s.cue, vec(0.2, 0)) },
    ]
    expect(run({ setup: s, marks })).toMatchObject({ reason: 'contact' })
    const safe = { ...s, object: vec(0.35, 0.7) }
    expect(run({ setup: safe, marks })).toMatchObject({ ok: true })
    for (const x of [W - R - 0.005, W - R, W - R + 0.001]) {
      expect(
        run({ setup: safe, marks: [marks[0], { time: b.time, position: vec(x, 1.6) }] }),
      ).toMatchObject({ reason: 'contact' })
    }
  })
  it('rejects inconsistent setup, curved or reversing observations and off-table coordinates', () => {
    expect(run({ setup: { ...setup, angle: 0 } })).toMatchObject({ reason: 'alignment' })
    expect(run({ marks: [mark(15, 160, 300), b] })).toMatchObject({ reason: 'alignment' })
    for (const middle of [mark(16, 219, 281), mark(16, 234, 226)])
      expect(run({ marks: [a, middle, b] })).toMatchObject({ reason: 'path' })
    expect(run({ marks: [a, mark(18, 445, 10)] })).toMatchObject({ reason: 'invalid' })
  })
  it('rejects a diagonal reversal and incompatible lateral errors across intermediate marks', () => {
    const s = { ...setup, angle: 0, cue: vec(0.5, 0.5), object: vec(0.8, 1.8) }
    const first = { time: a.time, position: s.cue }
    const backwards = { time: b.time, position: vec(0.519, 0.481) }
    expect(run({ setup: s, marks: [first, backwards] })).toMatchObject({ reason: 'alignment' })
    const marks = [
      first,
      { time: 16 / fps, position: vec(0.519, 0.55) },
      { time: 17 / fps, position: vec(0.481, 0.6) },
      { time: b.time, position: vec(0.5, 0.65) },
    ]
    expect(run({ setup: s, marks })).toMatchObject({ reason: 'path' })
  })
  it('rebuilds clean evidence and rejects stale observed or applied speed and timing', () => {
    const input = { ...sample, firstContactFrame: 21 }
    const result = run(input)
    if (!result.ok) throw Error(result.reason)
    const speed = speedEvidence(input, result)!
    const applied = { ...setup, speed: result.value.launch! }
    const read = (raw: unknown) => readSpeedEvidence(raw, applied, 15, 30, 1)
    expect(
      read({ ...speed, filename: 'private', start: { ...speed.start, unknown: 'x' } }),
    ).toStrictEqual(speed)
    expect(speedFields(speed)).toMatchObject({
      speed_method: 'cloth-1',
      speed_end_frame: 18,
      first_contact_frame: 21,
    })
    expect(speedFields().speed_method).toBe('manual')
    for (const patch of [
      { endFrame: 19 },
      { firstContactFrame: 18 },
      { method: 'future' },
      { end: vec(NaN, 0) },
      { average: 2.4 },
      { originalSpeed: 6 },
    ])
      expect(read({ ...speed, ...patch })).toBeUndefined()
    expect(readSpeedEvidence(speed, { ...setup, speed: 2.5 }, 15, 30, 1)).toBeUndefined()
    expect(readSpeedEvidence(speed, applied, 15, 25, 1)).toBeUndefined()
    expect(readSpeedEvidence(speed, applied, 15, 30, 11)).toBeUndefined()
  })
})
