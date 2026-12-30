import {
  R,
  add,
  defaults,
  dot,
  norm,
  perp,
  sub,
  unit,
  type Model,
  type Point,
} from '@/physics/model'
import { closestOnSegment } from '@/physics/kinematics'
import { playableOn, pocketCenter, type PocketId } from './multi-setup'

export type ZoneEvaluation = {
  distanceMeters: number
  distanceDiamonds: number
  inside: boolean
}

export type ShapeSide = 'left' | 'right' | 'straight'

export type ShapeFailureReason =
  | 'impossible-cut'
  | 'ghost-off-table'
  | 'blocked-cue'
  | 'blocked-object'
  | 'wrong-side'
  | 'cut-too-straight'
  | 'cut-too-thin'
  | 'too-close'
  | 'too-far'
  | 'rail-frozen'

export type ShapeCriteria = {
  allowedSides?: readonly ShapeSide[]
  minCutDeg?: number
  maxCutDeg?: number
  /** Angles at or below this threshold classify as 'straight'. Defaults to 2 degrees. */
  straightToleranceDeg?: number
  minCueToTarget?: number
  maxCueToTarget?: number
  minRailClearance?: number
  /** Defaults to true. */
  requireClearPath?: boolean
}

export type NextBallShape = {
  ghost: Point
  ghostPlayable: boolean
  playableCut: boolean
  cutDeg: number
  /** Positive when cue sits left of the target-to-pocket shot line, negative when right. */
  signedCutDeg: number
  side: ShapeSide
  cueToTarget: number
  cueToGhost: number
  objectToPocket: number
  railClearance: number
  cueBlocked: boolean
  objectBlocked: boolean
  passed: boolean
  reasons: ShapeFailureReason[]
}

export function evaluateZone(
  cuePos: Point,
  center: Point,
  radius: number,
  m: Pick<Model, 'tableWidth' | 'epsilon'> = defaults,
): ZoneEvaluation {
  const distanceMeters = norm(sub(cuePos, center))
  return {
    distanceMeters,
    distanceDiamonds: (distanceMeters * 4) / m.tableWidth,
    inside: distanceMeters <= radius + m.epsilon,
  }
}

/** Evaluate next-ball position quality relative to a target ball and pocket,
 * accounting for cut angle, side of the shot line, blocker occlusion, distance, and rail clearance. */
export function evaluateNextBallShape(
  cuePos: Point,
  targetPos: Point,
  pocket: PocketId,
  otherBalls: readonly Point[],
  m: Model,
  criteria: ShapeCriteria = {},
): NextBallShape {
  const pocketPos = pocketCenter(pocket, m)
  const toPocket = sub(pocketPos, targetPos)
  const objectToPocket = norm(toPocket)
  const shotDir = unit(toPocket)
  const ghost = add(targetPos, shotDir, -2 * R)
  const ghostPlayable = playableOn(ghost, m)

  const cueToTarget = norm(sub(targetPos, cuePos))
  const toGhost = sub(ghost, cuePos)
  const cueToGhost = norm(toGhost)
  const approachDir = cueToGhost > m.epsilon ? unit(toGhost) : shotDir

  const forward = dot(approachDir, shotDir)
  // Looking along shotDir toward the pocket, perp(shotDir) points left.
  // A cue ball positioned to the left of the shot line has positive offset along perp(shotDir).
  const leftAxis = perp(shotDir)
  const cueLeftOffset = dot(sub(cuePos, ghost), leftAxis)
  const lateral = dot(approachDir, leftAxis)

  const cutDeg = (Math.atan2(Math.abs(lateral), forward) * 180) / Math.PI
  const playableCut = forward > m.epsilon
  const sideSign = Math.abs(cueLeftOffset) <= m.epsilon ? 0 : cueLeftOffset > 0 ? 1 : -1
  const signedCutDeg = sideSign === 0 ? 0 : sideSign * cutDeg

  const straightTolerance = criteria.straightToleranceDeg ?? 2
  const side: ShapeSide =
    cutDeg <= straightTolerance ? 'straight' : cueLeftOffset >= 0 ? 'left' : 'right'

  const railClearance = Math.min(
    cuePos.x - R,
    m.tableWidth - R - cuePos.x,
    cuePos.y - R,
    m.tableLength - R - cuePos.y,
  )

  const clearance = 2 * R - m.epsilon
  const cueBlocked = otherBalls.some(
    (other) => closestOnSegment(other, cuePos, ghost).distance < clearance,
  )
  const objectBlocked = otherBalls.some(
    (other) => closestOnSegment(other, targetPos, pocketPos).distance < clearance,
  )

  const reasons: ShapeFailureReason[] = []
  if (!playableCut) reasons.push('impossible-cut')
  if (!ghostPlayable) reasons.push('ghost-off-table')

  const requireClearPath = criteria.requireClearPath ?? true
  if (requireClearPath && cueBlocked) reasons.push('blocked-cue')
  if (requireClearPath && objectBlocked) reasons.push('blocked-object')

  if (playableCut) {
    if (criteria.allowedSides && !criteria.allowedSides.includes(side)) {
      reasons.push('wrong-side')
    }
    if (criteria.minCutDeg !== undefined && cutDeg < criteria.minCutDeg - m.epsilon) {
      reasons.push('cut-too-straight')
    }
    if (criteria.maxCutDeg !== undefined && cutDeg > criteria.maxCutDeg + m.epsilon) {
      reasons.push('cut-too-thin')
    }
  }
  if (criteria.minCueToTarget !== undefined && cueToTarget < criteria.minCueToTarget - m.epsilon) {
    reasons.push('too-close')
  }
  if (criteria.maxCueToTarget !== undefined && cueToTarget > criteria.maxCueToTarget + m.epsilon) {
    reasons.push('too-far')
  }
  if (
    criteria.minRailClearance !== undefined &&
    railClearance < criteria.minRailClearance - m.epsilon
  ) {
    reasons.push('rail-frozen')
  }

  return {
    ghost,
    ghostPlayable,
    playableCut,
    cutDeg,
    signedCutDeg,
    side,
    cueToTarget,
    cueToGhost,
    objectToPocket,
    railClearance,
    cueBlocked,
    objectBlocked,
    passed: reasons.length === 0,
    reasons,
  }
}
