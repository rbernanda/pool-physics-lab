import { record } from '@/domain/inputs'
import {
  R,
  W,
  L,
  defaults,
  normals,
  sub,
  add,
  dot,
  norm,
  vec,
  type Point,
  type Rail,
} from '@/physics/model'
import { incidence } from '@/physics/kinematics'
import type { Mark } from './analysis'
import { isVideoFps } from './frames'
import type { SpeedEvidence } from './speed'

export type AngleReading = {
  angle: number
  low: number
  high: number
  /** Sign of the along-rail component in world coordinates, zero if unresolved. */
  direction: -1 | 0 | 1
}
export type CueContact = { frame: number; kind: Rail | 'ball' }
export type RailFrames = [number, number, number, number]
export type RailReading = {
  rail: Rail
  frame: number
  frames: RailFrames
  points: [Point, Point, Point, Point]
  previous: CueContact[]
  entry: AngleReading
  exit: AngleReading
}

export const sides: Rail[] = ['right', 'left', 'far', 'near']
export const maxRailSeconds = 0.35
const maxAcceleration = defaults.gravity * 0.35
export type RailContext = {
  strikeFrame: number
  fps: number
  uncertaintyCm: number
  object: Point
  speed?: SpeedEvidence
}
type RailInput = RailContext & {
  marks: readonly Mark[]
  rail: Rail
  frame: number
  frames: RailFrames
  contacts: readonly CueContact[]
}
export type RailIssue =
  | 'invalid'
  | 'window'
  | 'gap'
  | 'contact'
  | 'speed'
  | 'grazing'
  | 'direction'
  | 'pocket'
  | 'inconsistent'
  | 'short'
export type RailCheck = { ok: true; reading: RailReading } | { ok: false; reason: RailIssue }

const isFrame = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const isRail = (v: unknown): v is Rail => sides.some((r) => r === v)
const isPoint = (v: unknown): v is Point =>
  record(v) &&
  typeof v.x === 'number' &&
  v.x >= 0 &&
  v.x <= W &&
  typeof v.y === 'number' &&
  v.y >= 0 &&
  v.y <= L
const isVertical = (rail: Rail) => rail === 'left' || rail === 'right'
const tangent = (p: Point, rail: Rail) => (isVertical(rail) ? p.y : p.x)
const clearance = (p: Point, rail: Rail) =>
  dot(p, normals[rail]) + (rail === 'right' ? W : rail === 'far' ? L : 0) - R
function pocket(p: Point, rail: Rail, r: number) {
  const x = tangent(p, rail)
  const long = isVertical(rail)
  return (
    Math.min(x, (long ? L : W) - x) <= defaults.cornerMouth + r ||
    (long && Math.abs(x - L / 2) <= defaults.sideMouth + r)
  )
}

/** Two independent radial marking bounds give a disk of radius 2r around
 * the displacement. The two tangents to the disk bound its direction. */
function angle(v: Point, rail: Rail, r: number): AngleReading {
  const central = incidence(v, normals[rail])!
  const swing = (Math.asin((2 * r) / norm(v)) * 180) / Math.PI
  const along = tangent(v, rail)
  return {
    angle: central,
    low: Math.max(0, central - swing),
    high: Math.min(90, central + swing),
    direction: Math.abs(along) <= 2 * r ? 0 : along > 0 ? 1 : -1,
  }
}

/** Continue a local chord toward the selected frame. Include endpoint
 * uncertainty, half a frame of timing, and bounded cloth acceleration.
 * This is a plausibility check, never a measured contact position. */
function approach(
  outer: Point,
  inner: Point,
  span: number,
  offset: number,
  fps: number,
  r: number,
) {
  const drift = sub(inner, outer)
  const ratio = offset / span
  const duration = (offset + 0.5) / fps
  const bound =
    r * (1 + (2 * (offset + 0.5)) / span) +
    (norm(drift) * 0.5) / span +
    (maxAcceleration * duration * (duration + span / fps)) / 2
  return { center: add(inner, drift, ratio), bound }
}
function crossesObject(a: Point, b: Point, object: Point, r: number) {
  const v = sub(b, a)
  const k = Math.min(1, Math.max(0, dot(sub(object, a), v) / (dot(v, v) || 1)))
  return norm(sub(object, add(a, v, k))) <= 2 * R + r
}

/** Require a single uninterrupted cue rebound with an observed contact
 * sequence. The caller separately confirms visibility between sparse marks. */
