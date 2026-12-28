import { expect, it } from 'vitest'
import {
  indexAt,
  seekTime,
  lastFrame,
  putMark,
  segments,
  cutTime,
  exampleCorners,
} from '@/features/video/frames'
import { calibrate } from '@/features/video/projection'
import { norm, sub, vec } from '@/physics/model'
import { sample } from '@/domain/playback'
import { practice, straight } from '@/domain/practice'
import type { Mark } from '@/features/video/analysis'

it.each([24, 25, 30000 / 1001, 30, 60, 120, 240])(
  'steps on a %s fps grid without cumulative drift',
  (fps) => {
    const duration = Math.ceil((68 * 1000) / fps) / 1000
    expect(lastFrame(duration, fps)).toBe(67)
    for (let frame = 0; frame < 68; frame++) {
      const time = seekTime(frame, fps, duration)
      expect(indexAt(time, fps, duration)).toBe(frame)
      expect(time).toBeLessThan(duration)
    }
    expect(indexAt(0, fps, duration)).toBe(0)
    expect(indexAt(duration, fps, duration)).toBe(67)
    expect(seekTime(-1, fps, duration)).toBe(seekTime(0, fps, duration))
    expect(seekTime(68, fps, duration)).toBe(seekTime(67, fps, duration))
  },
)
it('replaces one correction per frame and breaks the observed trace at gaps and edits', () => {
  const point = (time: number): Mark => ({ time, position: vec(time, 0.5) })
  const marks = [point(1), point(2), point(3), point(4)]
  const gaps = putMark(putMark(marks, { time: 2, gap: 'missing' }), { time: 3.5, gap: 'cut' })
  expect(cutTime(gaps)).toBe(3.5)
  expect(segments(gaps)).toEqual([[vec(1, 0.5)], [vec(3, 0.5)]])
  expect(segments(putMark(gaps, point(2)))).toEqual([[vec(1, 0.5), vec(2, 0.5), vec(3, 0.5)]])
  expect(marks).toHaveLength(4)
})
it('recovers the sample clip scale and the simulated cue at frames 15 and 18', () => {
  const view = calibrate(exampleCorners)!
  const world = (x: number, y: number) => view.toWorld({ x: x / 480, y: y / 800 })!
  expect(norm(sub(world(60, 580), world(420, 580)))).toBeCloseTo(1.27, 9)
  const shot = practice(straight('stop'))
  for (const [frame, x, y] of [
    [15, 179, 281],
    [18, 219, 241],
  ]) {
    expect(norm(sub(world(x, y), sample(shot, frame / 30 - 0.5).cue.p))).toBeLessThan(0.003)
  }
})
