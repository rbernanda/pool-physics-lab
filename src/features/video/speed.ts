import { record } from '@/domain/inputs'
import { L, R, W, add, defaults, dot, norm, perp, sub, vec, type Point } from '@/physics/model'
import { legal, type Setup } from '@/domain/practice'
import type { Mark } from './analysis'
import { isVideoFps } from './frames'
import { maxSpeedSeconds, speedMath, type SpeedMath } from './speed-math'

export type SpeedEvidence = {
  method: 'cloth-1'
  originalSpeed: number
  start: Point
  end: Point
  endFrame: number
  average: number
  firstContactFrame?: number
}

export type SpeedInput = {
  setup: Setup
  marks: readonly Mark[]
  fps: number
  strikeFrame: number
  endFrame: number
  uncertaintyCm: number
  firstContactFrame?: number
}

export type SpeedCheck =
  | {
      ok: false
      reason: 'invalid' | 'window' | 'gap' | 'contact' | 'alignment' | 'path' | 'start' | 'end'
    }
  | { ok: true; value: SpeedMath; distanceM: number; start: Point; end: Point }

function point(value: unknown): Point | undefined {
  if (!record(value)) return
  const { x, y } = value
  if (typeof x === 'number' && x >= 0 && x <= W && typeof y === 'number' && y >= 0 && y <= L)
    return vec(x, y)
}

/** Reject a possible cushion/pocket or object contact along the swept segment,
 * allowing one marking radius around the observed center line. */
function clear(a: Point, b: Point, object: Point, radius: number) {
  for (const p of [a, b])
    if (Math.min(p.x, W - p.x, p.y, L - p.y) <= R + radius + defaults.epsilon) return false
  const v = sub(b, a)
  const t = Math.max(0, Math.min(1, dot(sub(object, a), v) / (dot(v, v) || 1)))
  return norm(sub(object, add(a, v, t))) > 2 * R + radius + defaults.epsilon
}

/** Endpoints are observed, never filled in from the setup. The player
 * must still verify continuous visibility and no unmarked contacts. */
export function measureSpeed({
  setup,
  marks,
  fps,
  strikeFrame,
  endFrame,
  uncertaintyCm,
  firstContactFrame,
}: SpeedInput): SpeedCheck {
  const invalid = { ok: false, reason: 'invalid' } as const
  if (
    !legal(setup) ||
    !isVideoFps(fps) ||
    !Number.isSafeInteger(strikeFrame) ||
    strikeFrame < 0 ||
    !Number.isSafeInteger(endFrame) ||
    !(uncertaintyCm > 0 && uncertaintyCm <= 100)
  )
    return invalid
  const count = endFrame - strikeFrame
  if (count < 2 || count / fps > maxSpeedSeconds) return { ok: false, reason: 'window' }
  if (firstContactFrame !== undefined) {
    if (!Number.isSafeInteger(firstContactFrame) || firstContactFrame < strikeFrame) return invalid
    if (firstContactFrame <= endFrame) return { ok: false, reason: 'contact' }
  }
  const trace: Point[] = []
  let previous = -1
  let start: Point | undefined, end: Point | undefined
  for (const mark of marks) {
    const frame = Math.round(mark.time * fps)
    if (
      !Number.isSafeInteger(frame) ||
      Math.abs(mark.time * fps - frame) > 1e-7 ||
      frame <= previous
    )
      return invalid
    previous = frame
    if (frame < strikeFrame || frame > endFrame) continue
    if ('gap' in mark) return { ok: false, reason: 'gap' }
    const p = point(mark.position)
    if (!p) return invalid
    if (frame === strikeFrame) start = p
    if (frame === endFrame) end = p
    trace.push(p)
  }
  if (!start) return { ok: false, reason: 'start' }
  if (!end) return { ok: false, reason: 'end' }
  const r = uncertaintyCm / 100
  const tolerance = 2 * r + defaults.epsilon
  const d = vec(Math.sin(setup.angle), Math.cos(setup.angle))
  const delta = sub(end, start)
  const distanceM = norm(delta)
  const across = perp(d)
  if (
    !clear(start, end, setup.object, r) ||
    !clear(setup.cue, add(setup.cue, d, distanceM), setup.object, 0)
  )
    return { ok: false, reason: 'contact' }
  if (
    norm(sub(start, setup.cue)) > tolerance ||
    Math.hypot(Math.min(0, dot(delta, d)), dot(delta, across)) > tolerance
  )
    return { ok: false, reason: 'alignment' }
  // Every pair must admit the same straight heading within two marking radii.
  let furthest = 0,
    left = 0,
    right = 0
  for (let i = 1; i < trace.length; i++) {
    if (!clear(trace[i - 1], trace[i], setup.object, r)) return { ok: false, reason: 'contact' }
    const offset = sub(trace[i], start)
    const along = dot(offset, d)
    const lateral = dot(offset, across)
    left = Math.min(left, lateral)
    right = Math.max(right, lateral)
    if (along + tolerance < furthest || right - left > tolerance)
      return { ok: false, reason: 'path' }
    furthest = Math.max(along, furthest)
  }
  const value = speedMath(distanceM, count, fps, uncertaintyCm, setup)
  return value ? { ok: true, value, distanceM, start, end } : invalid
}

