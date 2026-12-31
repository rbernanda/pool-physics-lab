import { R, defaults, norm, sub, vec, type Model, type Point } from '@/physics/model'
import { defaultTablePreset, modelForPreset, type TablePresetId } from '@/physics/presets'
import type { BallId } from '@/physics/multi-model'
import type { Setup } from './practice'
import type { Zone } from './zone'
import {
  fromDiamonds,
  legalMultiSetup,
  playableOn,
  setupModel,
  toDiamonds,
  type BallSpec,
  type MultiShotInput,
  type PocketId,
  type TableSetup,
} from './multi-setup'
import type { MultiShotOutcome } from './multi-shot'
import { evaluateNextBallShape, evaluateZone } from './shape'

export type StudioMode = 'aim' | 'move' | 'target'

export const MAX_STUDIO_BALLS = 8

const allPockets: readonly PocketId[] = [
  'far-left',
  'far-right',
  'side-left',
  'side-right',
  'near-left',
  'near-right',
]

export type StudioComparison = {
  pottedA: BallId[]
  pottedB: BallId[]
  scratchedA: boolean
  scratchedB: boolean
  cueRailsA: number
  cueRailsB: number
  cueGapMeters?: number
  cueGapDiamonds?: number
  zoneDistA?: number
  zoneDistB?: number
  nextBallId?: BallId
  nextCutA?: number
  nextCutB?: number
}

/** Convert a classic 2-ball planar-1 Setup into a planar-2 TableSetup + MultiShotInput. */
export function tableSetupFromPractice(setup: Setup): {
  tableSetup: TableSetup
  shotInput: MultiShotInput
} {
  const overrides =
    Math.abs(setup.slide - defaults.slide) > 1e-6 ? { slide: setup.slide } : undefined
  return {
    tableSetup: {
      preset: defaultTablePreset,
      balls: [
        { id: 'cue', role: 'cue', p: { ...setup.cue } },
        { id: '1', role: 'target', number: 1, p: { ...setup.object } },
      ],
      overrides,
    },
    shotInput: {
      angle: setup.angle,
      speed: setup.speed,
      tip: { ...setup.tip },
    },
  }
}

/** Return a planar-1 Setup iff the multi-ball layout is an exact 2-ball 9ft-club setup (cue + target 1). */
export function practiceFromTableSetup(setup: TableSetup, shot: MultiShotInput): Setup | undefined {
  if (setup.preset !== defaultTablePreset) return undefined
  if (setup.balls.length !== 2) return undefined
  const cue = setup.balls.find((b) => b.role === 'cue')
  const target = setup.balls.find((b) => b.role === 'target')
  if (!cue || !target || target.id !== '1') return undefined
  const m = setupModel(setup)
  return {
    cue: { ...cue.p },
    object: { ...target.p },
    angle: shot.angle,
    speed: shot.speed,
    tip: { ...shot.tip },
    slide: m.slide,
  }
}

function clampToPlayable(p: Point, m: Model): Point {
  const margin = R + 0.015
  const x = Math.max(margin, Math.min(m.tableWidth - margin, p.x))
  const y = Math.max(margin, Math.min(m.tableLength - margin, p.y))
  if (playableOn(vec(x, y), m)) return vec(x, y)
  // Step inward from pocket jaws toward table center
  const cx = m.tableWidth / 2
  const cy = m.tableLength / 2
  for (let i = 1; i <= 12; i++) {
    const t = i / 12
    const cand = vec(x + (cx - x) * t, y + (cy - y) * t)
    if (playableOn(cand, m)) return cand
  }
  return vec(cx, cy)
}

function resolveSpot(preferred: Point, existing: readonly BallSpec[], m: Model): Point | undefined {
  const fits = (cand: Point) =>
    playableOn(cand, m) && existing.every((b) => norm(sub(cand, b.p)) >= 2 * R + 0.008)

  const base = clampToPlayable(preferred, m)
  if (fits(base)) return base

  for (let ring = 1; ring <= 14; ring++) {
    const dist = ring * (2 * R + 0.015)
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8
      const cand = vec(base.x + Math.cos(a) * dist, base.y + Math.sin(a) * dist)
      if (fits(cand)) return cand
    }
  }
  return undefined
}

/** Rescale ball positions proportionally by 4x8 diamond coordinates when switching table presets. */
export function rescaleSetupForPreset(setup: TableSetup, nextPreset: TablePresetId): TableSetup {
  if (setup.preset === nextPreset) return setup
  const prevModel = setupModel(setup)
  const nextModel = modelForPreset(nextPreset, setup.overrides)
  const placed: BallSpec[] = []
  for (const ball of setup.balls) {
    const d = toDiamonds(ball.p, prevModel)
    const raw = fromDiamonds(d.x, d.y, nextModel)
    const p = resolveSpot(raw, placed, nextModel) ?? clampToPlayable(raw, nextModel)
    placed.push({ ...ball, p })
  }
  return {
    preset: nextPreset,
    balls: placed,
    overrides: setup.overrides,
  }
}

