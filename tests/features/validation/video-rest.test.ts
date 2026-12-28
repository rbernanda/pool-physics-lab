import { expect, it } from 'vitest'
import { L, W, vec } from '@/physics/model'
import { checkRest, checkWindow, type RestFrame } from '@/features/validation/video-rest'
import type { Mark } from '@/features/video/analysis'

const frame = (frame: number, x = 0.5, y = 1): RestFrame => ({ frame, position: vec(x, y) })
const mark = (i: number, x = 0.5, y = 1): Mark => ({ time: i / 30, position: vec(x, y) })
const marks = [mark(21), mark(24), mark(27)]
const frames = [frame(21), frame(24), frame(27)]
const review = (rows: Mark[]) => checkRest(rows, 15, 30, 1)
const failure = (reason: string) => ({ ok: false, reason })

it('allows first contact up to the first rest frame in live and stored reviews', () => {
  for (const contact of [20, 21, 22, 28]) {
    const expected = contact <= 21 ? { ok: true, frames, spreadCm: 0 } : failure('lateContact')
    expect(checkRest(marks, 18, 30, 1, contact)).toEqual(expected)
    expect(checkWindow(frames, 18, 30, 1, contact)).toEqual(expected)
  }
})

it('rejects invalid first contact frames before reviewing the marked centers', () => {
  for (const contact of [14, 20.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    expect(checkRest([], 15, 30, 1, contact)).toEqual(failure('invalid'))
    expect(checkWindow(frames, 15, 30, 1, contact)).toEqual(failure('invalid'))
  }
})

it('requires three distinct observations strictly after launch and only uses the last three', () => {
  expect(review([])).toEqual(failure('needMarks'))
  expect(review([mark(10), mark(15), mark(21), mark(27)])).toEqual(failure('needMarks'))
  const rows = [mark(10), mark(15), mark(16, 0.6), ...marks]
  const original = structuredClone(rows)
  expect(review(rows)).toEqual({ ok: true, frames, spreadCm: 0 })
  expect(rows).toEqual(original)
  expect(review([...rows, mark(32, 0.52)])).toEqual(failure('moving'))
})

it.each([24, 25, 30000 / 1001, 30, 60, 120, 240])(
  'checks elapsed time by frame difference at %s fps, including large clip offsets',
  (fps) => {
    const start = 98765
    const span = Math.ceil(fps * 0.2)
    const test = (delta: number) =>
      checkRest(
        [start, start + 1, start + delta].map((frame) => ({ time: frame / fps, position: vec() })),
        start - 1,
        fps,
        1,
      )
    expect(test(span).ok).toBe(true)
    expect(test(span - 1)).toEqual(failure('short'))
  },
)

it('checks every pair with an inclusive radial limit and keeps the exact last center', () => {
  const rows = [mark(21), mark(24, 0.506, 1.008), mark(27, 0.503, 1.004)]
  const result = review(rows)
  expect(result.ok).toBe(true)
  if (result.ok) {
    expect(result.spreadCm).toBeCloseTo(1, 12)
    expect(result.frames[2]).toEqual(frame(27, 0.503, 1.004))
  }
  for (const index of [0, 1, 2]) {
    const moved = marks.map((point, i) => (i === index ? mark(21 + 3 * i, 0.508, 1.008) : point))
    expect(review(moved)).toEqual(failure('moving'))
  }
  // Both extremes are within 1 cm of the last center, but 1.2 cm apart.
  expect(review([mark(21, 0.494), mark(24, 0.506), mark(27)])).toEqual(failure('moving'))
})

it.each(['occluded', 'missing'] as const)('a %s mark invalidates the current evidence', (gap) => {
  const before = [...marks, { time: 28 / 30, gap }]
  expect(review(before)).toEqual(failure('gap'))
  expect(review([...before, mark(29), mark(32)])).toEqual(failure('gap'))
  const recovered = review([...before, mark(29), mark(32), mark(35)])
  expect(recovered).toEqual({ ok: true, frames: [frame(29), frame(32), frame(35)], spreadCm: 0 })
})

it('uses the earliest cut at or after the strike and never borrows centers from the next view', () => {
  const cut = (i: number): Mark => ({ time: i / 30, gap: 'cut' })
  expect(review([cut(15), ...marks])).toEqual(failure('gap'))
  expect(review([mark(16), mark(19), cut(20), ...marks, cut(29)])).toEqual(failure('gap'))
  expect(review([cut(10), ...marks, cut(28), mark(30, 0.8)])).toEqual({
    ok: true,
    frames,
    spreadCm: 0,
  })
})

it('rejects duplicate, off-grid, unsorted, ambiguous and malformed observations', () => {
  for (const first of [
    mark(-1),
    mark(21),
    mark(22),
    mark(19.001),
    mark(NaN),
    mark(Infinity),
    mark(16, NaN),
    mark(16, -0.001),
    { time: 0.6, gap: 'unknown' },
    { ...mark(16), gap: 'missing' },
    null,
    {},
  ]) {
    expect(review([first as Mark, ...marks])).toEqual(failure('invalid'))
  }
})

it('rebuilds stored evidence from known fields, with independent copies and exact table edges', () => {
  for (const edge of [vec(), vec(W, L)]) {
    const dirty = frames.map(({ frame }) => ({
      frame,
      filename: 'private',
      position: { ...edge, extra: 'ignored' },
    }))
    const clean = checkWindow(dirty, 15, 30, 1)
    dirty[0].position.x = 0.3
    expect(clean).toEqual({
      ok: true,
      spreadCm: 0,
      frames: frames.map(({ frame }) => ({ frame, position: edge })),
    })
  }
})

it('rejects malformed, out-of-bounds or inconsistent stored windows', () => {
  for (const raw of [
    null,
    {},
    frames.slice(1),
    [...frames, frame(31)],
    [frames[0], frames[2], frames[1]],
    [frame(21), frame(24), frame(26)],
    [frame(21), frame(24), frame(27, 0.52)],
    ...[
      null,
      {},
      frame(15),
      frame(21.5),
      frame(24),
      frame(NaN),
      frame(21, NaN),
      frame(21, W + 1e-12),
      frame(21, 0, L + 1e-12),
      frame(21, -1e-12),
      frame(21, 0, -1e-12),
      { frame: '21', position: vec() },
      { frame: 21, position: { x: '0', y: 1 } },
      { ...frame(21), gap: 'cut' },
    ].map((first) => [first, frames[1], frames[2]]),
  ])
    expect(checkWindow(raw, 15, 30, 1).ok).toBe(false)
})

it('guards input ranges even if there are too few marks', () => {
  for (const [strike, fps, radius] of [
    [-1, 30, 1],
    [NaN, 30, 1],
    [15.1, 30, 1],
    [Number.MAX_SAFE_INTEGER + 1, 30, 1],
    [15, 0, 1],
    [15, -1, 1],
    [15, NaN, 1],
    [15, Infinity, 1],
    [15, 30, 0],
    [15, 30, -1],
    [15, 30, NaN],
    [15, 30, 101],
  ]) {
    expect(checkRest([], strike, fps, radius)).toEqual(failure('invalid'))
    expect(checkWindow(frames, strike, fps, radius)).toEqual(failure('invalid'))
  }
})