export function speedEvidence(input: SpeedInput, result: SpeedCheck): SpeedEvidence | undefined {
  if (!result.ok || result.value.launch === undefined) return
  const { start, end, value } = result
  const { setup, endFrame, firstContactFrame } = input
  return {
    method: 'cloth-1',
    originalSpeed: setup.speed,
    start,
    end,
    endFrame,
    average: value.average,
    ...(firstContactFrame === undefined ? {} : { firstContactFrame }),
  }
}

/** Recompute from sanitized observations and versioned law. Neither cached
 * averages nor user-supplied velocities can authorize an invalid fit. */
export function readSpeedEvidence(
  value: unknown,
  setup: Setup,
  strikeFrame: number,
  fps: number,
  uncertaintyCm: number,
): SpeedEvidence | undefined {
  if (!Number.isFinite(setup.speed) || !record(value) || value.method !== 'cloth-1') return
  const { originalSpeed, endFrame, firstContactFrame, average } = value
  if (
    typeof originalSpeed !== 'number' ||
    !(originalSpeed >= 0.2 && originalSpeed <= 5) ||
    typeof endFrame !== 'number' ||
    typeof average !== 'number' ||
    !Number.isFinite(average) ||
    (firstContactFrame !== undefined && typeof firstContactFrame !== 'number')
  )
    return
  const start = point(value.start),
    end = point(value.end)
  if (!start || !end) return
  const input: SpeedInput = {
    setup: { ...setup, speed: originalSpeed },
    fps,
    strikeFrame,
    endFrame,
    firstContactFrame,
    uncertaintyCm,
    marks: [
      { time: strikeFrame / fps, position: start },
      { time: endFrame / fps, position: end },
    ],
  }
  const result = measureSpeed(input)
  if (
    !result.ok ||
    result.value.launch === undefined ||
    Math.abs(average - result.value.average) > defaults.epsilon ||
    Math.abs(setup.speed - result.value.launch) > defaults.epsilon
  )
    return
  return speedEvidence(input, result)
}

export function speedFields(speed?: SpeedEvidence): Record<string, number | string | undefined> {
  return {
    speed_method: speed?.method ?? 'manual',
    original_speed_m_s: speed?.originalSpeed,
    speed_end_frame: speed?.endFrame,
    speed_start_x_m: speed?.start.x,
    speed_start_y_m: speed?.start.y,
    speed_end_x_m: speed?.end.x,
    speed_end_y_m: speed?.end.y,
    average_speed_m_s: speed?.average,
    first_contact_frame: speed?.firstContactFrame,
  }
}
