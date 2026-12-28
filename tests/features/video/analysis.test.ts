import { expect, it } from 'vitest'
import { ball, vec, type Frame, type Result } from '@/physics/model'
import { freeStart, practice } from '@/domain/practice'
import { compareVideo, videoCenter, type Mark } from '@/features/video/analysis'

const frame = (time: number, x: number, y: number, gone = false): Frame => ({
  time,
  cue: { ...ball(vec(x, y)), gone },
  object: ball(vec(0.3, 0.3)),
})
function result(frames: Frame[], status: Result['status'] = 'rest'): Result {
  return { frames, events: [], duration: frames.at(-1)?.time ?? 0, status }
}
const shot = result([frame(0, 0.2, 1), frame(1, 1, 1), frame(1, 1, 1), frame(2, 0.8, 1.8)])
const path = [vec(0.2, 1), vec(0.8, 1), vec(0.8, 2)]

it('interpolates on each side of simultaneous contact frames and holds a resting center', () => {
  expect(videoCenter(shot, 0)).toEqual(vec(0.2, 1))
  expect(videoCenter(shot, 0.5)?.x).toBeCloseTo(0.6, 12)
  expect(videoCenter(shot, 1)).toEqual(vec(1, 1))
  expect(videoCenter(shot, 1.5)).toEqual(vec(0.9, 1.4))
  expect(videoCenter(shot, 4)).toEqual(vec(0.8, 1.8))
  for (const t of [-1, NaN, Infinity]) expect(videoCenter(shot, t)).toBeUndefined()
  expect(videoCenter(result([]), 0)).toBeUndefined()
})

it('agrees with the solver at the first cue cushion and the end of a full shot', () => {
  const free = practice(freeStart())
  const hit = free.events.find((e) => e.id === 'cue' && e.kind === 'rail')!
  const marks = [hit.before, free.frames.at(-1)!].map((f) => ({
    time: 3 + f.time,
    position: f.cue.p,
  }))
  const out = compareVideo(free, 3, marks, [], 1)
  expect(out.model.n).toBe(2)
  expect(out.model.rmseCm).toBeCloseTo(0, 10)
  expect(out.drawing).toEqual({ n: 0, within: 0 })
})

it('compares time against model and closest path segment against drawing in cm', () => {
  const marks = [{ time: 10.5, position: vec(0.63, 0.96) }]
  const out = compareVideo(shot, 10, marks, path, 4)
  const [row] = out.rows
  expect(row.model!.dxCm).toBeCloseTo(3, 12)
  expect(row.model!.dyCm).toBeCloseTo(-4, 12)
  expect(row.model!.distanceCm).toBeCloseTo(5, 12)
  expect(row.drawing!.point.x).toBeCloseTo(0.63, 12)
  expect(row.drawing!.point.y).toBe(1)
  expect(row.drawing!.dyCm).toBeCloseTo(-4, 12)
  expect(out.drawing.within).toBe(1)
  expect(out.model.within).toBe(0)
})

it('excludes the full speed fit from model statistics while preserving residuals and drawing scores', () => {
  const marks = [
    { time: 2, position: vec(0.2, 1) },
    { time: 2.05, position: vec(0.24, 1.02) },
    { time: 2.1, position: vec(0.28, 1) },
    { time: 2.5, position: vec(0.63, 0.96) },
  ]
  const manual = compareVideo(shot, 2, marks, path, 1)
  const fitted = compareVideo(shot, 2, marks, path, 1, 2.1)
  expect(fitted.rows).toStrictEqual(manual.rows)
  expect(fitted.drawing).toStrictEqual(manual.drawing)
  expect(fitted.drawing.n).toBe(4)
  expect(manual.model.n).toBe(4)
  expect(fitted.model).toMatchObject({ n: 1, within: 0 })
  expect(fitted.model.meanCm).toBeCloseTo(5, 12)
  expect(fitted.model.rmseCm).toBeCloseTo(5, 12)
  const onlyFit = compareVideo(shot, 2, marks.slice(0, 3), path, 1, 2.1)
  expect(onlyFit.model).toEqual({ n: 0, within: 0 })
  expect(onlyFit.drawing.n).toBe(3)
})

