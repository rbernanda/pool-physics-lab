import { record } from '@/domain/inputs'
import { L, W, norm, sub, type Point } from '@/physics/model'
import type { Mark } from '@/features/video/analysis'
import { withinUncertainty } from './analysis'

/** Zero-based clip frames and observed cue centers in table meters. */
export type RestFrame = { frame: number; position: Point }
export type RestWindow = [RestFrame, RestFrame, RestFrame]
export const restSpanSeconds = 0.2
export type RestCheck =
  | { ok: true; frames: RestWindow; spreadCm: number }
  | { ok: false; reason: 'needMarks' | 'gap' | 'short' | 'moving' | 'lateContact' | 'invalid' }

const invalid = { ok: false, reason: 'invalid' } as const

function validInputs(
  strikeFrame: number,
  fps: number,
  uncertaintyCm: number,
  firstContactFrame?: number,
) {
  return (
    Number.isSafeInteger(strikeFrame) &&
    strikeFrame >= 0 &&
    (firstContactFrame === undefined ||
      (Number.isSafeInteger(firstContactFrame) && firstContactFrame >= strikeFrame)) &&
    Number.isFinite(fps) &&
    fps > 0 &&
    Number.isFinite(uncertaintyCm) &&
    uncertaintyCm > 0 &&
    uncertaintyCm <= 100
  )
}

function onCloth(p: unknown): p is Point {
  if (!record(p)) return false
  const { x, y } = p
  return typeof x === 'number' && x >= 0 && x <= W && typeof y === 'number' && y >= 0 && y <= L
}

function readFrame(value: unknown): RestFrame | undefined {
  if (!record(value) || 'gap' in value) return
  const { frame, position } = value
  if (typeof frame !== 'number' || !Number.isSafeInteger(frame) || !onCloth(position)) return
  return { frame, position: { x: position.x, y: position.y } }
}

/** Recheck stored evidence without trusting a cached endpoint or spread.
 * The observed endpoint is the last center, with the other two as checks.
 * The spread is the largest of all three pairwise distances. */
export function checkWindow(
  frames: unknown,
  strikeFrame: number,
  fps: number,
  uncertaintyCm: number,
  firstContactFrame?: number,
): RestCheck {
  if (
    !validInputs(strikeFrame, fps, uncertaintyCm, firstContactFrame) ||
    !Array.isArray(frames) ||
    frames.length !== 3
  )
    return invalid
  const a = readFrame(frames[0]),
    b = readFrame(frames[1]),
    c = readFrame(frames[2])
  if (!a || !b || !c || a.frame <= strikeFrame || b.frame <= a.frame || c.frame <= b.frame)
    return invalid
  if (!Number.isFinite(c.frame / fps)) return invalid
  // A stop shot can show the impact and the first stationary center in one frame.
  if (firstContactFrame !== undefined && firstContactFrame > a.frame)
    return { ok: false, reason: 'lateContact' }
  if ((c.frame - a.frame) / fps < restSpanSeconds) return { ok: false, reason: 'short' }
  const spreadCm =
    100 *
    Math.max(
      norm(sub(a.position, b.position)),
      norm(sub(b.position, c.position)),
      norm(sub(a.position, c.position)),
    )
  if (!withinUncertainty(spreadCm, uncertaintyCm)) return { ok: false, reason: 'moving' }
  return { ok: true, frames: [a, b, c], spreadCm }
}

/** Use only the last three marked centers in the original camera view.
 * A gap resets the count, so an earlier pause cannot stand in for a finish.
 * This tests consistency of marks. The player still has to confirm rest. */
export function checkRest(
  marks: readonly Mark[],
  strikeFrame: number,
  fps: number,
  uncertaintyCm: number,
  firstContactFrame?: number,
): RestCheck {
  if (!validInputs(strikeFrame, fps, uncertaintyCm, firstContactFrame) || !Array.isArray(marks))
    return invalid
  const tail: RestFrame[] = []
  let previous = -1
  let gap = false
  for (const mark of marks) {
    if (!record(mark) || typeof mark.time !== 'number' || mark.time < 0) return invalid
    const index = mark.time * fps
    const frame = Math.round(index)
    // Tolerate floating-point roundoff from the player's frame / fps.
    if (!Number.isSafeInteger(frame) || frame <= previous || Math.abs(index - frame) > 1e-7)
      return invalid
    previous = frame
    if (frame < strikeFrame) continue
    if ('gap' in mark) {
      if ('position' in mark) return invalid
      if (mark.gap === 'cut') {
        gap = true
        break
      }
      if (mark.gap !== 'occluded' && mark.gap !== 'missing') return invalid
      tail.length = 0
      gap = true
    } else {
      if (!onCloth(mark.position)) return invalid
      if (frame === strikeFrame) continue
      if (tail.length === 3) tail.shift()
      tail.push({ frame, position: mark.position })
    }
  }
  if (tail.length < 3) return { ok: false, reason: gap ? 'gap' : 'needMarks' }
  return checkWindow(tail, strikeFrame, fps, uncertaintyCm, firstContactFrame)
}
