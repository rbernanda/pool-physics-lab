import type { Point } from '../physics/model'
import type { Mark } from './analysis'

export const frameRates = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60, 100, 120, 240]
export const nominal = (fps: number) =>
  [23.976, 29.97, 59.94].includes(fps) ? (Math.round(fps) * 1000) / 1001 : fps

export function isVideoFps(value: unknown): value is number {
  return frameRates.some((rate) => nominal(rate) === value)
}

// A constant-frame-rate time grid. Rounding avoids a phantom final frame
// when a container rounds its duration up to a whole millisecond.
export const lastFrame = (duration: number, fps: number) =>
  Math.max(0, Math.round(duration * fps) - 1)

export function seekTime(frame: number, fps: number, duration: number) {
  // Seek just inside the sample to tolerate rounded timestamps (e.g. WebM).
  const index = Math.max(0, Math.min(lastFrame(duration, fps), Math.round(frame)))
  return Math.min(duration, (index + 0.2) / fps)
}

export function indexAt(time: number, fps: number, duration: number) {
  return Math.max(0, Math.min(lastFrame(duration, fps), Math.floor(time * fps + 1e-7)))
}

export function putMark(marks: Mark[], mark: Mark): Mark[] {
  return [...marks.filter((m) => m.time !== mark.time), mark].sort((a, b) => a.time - b.time)
}

export function cutTime(marks: Mark[]) {
  return marks.find((m) => 'gap' in m && m.gap === 'cut')?.time ?? Infinity
}

/** Split on explicitly unknown locations. Do not join across a camera change. */
export function segments(marks: Mark[]) {
  const groups: Point[][] = []
  let current: Point[] = []
  for (const mark of marks) {
    if ('gap' in mark) {
      if (mark.gap === 'cut') break
      current = []
    } else {
      if (!current.length) groups.push(current)
      current.push(mark.position)
    }
  }
  return groups
}

export const exampleCorners: Point[] = [
  { x: 0.125, y: 0.95 },
  { x: 0.875, y: 0.95 },
  { x: 0.875, y: 0.05 },
  { x: 0.125, y: 0.05 },
]