export function measureRail({
  marks,
  rail,
  frame,
  frames,
  contacts,
  strikeFrame,
  fps,
  uncertaintyCm,
  object,
  speed,
}: RailInput): RailCheck {
  const fail = (reason: RailIssue): RailCheck => ({ ok: false, reason })
  if (
    !isRail(rail) ||
    !isVideoFps(fps) ||
    !isFrame(frame) ||
    !isFrame(strikeFrame) ||
    !isPoint(object) ||
    !(uncertaintyCm > 0 && uncertaintyCm <= 100) ||
    frames.length !== 4 ||
    !frames.every(isFrame)
  )
    return fail('invalid')
  const [a, b, c, d] = frames
  if (
    !(strikeFrame <= a && a < b && b < frame && frame < c && c < d) ||
    Math.max(frame - a, d - frame) / fps > maxRailSeconds
  )
    return fail('window')
  const previous: CueContact[] = []
  let last = strikeFrame - 1
  for (const event of contacts) {
    if (
      !isFrame(event.frame) ||
      event.frame <= last ||
      (event.kind !== 'ball' && !isRail(event.kind))
    )
      return fail('invalid')
    last = event.frame
    if (event.frame > d) continue
    if (event.frame >= a) return fail('contact')
    previous.push({ frame: event.frame, kind: event.kind })
  }
  const first = previous[0]?.frame ?? frame
  if (
    speed &&
    (speed.endFrame >= a ||
      speed.endFrame >= first ||
      (speed.firstContactFrame !== undefined && speed.firstContactFrame !== first))
  )
    return fail('speed')

  const r = uncertaintyCm / 100,
    tolerance = 2 * r + defaults.epsilon
  const trace = new Map<number, Point>()
  last = -1
  for (const mark of marks) {
    const f = Math.round(mark.time * fps)
    if (!isFrame(f) || f <= last || Math.abs(mark.time * fps - f) > 1e-7) return fail('invalid')
    last = f
    if (f > d) continue
    if ('gap' in mark) {
      if (mark.gap === 'cut' || f >= a) return fail('gap')
      continue
    }
    if (f < a) continue
    const p = mark.position
    if (!isPoint(p)) return fail('invalid')
    if (sides.some((s) => s !== rail && clearance(p, s) <= r)) return fail('contact')
    if (clearance(p, rail) < -r) return fail('invalid')
    if (clearance(p, rail) <= r && pocket(p, rail, r)) return fail('pocket')
    trace.set(f, vec(p.x, p.y))
  }
  const A = trace.get(a),
    B = trace.get(b),
    C = trace.get(c),
    D = trace.get(d)
  if (!A || !B || !C || !D) return fail('invalid')
  const incoming = sub(B, A),
    outgoing = sub(D, C)
  if (Math.min(norm(incoming), norm(outgoing)) <= tolerance) return fail('short')
  const entryNormal = -dot(incoming, normals[rail]),
    exitNormal = dot(outgoing, normals[rail])
  if (Math.min(entryNormal, exitNormal) <= 0) return fail('direction')
  if (Math.min(entryNormal, exitNormal) <= tolerance) return fail('grazing')
  const before = approach(A, B, b - a, frame - b, fps, r),
    after = approach(D, C, d - c, c - frame, fps, r)
  const at = trace.get(frame)
  if (
    [before, after].some(
      ({ center, bound }) =>
        Math.abs(clearance(center, rail)) > bound || (at && norm(sub(at, center)) > bound + r),
    ) ||
    norm(sub(before.center, after.center)) > before.bound + after.bound
  )
    return fail('inconsistent')
  // Intersect each directed chord with the finite-radius contact plane.
  const hitIn = add(B, incoming, clearance(B, rail) / entryNormal)
  const hitOut = add(C, outgoing, -clearance(C, rail) / exitNormal)
  if (pocket(hitIn, rail, r) || pocket(hitOut, rail, r)) return fail('pocket')
  if (
    !previous.some((e) => e.kind === 'ball') &&
    (crossesObject(A, hitIn, object, r) || crossesObject(hitOut, D, object, r))
  )
    return fail('contact')

  // Extra observations must approach the same plane then recede. Reject
  // reversals even when the four chosen endpoints would look plausible.
  let nearest = Infinity,
    farthest = -Infinity
  for (const [f, p] of trace) {
    // For a smooth path with |a| bounded, deviation from its secant is
    // at most |a| |t-t1| |t-t2| / 2. Outside the two marks, grow the
    // position error by the absolute interpolation weights as well.
    if (f !== frame) {
      const [i, j, P, v] =
        f < frame ? ([a, b, A, incoming] as const) : ([c, d, C, outgoing] as const)
      const t = (f - i) / (j - i)
      const expected = add(P, v, t)
      const bound =
        r * (1 + Math.abs(1 - t) + Math.abs(t)) +
        (maxAcceleration * Math.abs((f - i) * (f - j))) / (2 * fps * fps)
      if (norm(sub(p, expected)) > bound + defaults.epsilon) return fail('contact')
    }
    const gap = clearance(p, rail)
    if (f <= frame) {
      if (gap > nearest + tolerance) return fail('contact')
      nearest = Math.min(nearest, gap)
    }
    if (f >= frame) {
      if (gap < farthest - tolerance) return fail('contact')
      farthest = Math.max(farthest, gap)
    }
  }
  return {
    ok: true,
    reading: {
      rail,
      frame,
      frames: [a, b, c, d],
      points: [A, B, C, D],
      previous,
      entry: angle(incoming, rail, r),
      exit: angle(outgoing, rail, r),
    },
  }
}

/** Rebuild the observation from four saved centers. Discard cached angles
 * and any extraneous fields, including any purported model results. */
export function readRail(value: unknown, context: RailContext): RailReading | undefined {
  if (
    !record(value) ||
    !isRail(value.rail) ||
    !isFrame(value.frame) ||
    !Array.isArray(value.frames) ||
    value.frames.length !== 4 ||
    !value.frames.every(isFrame) ||
    !Array.isArray(value.points) ||
    value.points.length !== 4 ||
    !value.points.every(isPoint) ||
    !Array.isArray(value.previous)
  )
    return
  const [a, b, c, d] = value.frames
  const contacts: CueContact[] = []
  for (const item of value.previous) {
    if (
      !record(item) ||
      !isFrame(item.frame) ||
      item.frame >= a ||
      !(item.kind === 'ball' || isRail(item.kind))
    )
      return
    contacts.push({ frame: item.frame, kind: item.kind })
  }
  const frames: RailFrames = [a, b, c, d]
  const points = value.points
  const result = measureRail({
    ...context,
    rail: value.rail,
    frame: value.frame,
    frames,
    contacts,
    marks: frames.map((f, i) => ({ time: f / context.fps, position: points[i] })),
  })
  if (result.ok) return result.reading
}
