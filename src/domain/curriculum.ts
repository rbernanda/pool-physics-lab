import { L, R, W, add, sub, unit, vec, type Point } from '@/physics/model'
import type { BallId } from '@/physics/multi-model'
import type { RailCount } from './scenarios'
import {
  pocketCenter,
  setupModel,
  type MultiShotInput,
  type PocketId,
  type TableSetup,
} from './multi-setup'
import type { MultiShotOutcome } from './multi-shot'
import {
  evaluateNextBallShape,
  evaluateZone,
  type NextBallShape,
  type ShapeCriteria,
  type ShapeSide,
  type ZoneEvaluation,
} from './shape'

export type TrackId = 'track-1' | 'track-2' | 'track-3'
export type DrillKind = 'prediction' | 'execute' | 'multi-shot'
export type AimMode = 'prealigned' | 'manual' | 'locked'
export type TipMode = 'vertical' | 'full' | 'locked'

export type MultiDrillId = 'stun-stop-intro' | 'shape-right-side' | 'two-ball-runout'
export type PredictionDrillId = 'sidespin-2rail' | 'sidespin-3rail'
export type DrillId = MultiDrillId | PredictionDrillId
export type ModuleId =
  | 'stun-tangent'
  | 'aiming-cuts'
  | 'follow-draw'
  | 'speed-control'
  | 'position-shape'
  | 'sidespin'
  | 'traffic-control'
  | 'throw-gearing'
  | 'mini-runouts'
  | 'one-rail-kicks'
  | 'multi-rail-kicks'
  | 'bank-shots'
export type DrillHintKey =
  | 'drills.stun-stop-intro.hint'
  | 'drills.shape-right-side.hint'
  | 'drills.two-ball-runout.hint1'
  | 'drills.two-ball-runout.hint2'

export type DrillStep = {
  targetBall: BallId
  targetPocket?: PocketId
  zone?: { center: Point; radius: number }
  nextShape?: {
    targetBall: BallId
    pocket: PocketId
    criteria: ShapeCriteria
  }
  forbidBlockerContact?: boolean
  aimMode: AimMode
  tipMode: TipMode
  defaultSpeed: number
  defaultTip: Point
  /** Optional explicit starting aim offset in radians from the ghost line (for aiming drills). */
  aimOffsetRad?: number
  hintKey: DrillHintKey
  showGuideInitially?: boolean
}

export type PredictionDrillDef = {
  id: PredictionDrillId
  track: 'track-2'
  moduleId: 'sidespin'
  kind: 'prediction'
  railCount: RailCount
}

export type MultiDrillDef = {
  id: MultiDrillId
  track: TrackId
  moduleId: ModuleId
  kind: 'execute' | 'multi-shot'
  setup: TableSetup
  steps: DrillStep[]
  mirrorable: boolean
  studioHandoff: boolean
}

export type DrillDefinition = PredictionDrillDef | MultiDrillDef

export type ModuleDefinition = {
  id: ModuleId
  track: TrackId
  status: 'active' | 'coming-soon'
  drillIds: readonly DrillId[]
}

export type StepFailureCode =
  | 'unfinished'
  | 'scratch'
  | 'missed-pot'
  | 'wrong-pocket'
  | 'hit-blocker'
  | 'outside-zone'
  | 'bad-shape'

export type StepEvaluation = {
  passed: boolean
  failureCode?: StepFailureCode
  zone?: ZoneEvaluation
  shape?: NextBallShape
}

export const trackIds: readonly TrackId[] = ['track-1', 'track-2', 'track-3']