it('uses the nearest finite segment, skips repeated vertices and clamps to endpoints', () => {
  const marks = [vec(0.83, 1.6), vec(0.8, 2.1), vec(0.1, 1.02)].map((position, time) => ({
    position,
    time,
  }))
  const { rows } = compareVideo(shot, 0, marks, [path[0], ...path], 1)
  expect(rows.map((r) => r.drawing?.point)).toEqual([vec(0.8, 1.6), path[2], path[0]])
  for (const invalid of [[], [path[0]], [path[0], path[0]], [...path, vec(NaN, 1)]])
    expect(compareVideo(shot, 0, marks, invalid, 1).drawing.n).toBe(0)
})

it('keeps occlusions and missing frames as gaps and ends at the earliest cut in clip time', () => {
  const marks: Mark[] = [
    { time: 2.7, position: vec(1, 1) },
    { time: 1.9, position: vec(1, 1) },
    { time: 2, position: vec(0.2, 1) },
    { time: 2.1, gap: 'occluded' },
    { time: 2.2, gap: 'missing' },
    { time: 2.3, position: vec(0.4, 1) },
    { time: 2.8, gap: 'cut' },
    { time: 2.6, gap: 'cut' },
    { time: 2.6, position: vec(1, 1) },
  ]
  const out = compareVideo(shot, 2, marks, path, 1)
  expect(out.rows.map((row) => row.mark)).toEqual(marks)
  expect(out.rows.filter((r) => r.model).map((r) => r.mark.time)).toEqual([2, 2.3])
  expect(out.rows.filter((r) => r.drawing).map((r) => r.mark.time)).toEqual([2, 2.3])
  expect(out.model.n).toBe(2)
  expect(out.model.meanCm).toBeCloseTo(2, 10)
  expect(out.model.rmseCm).toBeCloseTo(Math.sqrt(8), 10)
  expect(out.model.within).toBe(1)
  expect(out.drawing.within).toBe(2)
})

it('stops modeling at the exact pocket frame even after subtracting a clip origin', () => {
  const pocket = result([
    frame(0, 0.5, 1),
    frame(0.3, 0.03, 1.27),
    frame(0.3, 0.03, 1.27, true),
    frame(1, 0.03, 1.27, true),
  ])
  const marks = [2.1, 2.3, 2.4, 3.5].map((time) => ({ time, position: vec(0.3, 1) }))
  const out = compareVideo(pocket, 2, marks, path, 1)
  expect(out.model.n).toBe(1)
  expect(out.rows[0].model!.point.x).toBeCloseTo(0.5 - 0.47 / 3, 10)
  expect(out.drawing.n).toBe(4)
  expect(videoCenter(pocket, 0.3)).toBeUndefined()
})

it.each(['interrupted', 'timeout'] as const)(
  'never extrapolates an unresolved %s result',
  (status) => {
    const incomplete = { ...shot, status }
    expect(videoCenter(incomplete, shot.duration)).toEqual(vec(0.8, 1.8))
    expect(videoCenter(incomplete, shot.duration + 0.001)).toBeUndefined()
    const out = compareVideo(incomplete, 0, [{ time: 10, position: vec(0.3, 1) }], path, 1)
    expect(out.model).toEqual({ n: 0, within: 0 })
    expect(out.drawing.n).toBe(1)
  },
)

it('keeps invalid coordinates and timestamps out of both sample populations', () => {
  const marks = [
    { time: NaN, position: vec() },
    { time: 1, position: vec(NaN, 1) },
  ]
  const out = compareVideo(shot, 0, marks, path, 1)
  expect(out.model.n).toBe(0)
  expect(out.drawing.n).toBe(0)
})
