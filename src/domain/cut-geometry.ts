import {
  R,
  add,
  dot,
  launch,
  norm,
  perp,
  sub,
  unit,
  vec,
  type Model,
  type Point,
} from '@/physics/model'
import { cloth, slip } from '@/physics/forces'
import { forwardSpin } from '@/physics/kinematics'
import { ballById, type BallId, type MultiResult } from '@/physics/multi-model'
import { setupModel, type MultiShotInput, type TableSetup } from './multi-setup'
import { runMultiShot, type MultiShotOutcome } from './multi-shot'

export type CutFractionId = 'full' | 'three-quarter' | 'half' | 'quarter' | 'eighth' | 'thin'
export type ArrivalRollState = 'draw' | 'stun' | 'follow'

export type CueContactPreview = {
  hitsTarget: boolean
  reachesTarget: boolean
  ghost?: Point
  normal?: Point
  cutDeg?: number
  /** Signed sine of cut angle in [-1, 1]: positive means cue hits right side of object ball (cuts left). */
  signedOverlapOffset?: number
  fraction?: CutFractionId
  arrivalRoll?: ArrivalRollState
  arrivalForwardSpin?: number
}

/** Apparent fractional ball overlap viewed from the shooter's eye: 1 - sin(cutAngle). */
export function cutOverlapFraction(cutDeg: number): number {
  const rad = (Math.max(0, Math.min(90, Math.abs(cutDeg))) * Math.PI) / 180
  return Math.max(0, Math.min(1, 1 - Math.sin(rad)))
}

/** Map an unsigned cut angle in degrees to standard pool fractional aiming labels. */
export function cutFractionId(cutDeg: number): CutFractionId {
  const overlap = cutOverlapFraction(cutDeg)
  if (overlap >= 0.92) return 'full'
  if (overlap >= 0.63) return 'three-quarter'
  if (overlap >= 0.37) return 'half'
  if (overlap >= 0.19) return 'quarter'
  if (overlap >= 0.08) return 'eighth'
  return 'thin'
}

/** Exact Dr. Dave 30-degree natural-follow deflection angle (degrees from incoming cue heading)
 * for a rolling cue ball striking a stationary object ball at cut angle `cutDeg`. */
export function naturalFollowDeflectionDeg(cutDeg: number): number {
  const rad = (Math.max(0, Math.min(90, Math.abs(cutDeg))) * Math.PI) / 180
  const s = Math.sin(rad)
  const c = Math.cos(rad)
  return (Math.atan2(5 * s * c, 5 * s * s + 2) * 180) / Math.PI
}

/** Fast pre-shot approach probe for a target ball: computes cut geometry and real cloth arrival
 * roll state without simulating or exposing the post-impact cue trajectory. */
export function predictCueContactState(
  setup: TableSetup,
  shot: MultiShotInput,
  targetBallId?: BallId,
): CueContactPreview {
  if (!targetBallId) return { hitsTarget: false, reachesTarget: false }
  const cue = setup.balls.find((b) => b.role === 'cue')
  const target = setup.balls.find((b) => b.id === targetBallId)
  if (!cue || !target) return { hitsTarget: false, reachesTarget: false }

  const d = vec(Math.sin(shot.angle), Math.cos(shot.angle))
  const rel = sub(target.p, cue.p)
  const proj = dot(rel, d)
  if (proj <= 0) return { hitsTarget: false, reachesTarget: false }
  const perpDist2 = dot(rel, rel) - proj * proj
  const limit2 = 4 * R * R
  if (perpDist2 >= limit2) return { hitsTarget: false, reachesTarget: false }

  const travel = Math.max(0, proj - Math.sqrt(limit2 - perpDist2))
  const ghost = add(cue.p, d, travel)
  const normal = unit(sub(target.p, ghost))
  const cutDeg =
    (Math.atan2(Math.abs(dot(d, perp(normal))), Math.max(0, dot(d, normal))) * 180) / Math.PI
  const rightAxis = vec(d.y, -d.x)
  const signedOverlapOffset = Math.max(
    -1,
    Math.min(1, dot(sub(ghost, target.p), rightAxis) / (2 * R)),
  )

  const m = setupModel(setup)
  const b = launch(cue.p, shot.angle, shot.speed, shot.tip)
  let remaining = travel
  const dt = m.step
  let steps = 0
  while (remaining > m.epsilon && steps < 4000) {
    const speed = norm(b.v)
    if (speed <= m.epsilon) {
      return {
        hitsTarget: true,
        reachesTarget: false,
        ghost,
        normal,
        cutDeg,
        signedOverlapOffset,
        fraction: cutFractionId(cutDeg),
      }
    }
    const stepTime = Math.min(dt, remaining / speed)
    b.p = add(b.p, b.v, stepTime)
    cloth(b, stepTime, m)
    remaining -= speed * stepTime
    steps++
  }

  const fwd = forwardSpin(b.w, b.v)
  const slipSpeed = norm(slip(b))
  const arrivalRoll: ArrivalRollState =
    slipSpeed <= 0.02 ? 'follow' : Math.abs(fwd) <= 8 ? 'stun' : fwd < 0 ? 'draw' : 'follow'

  return {
    hitsTarget: true,
    reachesTarget: true,
    ghost,
    normal,
    cutDeg,
    signedOverlapOffset,
    fraction: cutFractionId(cutDeg),
    arrivalRoll,
    arrivalForwardSpin: fwd,
  }
}