export const modules: readonly ModuleDefinition[] = [
  // Track 1: Core Feel (Beginners)
  { id: 'stun-tangent', track: 'track-1', status: 'active', drillIds: ['stun-stop-intro'] },
  { id: 'aiming-cuts', track: 'track-1', status: 'coming-soon', drillIds: [] },
  { id: 'follow-draw', track: 'track-1', status: 'coming-soon', drillIds: [] },
  { id: 'speed-control', track: 'track-1', status: 'coming-soon', drillIds: [] },
  // Track 2: Cue-Ball Control & Shape (Intermediate -> League)
  { id: 'position-shape', track: 'track-2', status: 'active', drillIds: ['shape-right-side'] },
  {
    id: 'sidespin',
    track: 'track-2',
    status: 'active',
    drillIds: ['sidespin-2rail', 'sidespin-3rail'],
  },
  { id: 'traffic-control', track: 'track-2', status: 'coming-soon', drillIds: [] },
  { id: 'throw-gearing', track: 'track-2', status: 'coming-soon', drillIds: [] },
  // Track 3: Systems, Escapes & Runouts (League / Serious)
  { id: 'mini-runouts', track: 'track-3', status: 'active', drillIds: ['two-ball-runout'] },
  { id: 'one-rail-kicks', track: 'track-3', status: 'coming-soon', drillIds: [] },
  { id: 'multi-rail-kicks', track: 'track-3', status: 'coming-soon', drillIds: [] },
  { id: 'bank-shots', track: 'track-3', status: 'coming-soon', drillIds: [] },
]

const stopCue = vec(W - 0.85, L - 0.85)
const stopGap = 0.36
const stopObject = add(stopCue, vec(Math.SQRT1_2, Math.SQRT1_2), stopGap + 2 * R)
const stopZoneCenter = add(stopCue, vec(Math.SQRT1_2, Math.SQRT1_2), stopGap)

export const drills: readonly DrillDefinition[] = [
  {
    id: 'stun-stop-intro',
    track: 'track-1',
    moduleId: 'stun-tangent',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: stopCue },
        { id: '1', role: 'target', number: 1, p: stopObject },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        zone: { center: stopZoneCenter, radius: 0.12 },
        aimMode: 'prealigned',
        tipMode: 'vertical',
        defaultSpeed: 2.1,
        defaultTip: vec(0, 0.15),
        hintKey: 'drills.stun-stop-intro.hint',
        showGuideInitially: true,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'shape-right-side',
    track: 'track-2',
    moduleId: 'position-shape',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.76, 1.28) },
        { id: '1', role: 'target', number: 1, p: vec(0.92, 1.82) },
        { id: '2', role: 'target', number: 2, p: vec(0.38, 2.08) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        nextShape: {
          targetBall: '2',
          pocket: 'far-left',
          criteria: {
            allowedSides: ['right'],
            minCutDeg: 8,
            maxCutDeg: 45,
            maxCueToTarget: 1.15,
            minRailClearance: 0.03,
            requireClearPath: true,
          },
        },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.2,
        defaultTip: vec(0, 0.35),
        hintKey: 'drills.shape-right-side.hint',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: false,
  },
  {
    id: 'sidespin-2rail',
    track: 'track-2',
    moduleId: 'sidespin',
    kind: 'prediction',
    railCount: 2,
  },
  {
    id: 'sidespin-3rail',
    track: 'track-2',
    moduleId: 'sidespin',
    kind: 'prediction',
    railCount: 3,
  },
  {
    id: 'two-ball-runout',
    track: 'track-3',
    moduleId: 'mini-runouts',
    kind: 'multi-shot',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.74, 1.26) },
        { id: '1', role: 'target', number: 1, p: vec(0.92, 1.82) },
        { id: '2', role: 'target', number: 2, p: vec(0.36, 2.1) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        nextShape: {
          targetBall: '2',
          pocket: 'far-left',
          criteria: {
            maxCutDeg: 55,
            requireClearPath: true,
          },
        },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.2,
        defaultTip: vec(0, 0.35),
        hintKey: 'drills.two-ball-runout.hint1',
        showGuideInitially: false,
      },
      {
        targetBall: '2',
        targetPocket: 'far-left',
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.0,
        defaultTip: vec(0, 0),
        hintKey: 'drills.two-ball-runout.hint2',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: false,
  },
]

export const defaultDrillId: DrillId = 'stun-stop-intro'

export function drillById(id: string): DrillDefinition | undefined {
  return drills.find((d) => d.id === id)
}

export function isMultiDrill(drill: DrillDefinition): drill is MultiDrillDef {
  return drill.kind !== 'prediction'
}

export function mirrorPocket(pocket: PocketId): PocketId {
  switch (pocket) {
    case 'near-left':
      return 'near-right'
    case 'near-right':
      return 'near-left'
    case 'side-left':
      return 'side-right'
    case 'side-right':
      return 'side-left'
    case 'far-left':
      return 'far-right'
    case 'far-right':
      return 'far-left'
  }
}

