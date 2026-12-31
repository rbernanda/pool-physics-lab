import {
  R,
  add,
  dot,
  norm,
  perp,
  sub,
  unit,
  vec,
  type Model,
  type Point,
  type Rail,
} from '@/physics/model'
import {
  pocketCenter,
  toDiamonds,
  type MultiShotInput,
  type PocketId,
  type TableSetup,
} from './multi-setup'

export type DiamondScale = 'standard' | 'corner5' | 'plus'

export type RailDiamondLabel = {
  rail: Rail
  /** Position along the cushion plane in table meters. */
  p: Point
  text: string
  /** Optional accent for key reference numbers (e.g. Corner-5 origin/target). */
  accent?: boolean
}

export type OneRailMirrorGuide = {
  rail: Rail
  cue: Point
  target: Point
  reflectedTarget: Point
  cushionPoint: Point
  midpointOnRail: Point
  cushionDiamond: number
}

export type OneRailBankGuide = {
  rail: Rail
  target: Point
  pocketPos: Point
  reflectedPocket: Point
  cushionPoint: Point
  ghost: Point
  cushionDiamond: number
}

export type StudioReflectionGuide =
  | {
      kind: 'kick'
      rail: Rail
      cueStart: Point
      cushionPoint: Point
      bounceEnd: Point
      cushionDiamond: number
    }
  | {
      kind: 'bank'
      rail: Rail
      ghost: Point
      objectStart: Point
      cushionPoint: Point
      bounceEnd: Point
      cushionDiamond: number
    }

export type MultiRailReferenceGuide = {
  scale: 'corner5' | 'plus'
  labels: RailDiamondLabel[]
  /** Optional geometric reference segments from cue through the intended cushion chain. */
  points: Point[]
}

/** Reflect a point across a ball-center cushion contact plane (inset by R from the rail nose). */
export function reflectAcrossRail(
  p: Point,
  rail: Rail,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
): Point {
  switch (rail) {
    case 'left':
      return vec(2 * R - p.x, p.y)
    case 'right':
      return vec(2 * (m.tableWidth - R) - p.x, p.y)
    case 'near':
      return vec(p.x, 2 * R - p.y)
    case 'far':
      return vec(p.x, 2 * (m.tableLength - R) - p.y)
  }
}

/** Return the diamond coordinate (0..8 along long rails, 0..4 along short rails) of a cushion point. */
export function railDiamondCoord(
  p: Point,
  rail: Rail,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
): number {
  const d = toDiamonds(p, m)
  return rail === 'left' || rail === 'right' ? d.y : d.x
}

function intersectRailPlane(
  from: Point,
  to: Point,
  rail: Rail,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  let t = 0.5
  if (rail === 'left') {
    t = Math.abs(dx) > 1e-9 ? (R - from.x) / dx : 0.5
  } else if (rail === 'right') {
    t = Math.abs(dx) > 1e-9 ? (m.tableWidth - R - from.x) / dx : 0.5
  } else if (rail === 'near') {
    t = Math.abs(dy) > 1e-9 ? (R - from.y) / dy : 0.5
  } else {
    t = Math.abs(dy) > 1e-9 ? (m.tableLength - R - from.y) / dy : 0.5
  }
  const clampedT = Math.max(0, Math.min(1, t))
  return vec(from.x + dx * clampedT, from.y + dy * clampedT)
}

function projectToRail(p: Point, rail: Rail, m: Pick<Model, 'tableWidth' | 'tableLength'>): Point {
  switch (rail) {
    case 'left':
      return vec(R, Math.max(R, Math.min(m.tableLength - R, p.y)))
    case 'right':
      return vec(m.tableWidth - R, Math.max(R, Math.min(m.tableLength - R, p.y)))
    case 'near':
      return vec(Math.max(R, Math.min(m.tableWidth - R, p.x)), R)
    case 'far':
      return vec(Math.max(R, Math.min(m.tableWidth - R, p.x)), m.tableLength - R)
  }
}

/** Exact geometric 1-rail mirror and midpoint sight-line from cue to target off `rail`. */
export function oneRailMirrorKick(
  cue: Point,
  target: Point,
  rail: Rail,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
): OneRailMirrorGuide {
  const reflectedTarget = reflectAcrossRail(target, rail, m)
  const cushionPoint = intersectRailPlane(cue, reflectedTarget, rail, m)
  const mid = vec((cue.x + target.x) / 2, (cue.y + target.y) / 2)
  const midpointOnRail = projectToRail(mid, rail, m)
  return {
    rail,
    cue,
    target,
    reflectedTarget,
    cushionPoint,
    midpointOnRail,
    cushionDiamond: railDiamondCoord(cushionPoint, rail, m),
  }
}