export type MultiGhostContact = {
  targetId: BallId
  contactTime: number
  ghost: Point
  object: Point
  normal: Point
  tangent: Point
  full: boolean
  cutDeg: number
  fraction: CutFractionId
  arrivalRoll: ArrivalRollState
  /** Signed throw degrees: positive = thrown left of line of centers, negative = right. */
  throwDeg: number
  /** Unit post-impact direction of the struck ball (for Throw vector overlay). */
  thrownDir: Point
  railFirst: boolean
}

/** Signed angle in degrees from geometric normal to actual post-impact object-ball velocity. */
export function throwAngleDegFromVectors(normal: Point, velocity: Point): number {
  const speed = norm(velocity)
  if (speed <= 1e-6) return 0
  const forward = dot(velocity, normal)
  const lateral = dot(velocity, perp(normal))
  return (Math.atan2(lateral, Math.max(1e-9, forward)) * 180) / Math.PI
}

/** Compute full first-contact geometry + throw vector for any planar-2 multi-ball layout. */
export function multiGhostContact(
  setup: TableSetup,
  shot: MultiShotInput,
  existingOutcome?: MultiShotOutcome,
): { outcome: MultiShotOutcome; contact?: MultiGhostContact } {
  const outcome = existingOutcome ?? runMultiShot(setup, shot)
  const m = setupModel(setup)
  const index = outcome.result.events.findIndex(
    (e) => e.kind === 'ball' && (e.a === 'cue' || e.b === 'cue'),
  )
  if (index < 0) return { outcome }
  const ev = outcome.result.events[index]
  if (ev.kind !== 'ball') return { outcome }

  const targetId = ev.a === 'cue' ? ev.b : ev.a
  const cueBefore = ballById(ev.before, 'cue')
  const objBefore = ballById(ev.before, targetId)
  const objAfter = ballById(ev.after, targetId)
  if (!cueBefore || !objBefore || !objAfter || cueBefore.gone || objBefore.gone) {
    return { outcome }
  }

  const speed = norm(cueBefore.v)
  const normal = unit(sub(objBefore.p, cueBefore.p))
  const approach = dot(cueBefore.v, normal)
  if (speed <= m.epsilon || approach <= 0) return { outcome }

  const axis = perp(normal)
  const along = dot(cueBefore.v, axis)
  const full = Math.abs(along) <= m.epsilon * speed
  const cutDeg = full ? 0 : (Math.atan2(Math.abs(along), approach) * 180) / Math.PI
  const tangent = !full && along < 0 ? vec(-axis.x, -axis.y) : axis
  const fwd = forwardSpin(cueBefore.w, cueBefore.v)
  const slipSpeed = norm(slip(cueBefore))
  const arrivalRoll: ArrivalRollState =
    slipSpeed <= 0.02 ? 'follow' : Math.abs(fwd) <= 8 ? 'stun' : fwd < 0 ? 'draw' : 'follow'
  const throwDeg = throwAngleDegFromVectors(normal, objAfter.v)
  const thrownDir = norm(objAfter.v) > m.epsilon ? unit(objAfter.v) : normal
  const railFirst = outcome.result.events
    .slice(0, index)
    .some((e) => e.kind === 'rail' && e.id === 'cue')

  return {
    outcome,
    contact: {
      targetId,
      contactTime: ev.before.time,
      ghost: { ...cueBefore.p },
      object: { ...objBefore.p },
      normal,
      tangent,
      full,
      cutDeg,
      fraction: cutFractionId(cutDeg),
      arrivalRoll,
      throwDeg,
      thrownDir,
      railFirst,
    },
  }
}

/** Locate cloth points where the cue ball transitions from sliding into pure rolling. */
export function slideToRollPoints(result: MultiResult, m: Pick<Model, 'epsilon'>): Point[] {
  const points: Point[] = []
  const slipThreshold = 0.04
  const minSpeed = 0.05
  let prevSliding = false

  for (let i = 0; i < result.frames.length; i++) {
    const cue = ballById(result.frames[i], 'cue')
    if (!cue || cue.gone) {
      prevSliding = false
      continue
    }
    const speed = norm(cue.v)
    if (speed <= minSpeed) {
      prevSliding = false
      continue
    }
    const isSliding = norm(slip(cue)) > slipThreshold
    if (prevSliding && !isSliding) {
      const prev = points.at(-1)
      if (!prev || norm(sub(cue.p, prev)) > m.epsilon + 0.03) {
        points.push({ ...cue.p })
      }
    }
    prevSliding = isSliding
  }

  return points
}
