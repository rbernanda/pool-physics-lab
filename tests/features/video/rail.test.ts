import { describe, expect, it } from 'vitest'
import { L, R, W, vec, type Point, type Rail } from '@/physics/model'
import { calibrate } from '@/features/video/projection'
import { exampleCorners } from '@/features/video/frames'
import { measureRail, readRail, type RailFrames } from '@/features/video/rail'
import type { Mark } from '@/features/video/analysis'
import type { SpeedEvidence } from '@/features/video/speed'

type Input = Parameters<typeof measureRail>[0]
const context = { fps: 30, strikeFrame: 15, uncertaintyCm: 1, object: vec(0.32, 0.4) }
const frame = 36
const mark = (i: number, position: Point) => ({ time: i / 30, position })
const fail = (reason: string) => ({ ok: false, reason })
function read(input: Input) {
  const result = measureRail(input)
  if (!result.ok) throw Error(result.reason)
  return result.reading
}

// Independently construct straight chords from normal clearance and world
// coordinates along a cushion. The distance to the cushion is measured from
// the ball's edge, including for the two short rails.
function point(rail: Rail, gap: number, along: number) {
  switch (rail) {
    case 'right':
      return vec(W - R - gap, along)
    case 'left':
      return vec(R + gap, along)
    case 'near':
      return vec(along, R + gap)
    case 'far':
      return vec(along, L - R - gap)
  }
}
function track(
  rail: Rail = 'right',
  {
    sign = 1,
    entry = 0.04,
    exit = 0.03,
    at = rail === 'left' || rail === 'right' ? 1.8 : W / 2,
  } = {},
): Input {
  const frames: RailFrames = [30, 34, 38, 42]
  const marks = frames.map((f) => {
    const dt = f - frame
    return mark(
      f,
      point(rail, Math.abs(dt) * (dt < 0 ? entry : exit), at + dt * (dt < 0 ? 0.03 : 0.02) * sign),
    )
  })
  return { ...context, frame, frames, rail, marks, contacts: [] }
}
const run = (patch: Partial<Input> = {}) => measureRail({ ...track(), ...patch })
function extra(mark: Mark, input = track()) {
  return [...input.marks, mark].sort((a, b) => a.time - b.time)
}

describe('rail measurements from observed centers', () => {
  it.each([
    // Decoded cue centroids from the two rail-bounce fixtures in e2e/fixtures/README.md.
    {
      codec: 'H.264',
      pixels: [
        [377.5, 296.658],
        [404.327, 281.223],
        [406.043, 271.917],
        [395.679, 256.581],
      ],
    },
    {
      codec: 'VP8',
      pixels: [
        [377.461, 296.674],
        [404.33, 281.227],
        [406.084, 271.916],
        [395.602, 256.619],
      ],
    },
  ])(
    'measures the fixed overhead $codec sample at the nearest right-cushion frame',
    ({ pixels }) => {
      const frames: RailFrames = [30, 35, 38, 43]
      const projection = calibrate(exampleCorners)!
      const marks = pixels.map(([x, y], i) =>
        mark(frames[i], projection.toWorld(vec(x / 480, y / 800))!),
      )
      const input: Input = { ...context, frame, rail: 'right', frames, marks, contacts: [] }
      const { entry, exit } = read(input)
      // Equal pixels per meter on each axis. Angle to the rail normal is
      // arctan(vertical displacement / horizontal displacement).
      for (const [reading, i] of [
        [entry, 0],
        [exit, 2],
      ] as const) {
        const [x, y] = pixels[i],
          [u, v] = pixels[i + 1]
        expect(reading.angle).toBeCloseTo(
          (Math.atan(Math.abs((y - v) / (x - u))) * 180) / Math.PI,
          10,
        )
        expect(reading.direction).toBe(1)
      }
      expect(Math.abs(entry.angle - 30)).toBeLessThan(0.2)
      expect(Math.abs(exit.angle - 56.113)).toBeLessThan(0.6)
      expect(
        measureRail({
          ...input,
          marks: extra(mark(36, projection.toWorld(vec(409.55 / 480, 278.3 / 800))!), input),
        }),
      ).toEqual(measureRail(input))
    },
  )

  it.each(['left', 'right', 'near', 'far'] as const)(
    'resolves both directions on the %s rail',
    (rail) => {
      for (const sign of [-1, 1]) {
        const { entry, exit } = read(track(rail, { sign }))
        expect(entry.angle).toBeCloseTo(36.86989764584402, 10)
        expect(exit.angle).toBeCloseTo(33.690067525979785, 10)
        expect(entry.direction).toBe(sign)
        expect(exit.direction).toBe(sign)
      }
      const perpendicular = read(track(rail, { sign: 0 }))
      for (const side of [perpendicular.entry, perpendicular.exit])
        expect(side).toMatchObject({ angle: 0, low: 0, direction: 0 })
    },
  )

  it('propagates two radial marking errors, including unresolved travel along the cushion', () => {
    // A 20 cm chord and two 5 cm radii give a 30° half-angle.
    const input = track()
    const { entry } = read({ ...input, uncertaintyCm: 5 })
    expect(entry.low).toBeCloseTo(entry.angle - 30, 10)
    expect(entry.high).toBeCloseTo(entry.angle + 30, 10)
    const small = read(input).entry
    expect(small.high - small.low).toBeLessThan(entry.high - entry.low)
    const slight = read(track('right', { sign: 0.1 })).entry
    expect(slight.angle).toBeGreaterThan(0)
    expect(slight).toMatchObject({ direction: 0, low: 0 })
  })

  it('requires a resolved displacement and normal component on both sides of impact', () => {
    for (const patch of [{ entry: 0.005 }, { exit: 0.005 }]) {
      expect(measureRail(track('right', patch))).toEqual(fail('grazing'))
      expect(measureRail(track('right', { ...patch, sign: 0 }))).toEqual(fail('short'))
    }
    expect(run({ rail: 'left' })).toEqual(fail('direction'))
    expect(run({ rail: 'near' }).ok).toBe(false)
  })

  it('rejects impossible extrapolations even with correct incoming and outgoing directions', () => {
    const displaced = track('right', { at: 2.18 })
    expect(run({ marks: [...track().marks.slice(0, 2), ...displaced.marks.slice(2)] })).toEqual(
      fail('inconsistent'),
    )
    expect(run({ marks: extra(mark(36, vec(W - R, 2.1))) })).toEqual(fail('inconsistent'))
    const away = track().marks.map((m) =>
      mark(Math.round(m.time * 30), vec((m as ReturnType<typeof mark>).position.x - 0.4, 1.8)),
    )
    expect(run({ marks: away })).toEqual(fail('inconsistent'))
  })

  it('rejects reversals and lateral jumps between otherwise plausible endpoints', () => {
    for (const [f, gap, along] of [
      [32, 0.31, 1.68],
      [40, 0.01, 1.88],
      [32, 0.16, 2.43],
      [40, 0.12, 0.7],
    ]) {
      expect(run({ marks: extra(mark(f, point('right', gap, along))) }).ok).toBe(false)
    }
    for (const [f, gap, along] of [
      [32, 0.16, 1.68],
      [36, 0, 1.8],
      [40, 0.12, 1.88],
    ])
      expect(run({ marks: extra(mark(f, point('right', gap, along))) })).toEqual(run())
  })

  it('rejects pocket-mouth intersections and possible contacts with the other rails', () => {
    for (const rail of ['left', 'right', 'near', 'far'] as const) {
      expect(measureRail(track(rail, { at: 0.07, sign: 0 }))).toEqual(fail('pocket'))
      if (rail === 'left' || rail === 'right')
        expect(measureRail(track(rail, { at: L / 2 }))).toEqual(fail('pocket'))
    }
    expect(run({ marks: extra(mark(32, vec(1.1, R))) })).toEqual(fail('contact'))
    expect(run({ marks: extra(mark(36, vec(W, 1.8))) })).toEqual(fail('invalid'))
  })
})