/** Exact geometric 1-rail mirror-pocket bank sight-line for banking `target` off `rail` into `pocket`. */
export function oneRailBankMirror(
  target: Point,
  pocket: PocketId,
  rail: Rail,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
): OneRailBankGuide {
  const pocketPos = pocketCenter(pocket, m)
  const reflectedPocket = reflectAcrossRail(pocketPos, rail, m)
  const cushionPoint = intersectRailPlane(target, reflectedPocket, rail, m)
  const bankDir = unit(sub(cushionPoint, target))
  const ghost = add(target, bankDir, -2 * R)
  return {
    rail,
    target,
    pocketPos,
    reflectedPocket,
    cushionPoint,
    ghost,
    cushionDiamond: railDiamondCoord(cushionPoint, rail, m),
  }
}

/** Standard 4x8 rail diamond labels (or Corner-5 / Plus diamond system scales). */
export function diamondRailLabels(
  scale: DiamondScale,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
  mirrored = false,
): RailDiamondLabel[] {
  const labels: RailDiamondLabel[] = []
  const w = m.tableWidth
  const l = m.tableLength

  if (scale === 'standard') {
    for (let i = 1; i <= 7; i++) {
      const y = (i * l) / 8
      labels.push({ rail: 'left', p: vec(0, y), text: String(i) })
      labels.push({ rail: 'right', p: vec(w, y), text: String(i) })
    }
    for (let i = 1; i <= 3; i++) {
      const x = (i * w) / 4
      labels.push({ rail: 'near', p: vec(x, 0), text: String(i) })
      labels.push({ rail: 'far', p: vec(x, l), text: String(i) })
    }
    return labels
  }

  if (scale === 'corner5') {
    // Classic Corner-5 scale: 1st rail counts 10..70 away from the 2nd (far) rail;
    // 3rd/cue rail counts 10..50 from the side pocket toward the near corner (50).
    const firstRail: Rail = mirrored ? 'left' : 'right'
    const thirdRail: Rail = mirrored ? 'right' : 'left'
    const firstX = firstRail === 'right' ? w : 0
    const thirdX = thirdRail === 'right' ? w : 0

    for (let i = 1; i <= 7; i++) {
      const y = l - (i * l) / 8
      labels.push({
        rail: firstRail,
        p: vec(firstX, y),
        text: String(i * 10),
        accent: i <= 5,
      })
    }
    const thirdValues: [number, string][] = [
      [4, '10'],
      [3, '20'],
      [2, '30'],
      [1, '40'],
      [0, '50'],
    ]
    for (const [dFromNear, text] of thirdValues) {
      labels.push({
        rail: thirdRail,
        p: vec(thirdX, (dFromNear * l) / 8),
        text,
        accent: true,
      })
    }
    for (let i = 1; i <= 3; i++) {
      const x = mirrored ? w - (i * w) / 4 : (i * w) / 4
      labels.push({ rail: 'far', p: vec(x, l), text: String(i * 10) })
    }
    return labels
  }

  // Plus system 2-rail scale (0..4 along short rail, 1..6 along target long rail)
  const firstRail: Rail = mirrored ? 'right' : 'left'
  const firstX = firstRail === 'right' ? w : 0
  for (let i = 1; i <= 6; i++) {
    const y = l - (i * l) / 8
    labels.push({ rail: firstRail, p: vec(firstX, y), text: String(i), accent: i <= 4 })
  }
  for (let i = 1; i <= 3; i++) {
    const x = mirrored ? w - (i * w) / 4 : (i * w) / 4
    labels.push({ rail: 'far', p: vec(x, l), text: String(i), accent: true })
  }
  return labels
}

function firstRayRailHit(
  origin: Point,
  dir: Point,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
  ignoreRail?: Rail,
): { rail: Rail; t: number; point: Point } | undefined {
  const candidates: { rail: Rail; t: number }[] = []
  if (dir.x < -1e-7 && ignoreRail !== 'left') {
    candidates.push({ rail: 'left', t: (R - origin.x) / dir.x })
  }
  if (dir.x > 1e-7 && ignoreRail !== 'right') {
    candidates.push({ rail: 'right', t: (m.tableWidth - R - origin.x) / dir.x })
  }
  if (dir.y < -1e-7 && ignoreRail !== 'near') {
    candidates.push({ rail: 'near', t: (R - origin.y) / dir.y })
  }
  if (dir.y > 1e-7 && ignoreRail !== 'far') {
    candidates.push({ rail: 'far', t: (m.tableLength - R - origin.y) / dir.y })
  }
  let best: { rail: Rail; t: number } | undefined
  for (const c of candidates) {
    if (c.t > 1e-6 && (!best || c.t < best.t)) best = c
  }
  if (!best) return undefined
  return {
    rail: best.rail,
    t: best.t,
    point: add(origin, dir, best.t),
  }
}