/** Add a numbered target ball or charcoal blocker at an open spot on the table (up to MAX_STUDIO_BALLS). */
export function addStudioBall(
  setup: TableSetup,
  role: 'target' | 'blocker',
): { setup: TableSetup; addedId: BallId } | undefined {
  if (setup.balls.length >= MAX_STUDIO_BALLS) return undefined
  const m = setupModel(setup)
  const existingIds = new Set(setup.balls.map((b) => b.id))

  let id: BallId
  let number: number | undefined
  if (role === 'target') {
    const usedNums = new Set(
      setup.balls.filter((b) => b.role === 'target' && b.number).map((b) => b.number!),
    )
    let n = 1
    while (usedNums.has(n) || existingIds.has(String(n))) n++
    number = n
    id = String(n)
  } else {
    let n = 1
    while (existingIds.has(`b${n}`)) n++
    id = `b${n}`
  }

  const preferred =
    role === 'target'
      ? fromDiamonds(1.5 + ((number ?? 1) % 3) * 0.5, 5.8 - ((number ?? 1) % 2) * 0.8, m)
      : fromDiamonds(2.0, 4.6, m)
  const spot = resolveSpot(preferred, setup.balls, m)
  if (!spot) return undefined

  const next: TableSetup = {
    ...setup,
    balls: [...setup.balls, { id, role, number, p: spot }],
  }
  return legalMultiSetup(next) ? { setup: next, addedId: id } : undefined
}

/** Remove any non-cue ball from the studio table. */
export function removeStudioBall(setup: TableSetup, id: BallId): TableSetup | undefined {
  if (id === 'cue') return undefined
  const remaining = setup.balls.filter((b) => b.id !== id)
  if (remaining.length === setup.balls.length) return undefined
  const next: TableSetup = { ...setup, balls: remaining }
  return legalMultiSetup(next) ? next : undefined
}

/** Move a single ball to `p` if the resulting table stays legal and non-overlapping. */
export function moveStudioBall(setup: TableSetup, id: BallId, p: Point): TableSetup | undefined {
  const m = setupModel(setup)
  const clamped = clampToPlayable(p, m)
  const next: TableSetup = {
    ...setup,
    balls: setup.balls.map((b) => (b.id === id ? { ...b, p: clamped } : b)),
  }
  return legalMultiSetup(next) ? next : undefined
}

/** Pick the lowest-cut clear pocket for contextual next-ball shape guidance in Studio. */
export function bestPocketForNextBall(
  cuePos: Point,
  targetPos: Point,
  others: readonly Point[],
  m: Model,
): { pocket: PocketId; cutDeg: number; clear: boolean } | undefined {
  let best: { pocket: PocketId; cutDeg: number; clear: boolean } | undefined
  for (const pocket of allPockets) {
    const ev = evaluateNextBallShape(cuePos, targetPos, pocket, others, m, {
      maxCutDeg: 85,
      requireClearPath: true,
    })
    if (ev.reasons.includes('impossible-cut') || ev.reasons.includes('ghost-off-table')) continue
    const clear = !ev.reasons.includes('blocked-cue') && !ev.reasons.includes('blocked-object')
    if (!best || (clear && !best.clear) || (clear === best.clear && ev.cutDeg < best.cutDeg)) {
      best = { pocket, cutDeg: ev.cutDeg, clear }
    }
  }
  return best
}

/** Compare two simulated outcomes (Route A vs Route B) on the same table setup. */
export function compareStudioRoutes(
  setup: TableSetup,
  routeA: MultiShotOutcome,
  routeB: MultiShotOutcome,
  zone?: Zone,
): StudioComparison {
  const m = setupModel(setup)
  const cueA = routeA.nextSetup.balls.find((b) => b.role === 'cue')?.p
  const cueB = routeB.nextSetup.balls.find((b) => b.role === 'cue')?.p
  const cueGapMeters = cueA && cueB ? norm(sub(cueA, cueB)) : undefined
  const cueGapDiamonds = cueGapMeters !== undefined ? (cueGapMeters * 4) / m.tableWidth : undefined

  const zoneDistA =
    zone && cueA ? evaluateZone(cueA, zone.center, zone.radius, m).distanceMeters : undefined
  const zoneDistB =
    zone && cueB ? evaluateZone(cueB, zone.center, zone.radius, m).distanceMeters : undefined

  // Find lowest-numbered target ball still remaining on BOTH outcomes for next-ball cut comparison
  const targetsA = new Set(
    routeA.nextSetup.balls.filter((b) => b.role === 'target').map((b) => b.id),
  )
  const sharedNext = routeB.nextSetup.balls
    .filter((b) => b.role === 'target' && targetsA.has(b.id))
    .sort((a, b) => (a.number ?? 99) - (b.number ?? 99))[0]

  let nextCutA: number | undefined
  let nextCutB: number | undefined
  if (sharedNext && cueA && cueB) {
    const posA = routeA.nextSetup.balls.find((b) => b.id === sharedNext.id)?.p
    const posB = sharedNext.p
    if (posA) {
      const othersA = routeA.nextSetup.balls
        .filter((b) => b.id !== 'cue' && b.id !== sharedNext.id)
        .map((b) => b.p)
      nextCutA = bestPocketForNextBall(cueA, posA, othersA, m)?.cutDeg
    }
    const othersB = routeB.nextSetup.balls
      .filter((b) => b.id !== 'cue' && b.id !== sharedNext.id)
      .map((b) => b.p)
    nextCutB = bestPocketForNextBall(cueB, posB, othersB, m)?.cutDeg
  }

  return {
    pottedA: routeA.potted.map((p) => p.id),
    pottedB: routeB.potted.map((p) => p.id),
    scratchedA: routeA.scratched,
    scratchedB: routeB.scratched,
    cueRailsA: routeA.cueRailsBeforeHit.length + routeA.cueRailsAfterHit.length,
    cueRailsB: routeB.cueRailsBeforeHit.length + routeB.cueRailsAfterHit.length,
    cueGapMeters,
    cueGapDiamonds,
    zoneDistA,
    zoneDistB,
    nextBallId: sharedNext?.id,
    nextCutA,
    nextCutB,
  }
}