describe('contact sequence, fit and stored evidence', () => {
  it('requires valid, ordered frame data even after the last selected frame', () => {
    expect(run({ frames: [30, 34, 36, 42] })).toEqual(fail('window'))
    expect(run({ frames: [25, 34, 38, 42] })).toEqual(fail('window'))
    expect(run({ frames: [30, 34, 38, 38] })).toEqual(fail('window'))
    expect(run({ frame: 35.1 })).toEqual(fail('invalid'))
    expect(run({ fps: 0 })).toEqual(fail('invalid'))
    expect(
      run({
        contacts: [
          { frame: 44, kind: 'left' },
          { frame: 34, kind: 'ball' },
        ],
      }),
    ).toEqual(fail('invalid'))
    expect(run({ marks: [...track().marks, mark(46, vec()), mark(33, vec())] })).toEqual(
      fail('invalid'),
    )
    expect(run({ marks: track().marks.slice(1) })).toEqual(fail('invalid'))
    expect(run({ marks: extra(mark(30, vec())) })).toEqual(fail('invalid'))
  })
  it('rejects gaps, previous cuts, and any other contact within the chosen interval', () => {
    for (const gap of ['missing', 'occluded', 'cut'] as const) {
      expect(run({ marks: extra({ time: 32 / 30, gap }) })).toEqual(fail('gap'))
      expect(run({ marks: extra({ time: 44 / 30, gap }) })).toEqual(run())
      expect(run({ marks: extra({ time: 27 / 30, gap }) })).toEqual(
        gap === 'cut' ? fail('gap') : run(),
      )
    }
    for (const f of [30, 35, 36, 38, 42])
      expect(run({ contacts: [{ frame: f, kind: 'ball' }] })).toEqual(fail('contact'))
    expect(run({ object: point('right', 0.08, 1.74) })).toEqual(fail('contact'))
    expect(run({ contacts: [{ frame: 44, kind: 'ball' }] })).toEqual(run())
  })
  it('keeps the speed intervals disjoint and checks the earliest reported cue contact', () => {
    const speed: SpeedEvidence = {
      method: 'cloth-1',
      endFrame: 18,
      originalSpeed: 1,
      start: vec(),
      end: vec(0.1, 0.1),
      average: 1,
      firstContactFrame: 36,
    }
    expect(run({ speed })).toEqual(run())
    expect(run({ speed: { ...speed, endFrame: 30 } })).toEqual(fail('speed'))
    const contacts = [{ frame: 24, kind: 'ball' as const }]
    expect(run({ speed, contacts })).toEqual(fail('speed'))
    expect(run({ speed: { ...speed, firstContactFrame: 24 }, contacts })).toEqual(run({ contacts }))
    expect(
      run({ speed: { ...speed, firstContactFrame: undefined, endFrame: 24 }, contacts }),
    ).toEqual(fail('speed'))
  })
  it('recomputes angles and rejects malformed contacts or points on reload', () => {
    const reading = read(track())
    expect(
      readRail({ ...reading, entry: NaN, exit: { angle: 0 }, file: 'unknown' }, context),
    ).toStrictEqual(reading)
    for (const patch of [
      { rail: 'other' },
      { frames: [] },
      { points: [vec()] },
      { previous: [{ kind: 'pocket', frame: 17 }] },
      { previous: [{ kind: 'right', frame: 44 }] },
    ])
      expect(readRail({ ...reading, ...patch }, context)).toBeUndefined()
  })
})