function mirrorSide(side: ShapeSide): ShapeSide {
  return side === 'left' ? 'right' : side === 'right' ? 'left' : 'straight'
}

/** Mirror a multi-ball drill horizontally across x = tableWidth / 2. */
export function mirrorDrill(drill: MultiDrillDef): MultiDrillDef {
  const m = setupModel(drill.setup)
  const mirrorPoint = (p: Point) => vec(m.tableWidth - p.x, p.y)
  return {
    ...drill,
    setup: {
      ...drill.setup,
      balls: drill.setup.balls.map((b) => ({ ...b, p: mirrorPoint(b.p) })),
    },
    steps: drill.steps.map((step) => ({
      ...step,
      targetPocket: step.targetPocket ? mirrorPocket(step.targetPocket) : undefined,
      zone: step.zone
        ? { center: mirrorPoint(step.zone.center), radius: step.zone.radius }
        : undefined,
      nextShape: step.nextShape
        ? {
            ...step.nextShape,
            pocket: mirrorPocket(step.nextShape.pocket),
            criteria: {
              ...step.nextShape.criteria,
              allowedSides: step.nextShape.criteria.allowedSides?.map(mirrorSide),
            },
          }
        : undefined,
      defaultTip: vec(-step.defaultTip.x, step.defaultTip.y),
      aimOffsetRad: step.aimOffsetRad ? -step.aimOffsetRad : undefined,
    })),
  }
}

/** Compute the ghost-aligned or target-directed starting shot input for a step from the live setup. */
export function initialShotForStep(step: DrillStep, setup: TableSetup): MultiShotInput {
  const m = setupModel(setup)
  const cue = setup.balls.find((b) => b.role === 'cue')
  const target = setup.balls.find((b) => b.id === step.targetBall)
  let angle = 0
  if (cue && target) {
    let aimPoint = target.p
    if (step.targetPocket && step.aimMode !== 'manual') {
      const pocketPos = pocketCenter(step.targetPocket, m)
      const dir = unit(sub(pocketPos, target.p))
      aimPoint = add(target.p, dir, -2 * R)
    }
    const d = sub(aimPoint, cue.p)
    angle = Math.atan2(d.x, d.y) + (step.aimOffsetRad ?? 0)
  }
  return {
    angle,
    speed: step.defaultSpeed,
    tip: { ...step.defaultTip },
  }
}

export function evaluateDrillStep(
  step: DrillStep,
  setup: TableSetup,
  outcome: MultiShotOutcome,
): StepEvaluation {
  const m = setupModel(setup)
  if (outcome.status !== 'rest') return { passed: false, failureCode: 'unfinished' }
  if (outcome.scratched) return { passed: false, failureCode: 'scratch' }
  if (step.forbidBlockerContact && outcome.blockerContacts.length > 0) {
    return { passed: false, failureCode: 'hit-blocker' }
  }

  const pottedTarget = outcome.potted.find((p) => p.id === step.targetBall)
  if (!pottedTarget) return { passed: false, failureCode: 'missed-pot' }
  if (step.targetPocket && pottedTarget.pocket !== step.targetPocket) {
    return { passed: false, failureCode: 'wrong-pocket' }
  }

  const cueEnd = outcome.nextSetup.balls.find((b) => b.role === 'cue')
  if (!cueEnd) return { passed: false, failureCode: 'scratch' }

  let zone: ZoneEvaluation | undefined
  if (step.zone) {
    zone = evaluateZone(cueEnd.p, step.zone.center, step.zone.radius, m)
    if (!zone.inside) return { passed: false, failureCode: 'outside-zone', zone }
  }

  let shape: NextBallShape | undefined
  if (step.nextShape) {
    const nextTarget = outcome.nextSetup.balls.find((b) => b.id === step.nextShape!.targetBall)
    if (!nextTarget) return { passed: false, failureCode: 'bad-shape', zone }
    const others = outcome.nextSetup.balls
      .filter((b) => b.id !== 'cue' && b.id !== nextTarget.id)
      .map((b) => b.p)
    shape = evaluateNextBallShape(
      cueEnd.p,
      nextTarget.p,
      step.nextShape.pocket,
      others,
      m,
      step.nextShape.criteria,
    )
    if (!shape.passed) return { passed: false, failureCode: 'bad-shape', zone, shape }
  }

  return { passed: true, zone, shape }
}