function firstRayBallHit(
  origin: Point,
  dir: Point,
  balls: readonly { id: string; p: Point }[],
  maxT: number,
): { id: string; p: Point; t: number; ghost: Point } | undefined {
  let best: { id: string; p: Point; t: number; ghost: Point } | undefined
  const hitDist = 2 * R
  for (const b of balls) {
    const rel = sub(b.p, origin)
    const proj = dot(rel, dir)
    if (proj <= 0 || proj >= maxT) continue
    const perpDist = Math.abs(dot(rel, perp(dir)))
    if (perpDist >= hitDist - 1e-6) continue
    const back = Math.sqrt(Math.max(0, hitDist * hitDist - perpDist * perpDist))
    const t = proj - back
    if (t > 1e-6 && t < maxT && (!best || t < best.t)) {
      best = { id: b.id, p: b.p, t, ghost: add(origin, dir, t) }
    }
  }
  return best
}

function reflectDirection(dir: Point, rail: Rail): Point {
  return rail === 'left' || rail === 'right' ? vec(-dir.x, dir.y) : vec(dir.x, -dir.y)
}

function nearPocket(
  p: Point,
  m: Pick<Model, 'tableWidth' | 'tableLength' | 'cornerMouth' | 'sideMouth'>,
): boolean {
  const dx = Math.min(p.x, m.tableWidth - p.x)
  const dy = Math.min(p.y, m.tableLength - p.y)
  if (dx <= m.cornerMouth + 0.01 && dy <= m.cornerMouth + 0.01) return true
  if (dx <= m.sideMouth + 0.01 && Math.abs(p.y - m.tableLength / 2) <= m.sideMouth + 0.01)
    return true
  return false
}

/** Trace a live geometric 1-rail reflection for Practice Studio:
 * returns a kick reflection if the cue ray hits a cushion first, or a bank reflection
 * if the cue ray hits a target ball toward a cushion. */
export function liveStudioReflection(
  setup: TableSetup,
  shot: MultiShotInput,
  m: Model,
): StudioReflectionGuide | undefined {
  const cue = setup.balls.find((b) => b.role === 'cue')
  if (!cue) return undefined
  const dir = vec(Math.sin(shot.angle), Math.cos(shot.angle))
  if (norm(dir) < 1e-6) return undefined

  const railHit = firstRayRailHit(cue.p, dir, m)
  if (!railHit) return undefined

  const others = setup.balls.filter((b) => b.role !== 'cue')
  const ballHit = firstRayBallHit(cue.p, dir, others, railHit.t)

  if (!ballHit) {
    if (nearPocket(railHit.point, m)) return undefined
    const refl = reflectDirection(dir, railHit.rail)
    const nextRail = firstRayRailHit(railHit.point, refl, m, railHit.rail)
    if (!nextRail) return undefined
    const reflectedBall = firstRayBallHit(railHit.point, refl, others, nextRail.t)
    const bounceEnd = reflectedBall ? reflectedBall.ghost : nextRail.point
    return {
      kind: 'kick',
      rail: railHit.rail,
      cueStart: cue.p,
      cushionPoint: railHit.point,
      bounceEnd,
      cushionDiamond: railDiamondCoord(railHit.point, railHit.rail, m),
    }
  }

  // Cue ray strikes a ball first: trace geometric object-ball line to cushion for a 1-rail bank preview
  const objDir = unit(sub(ballHit.p, ballHit.ghost))
  const bankHit = firstRayRailHit(ballHit.p, objDir, m)
  if (!bankHit || nearPocket(bankHit.point, m)) return undefined
  const bankRefl = reflectDirection(objDir, bankHit.rail)
  const bankEnd = firstRayRailHit(bankHit.point, bankRefl, m, bankHit.rail)
  if (!bankEnd) return undefined

  return {
    kind: 'bank',
    rail: bankHit.rail,
    ghost: ballHit.ghost,
    objectStart: ballHit.p,
    cushionPoint: bankHit.point,
    bounceEnd: bankEnd.point,
    cushionDiamond: railDiamondCoord(bankHit.point, bankHit.rail, m),
  }
}

/** Build a geometric multi-rail reference polyline by bouncing from `start` along `angle` for `railCount` rails. */
export function geometricRailChain(
  start: Point,
  angle: number,
  railCount: number,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
): Point[] {
  const points: Point[] = [start]
  let cur = start
  let dir = vec(Math.sin(angle), Math.cos(angle))
  let lastRail: Rail | undefined
  for (let i = 0; i <= railCount; i++) {
    const hit = firstRayRailHit(cur, dir, m, lastRail)
    if (!hit) break
    points.push(hit.point)
    cur = hit.point
    dir = reflectDirection(dir, hit.rail)
    lastRail = hit.rail
  }
  return points
}
