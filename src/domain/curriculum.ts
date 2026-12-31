import { L, R, W, add, sub, unit, vec, type Point, type Rail } from '@/physics/model'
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
export type DrillKind = 'prediction' | 'execute' | 'multi-shot' | 'predict-cloth'
export type AimMode = 'prealigned' | 'manual' | 'locked'
export type TipMode = 'vertical' | 'full' | 'locked'
export type GuideOverlayMode =
  | 'ghost-tangent'
  | 'tangent-only'
  | 'follow-30'
  | 'throw'
  | 'kick-mirror'
  | 'kick-corner5'
  | 'kick-plus'
  | 'bank-mirror'

export type MultiDrillId =
  | 'aim-half-ball-intro'
  | 'aim-quarter-cut'
  | 'aim-long-cut'
  | 'stun-stop-intro'
  | 'tangent-cut-predict'
  | 'follow-30-predict'
  | 'draw-pullback-zone'
  | 'follow-or-draw-scratch'
  | 'lag-far-rail'
  | 'cut-speed-control'
  | 'shape-right-side'
  | 'shape-angle-out'
  | 'shape-hold-cut'
  | 'traffic-draw-around'
  | 'traffic-rail-escape'
  | 'cit-overcut-compensation'
  | 'gearing-outside-english'
  | 'sit-throw-pocket'
  | 'sidespin-running-vs-check'
  | 'kick-1rail-midpoint'
  | 'kick-1rail-mirror'
  | 'kick-1rail-spin-adjust'
  | 'kick-2rail-corner'
  | 'kick-3rail-corner5'
  | 'kick-2rail-plus'
  | 'bank-cross-side'
  | 'bank-cross-corner-transfer'
  | 'bank-bar-cushion'
  | 'two-ball-runout'
  | 'runout-bih-two-ball'
  | 'runout-three-ball-bar'
  | 'runout-bih-tournament'

export type PredictionDrillId = 'sidespin-2rail' | 'sidespin-3rail'
export type DrillId = MultiDrillId | PredictionDrillId

export type ModuleId =
  | 'aiming-cuts'
  | 'stun-tangent'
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
  | 'drills.aim-half-ball-intro.hint'
  | 'drills.aim-quarter-cut.hint'
  | 'drills.aim-long-cut.hint'
  | 'drills.stun-stop-intro.hint'
  | 'drills.tangent-cut-predict.hint'
  | 'drills.follow-30-predict.hint'
  | 'drills.draw-pullback-zone.hint'
  | 'drills.follow-or-draw-scratch.hint'
  | 'drills.lag-far-rail.hint'
  | 'drills.cut-speed-control.hint'
  | 'drills.shape-right-side.hint'
  | 'drills.shape-angle-out.hint'
  | 'drills.shape-hold-cut.hint'
  | 'drills.traffic-draw-around.hint'
  | 'drills.traffic-rail-escape.hint'
  | 'drills.cit-overcut-compensation.hint'
  | 'drills.gearing-outside-english.hint'
  | 'drills.sit-throw-pocket.hint'
  | 'drills.sidespin-running-vs-check.hint'
  | 'drills.kick-1rail-midpoint.hint'
  | 'drills.kick-1rail-mirror.hint'
  | 'drills.kick-1rail-spin-adjust.hint'
  | 'drills.kick-2rail-corner.hint'
  | 'drills.kick-3rail-corner5.hint'
  | 'drills.kick-2rail-plus.hint'
  | 'drills.bank-cross-side.hint'
  | 'drills.bank-cross-corner-transfer.hint'
  | 'drills.bank-bar-cushion.hint'
  | 'drills.two-ball-runout.hint1'
  | 'drills.two-ball-runout.hint2'
  | 'drills.runout-bih-two-ball.hint1'
  | 'drills.runout-bih-two-ball.hint2'
  | 'drills.runout-three-ball-bar.hint1'
  | 'drills.runout-three-ball-bar.hint2'
  | 'drills.runout-three-ball-bar.hint3'
  | 'drills.runout-bih-tournament.hint1'
  | 'drills.runout-bih-tournament.hint2'
  | 'drills.runout-bih-tournament.hint3'

export type DrillStep = {
  targetBall?: BallId
  targetPocket?: PocketId
  zone?: { center: Point; radius: number }
  /** Required cue rail sequence across the shot (for lag or post-hit rail route drills). */
  requiredCueRails?: Rail[]
  /** Required cue rail sequence strictly BEFORE first ball contact (for kick drills). */
  requiredCueRailsBeforeHit?: Rail[]
  /** Require legal first contact with targetBall without requiring a pot (kick escapes). */
  requireContactOnly?: boolean
  /** Required object-ball rail sequence strictly before pocketing (for bank drills). */
  requiredObjectRails?: Rail[]
  /** Cushion used for 1-rail mirror kick or bank sight-line overlays. */
  kickRail?: Rail
  /** Optional reference launch angle (radians) drawn for multi-rail diamond system guides. */
  guideAngleRad?: number
  /** Allow free cue-ball placement on the felt before shooting this step. */
  ballInHand?: boolean
  /** Tolerance radius in meters for predict-cloth drills. */
  predictRadius?: number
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
  /** Optional starting aim offset in radians from the ghost/target line. */
  aimOffsetRad?: number
  /** Optional explicit heading in radians when there is no targetBall (e.g. straight lag = 0). */
  fixedAngleRad?: number
  hintKey: DrillHintKey
  showGuideInitially?: boolean
  guideOverlay?: GuideOverlayMode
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
  kind: 'execute' | 'multi-shot' | 'predict-cloth'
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
  | 'missed-contact'
  | 'wrong-pocket'
  | 'wrong-bank-rail'
  | 'hit-blocker'
  | 'wrong-rails'
  | 'outside-zone'
  | 'prediction-far'
  | 'bad-shape'

export type StepEvaluation = {
  passed: boolean
  failureCode?: StepFailureCode
  zone?: ZoneEvaluation
  prediction?: ZoneEvaluation
  shape?: NextBallShape
}

export const trackIds: readonly TrackId[] = ['track-1', 'track-2', 'track-3']

export const modules: readonly ModuleDefinition[] = [
  // Track 1: Core Feel (Beginners) - all 4 modules active in Phase 3
  {
    id: 'aiming-cuts',
    track: 'track-1',
    status: 'active',
    drillIds: ['aim-half-ball-intro', 'aim-quarter-cut', 'aim-long-cut'],
  },
  {
    id: 'stun-tangent',
    track: 'track-1',
    status: 'active',
    drillIds: ['stun-stop-intro', 'tangent-cut-predict'],
  },
  {
    id: 'follow-draw',
    track: 'track-1',
    status: 'active',
    drillIds: ['follow-30-predict', 'draw-pullback-zone', 'follow-or-draw-scratch'],
  },
  {
    id: 'speed-control',
    track: 'track-1',
    status: 'active',
    drillIds: ['lag-far-rail', 'cut-speed-control'],
  },
  // Track 2: Cue-Ball Control & Shape (Intermediate -> League) - all 4 modules active in Phase 4
  {
    id: 'position-shape',
    track: 'track-2',
    status: 'active',
    drillIds: ['shape-right-side', 'shape-angle-out', 'shape-hold-cut'],
  },
  {
    id: 'traffic-control',
    track: 'track-2',
    status: 'active',
    drillIds: ['traffic-draw-around', 'traffic-rail-escape'],
  },
  {
    id: 'throw-gearing',
    track: 'track-2',
    status: 'active',
    drillIds: ['cit-overcut-compensation', 'gearing-outside-english', 'sit-throw-pocket'],
  },
  {
    id: 'sidespin',
    track: 'track-2',
    status: 'active',
    drillIds: ['sidespin-2rail', 'sidespin-3rail', 'sidespin-running-vs-check'],
  },
  // Track 3: Systems, Escapes & Runouts (League / Serious) - all 4 modules active in Phase 5
  {
    id: 'one-rail-kicks',
    track: 'track-3',
    status: 'active',
    drillIds: ['kick-1rail-midpoint', 'kick-1rail-mirror', 'kick-1rail-spin-adjust'],
  },
  {
    id: 'multi-rail-kicks',
    track: 'track-3',
    status: 'active',
    drillIds: ['kick-2rail-corner', 'kick-3rail-corner5', 'kick-2rail-plus'],
  },
  {
    id: 'bank-shots',
    track: 'track-3',
    status: 'active',
    drillIds: ['bank-cross-side', 'bank-cross-corner-transfer', 'bank-bar-cushion'],
  },
  {
    id: 'mini-runouts',
    track: 'track-3',
    status: 'active',
    drillIds: [
      'two-ball-runout',
      'runout-bih-two-ball',
      'runout-three-ball-bar',
      'runout-bih-tournament',
    ],
  },
]

/** Build an exact cut-angle setup: cue sits `distance` behind the ghost ball at `cutDeg` from shot line. */
function cutLayout(
  object: Point,
  pocket: PocketId,
  cutDeg: number,
  distance: number,
  side: 'left' | 'right',
) {
  const pocketPos = pocketCenter(pocket, { tableWidth: W, tableLength: L })
  const shotDir = unit(sub(pocketPos, object))
  const ghost = add(object, shotDir, -2 * R)
  const rad = (cutDeg * Math.PI) / 180
  const leftAxis = vec(-shotDir.y, shotDir.x)
  const sign = side === 'left' ? 1 : -1
  // Approach vector pointing from cue toward ghost
  const approach = add(add(vec(), shotDir, Math.cos(rad)), leftAxis, -sign * Math.sin(rad))
  const cue = add(ghost, approach, -distance)
  return { cue, object, ghost }
}

// Track 1 Module 1: Aiming & Cut Thickness
const halfBallCut = cutLayout(vec(0.92, 2.02), 'far-right', 30, 0.56, 'right')
const quarterBallCut = cutLayout(vec(0.95, 2.08), 'far-right', 48, 0.52, 'right')
const longCut = cutLayout(vec(0.96, 2.06), 'far-right', 20, 1.32, 'right')

// Track 1 Module 2: 90-degree Tangent & Stun
const stopCue = vec(W - 0.85, L - 0.85)
const stopGap = 0.36
const stopObject = add(stopCue, vec(Math.SQRT1_2, Math.SQRT1_2), stopGap + 2 * R)
const stopZoneCenter = add(stopCue, vec(Math.SQRT1_2, Math.SQRT1_2), stopGap)
const tangentCut = cutLayout(vec(0.84, 1.84), 'far-right', 30, 0.42, 'right')

// Track 1 Module 3: 30-degree Follow & Draw
const followCut = cutLayout(vec(0.84, 1.84), 'far-right', 30, 0.42, 'right')
const drawCue = vec(0.52, 1.79)
const drawGap = 0.32
const drawObject = add(drawCue, vec(Math.SQRT1_2, Math.SQRT1_2), drawGap + 2 * R)
const drawZoneCenter = add(drawCue, vec(Math.SQRT1_2, Math.SQRT1_2), -0.02)
// Corner-cut scratch trap: stun runs along tangent directly toward left side pocket (0, 1.27)
const scratchTrapObject = vec(0.85, 2.02)
const scratchTrapCue = vec(0.76, 1.48)

// Track 1 Module 4: Speed Control & Natural Roll
const cutSpeed = cutLayout(vec(0.93, 2.02), 'far-right', 24, 0.58, 'right')

// Track 2 Module 1: Next-Ball Shape
const angleOut = cutLayout(vec(0.95, 2.05), 'far-right', 25, 0.45, 'right')
const holdCut = cutLayout(vec(0.92, 1.85), 'far-right', 24, 0.45, 'right')

// Track 2 Module 2: Traffic & Obstacle Avoidance
const trafficDrawCue = vec(0.55, 1.78)
const trafficDrawObj = add(trafficDrawCue, vec(Math.SQRT1_2, Math.SQRT1_2), 0.34 + 2 * R)
const trafficRail = cutLayout(vec(0.95, 2.02), 'far-right', 28, 0.45, 'right')

// Track 2 Module 3: Cut-Induced & Spin-Induced Throw
const citCut = cutLayout(vec(0.45, 1.15), 'far-right', 36, 0.45, 'right')
const sitObject = vec(0.48, 1.18)
const sitToPocket = unit(
  sub(pocketCenter('far-right', { tableWidth: W, tableLength: L }), sitObject),
)
const sitMisRad = (3.0 * Math.PI) / 180
const sitDir = vec(
  sitToPocket.x * Math.cos(sitMisRad) - sitToPocket.y * Math.sin(sitMisRad),
  sitToPocket.x * Math.sin(sitMisRad) + sitToPocket.y * Math.cos(sitMisRad),
)
const sitCue = add(sitObject, sitDir, -(0.45 + 2 * R))
const sitFixedAngle = Math.atan2(sitDir.x, sitDir.y)

// Track 2 Module 4: Rail Sidespin Execution
const sidespinCut = cutLayout(vec(0.95, 2.05), 'far-right', 25, 0.45, 'right')

export const drills: readonly DrillDefinition[] = [
  // Track 1 · Module 1: Aiming & Cut Thickness
  {
    id: 'aim-half-ball-intro',
    track: 'track-1',
    moduleId: 'aiming-cuts',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: halfBallCut.cue },
        { id: '1', role: 'target', number: 1, p: halfBallCut.object },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        aimMode: 'manual',
        tipMode: 'locked',
        defaultSpeed: 2.0,
        defaultTip: vec(0, 0),
        aimOffsetRad: 0.075,
        hintKey: 'drills.aim-half-ball-intro.hint',
        showGuideInitially: true,
        guideOverlay: 'ghost-tangent',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'aim-quarter-cut',
    track: 'track-1',
    moduleId: 'aiming-cuts',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: quarterBallCut.cue },
        { id: '1', role: 'target', number: 1, p: quarterBallCut.object },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        aimMode: 'manual',
        tipMode: 'locked',
        defaultSpeed: 2.0,
        defaultTip: vec(0, 0),
        aimOffsetRad: -0.04,
        hintKey: 'drills.aim-quarter-cut.hint',
        showGuideInitially: false,
        guideOverlay: 'ghost-tangent',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'aim-long-cut',
    track: 'track-1',
    moduleId: 'aiming-cuts',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: longCut.cue },
        { id: '1', role: 'target', number: 1, p: longCut.object },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        aimMode: 'manual',
        tipMode: 'locked',
        defaultSpeed: 2.4,
        defaultTip: vec(0, 0),
        aimOffsetRad: -0.025,
        hintKey: 'drills.aim-long-cut.hint',
        showGuideInitially: false,
        guideOverlay: 'ghost-tangent',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 1 · Module 2: 90-degree Tangent & Stun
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
        guideOverlay: 'ghost-tangent',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'tangent-cut-predict',
    track: 'track-1',
    moduleId: 'stun-tangent',
    kind: 'predict-cloth',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: tangentCut.cue },
        { id: '1', role: 'target', number: 1, p: tangentCut.object },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        predictRadius: 0.16,
        aimMode: 'locked',
        tipMode: 'locked',
        defaultSpeed: 1.8,
        defaultTip: vec(0, -0.32),
        hintKey: 'drills.tangent-cut-predict.hint',
        showGuideInitially: false,
        guideOverlay: 'tangent-only',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 1 · Module 3: 30-degree Follow & Draw
  {
    id: 'follow-30-predict',
    track: 'track-1',
    moduleId: 'follow-draw',
    kind: 'predict-cloth',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: followCut.cue },
        { id: '1', role: 'target', number: 1, p: followCut.object },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        predictRadius: 0.16,
        aimMode: 'locked',
        tipMode: 'locked',
        defaultSpeed: 1.5,
        defaultTip: vec(0, 0.25),
        hintKey: 'drills.follow-30-predict.hint',
        showGuideInitially: false,
        guideOverlay: 'follow-30',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'draw-pullback-zone',
    track: 'track-1',
    moduleId: 'follow-draw',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: drawCue },
        { id: '1', role: 'target', number: 1, p: drawObject },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        zone: { center: drawZoneCenter, radius: 0.16 },
        aimMode: 'prealigned',
        tipMode: 'vertical',
        defaultSpeed: 2.3,
        defaultTip: vec(0, 0.05),
        hintKey: 'drills.draw-pullback-zone.hint',
        showGuideInitially: false,
        guideOverlay: 'ghost-tangent',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'follow-or-draw-scratch',
    track: 'track-1',
    moduleId: 'follow-draw',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: scratchTrapCue },
        { id: '1', role: 'target', number: 1, p: scratchTrapObject },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        zone: { center: vec(0.11, 1.9), radius: 0.22 },
        aimMode: 'prealigned',
        tipMode: 'vertical',
        defaultSpeed: 2.2,
        defaultTip: vec(0, -0.25),
        hintKey: 'drills.follow-or-draw-scratch.hint',
        showGuideInitially: false,
        guideOverlay: 'follow-30',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 1 · Module 4: Speed Control & Natural Roll
  {
    id: 'lag-far-rail',
    track: 'track-1',
    moduleId: 'speed-control',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [{ id: 'cue', role: 'cue', p: vec(0.45, 0.55) }],
    },
    steps: [
      {
        requiredCueRails: ['far'],
        zone: { center: vec(0.45, 0.65), radius: 0.2 },
        aimMode: 'locked',
        tipMode: 'locked',
        fixedAngleRad: 0,
        defaultSpeed: 1.2,
        defaultTip: vec(0, 0),
        hintKey: 'drills.lag-far-rail.hint',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'cut-speed-control',
    track: 'track-1',
    moduleId: 'speed-control',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: cutSpeed.cue },
        { id: '1', role: 'target', number: 1, p: cutSpeed.object },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        zone: { center: vec(0.52, 2.15), radius: 0.18 },
        aimMode: 'prealigned',
        tipMode: 'locked',
        defaultSpeed: 3.4,
        defaultTip: vec(0, 0.2),
        hintKey: 'drills.cut-speed-control.hint',
        showGuideInitially: false,
        guideOverlay: 'follow-30',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 2 · Module 1: Next-ball Shape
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
    studioHandoff: true,
  },
  {
    id: 'shape-angle-out',
    track: 'track-2',
    moduleId: 'position-shape',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: angleOut.cue },
        { id: '1', role: 'target', number: 1, p: angleOut.object },
        { id: '2', role: 'target', number: 2, p: vec(0.3, 1.95) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        requiredCueRails: ['far', 'left'],
        nextShape: {
          targetBall: '2',
          pocket: 'far-left',
          criteria: {
            allowedSides: ['left'],
            minCutDeg: 5,
            maxCutDeg: 45,
            maxCueToTarget: 1.15,
            minRailClearance: 0.03,
            requireClearPath: true,
          },
        },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.4,
        defaultTip: vec(0, 0.25),
        hintKey: 'drills.shape-angle-out.hint',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'shape-hold-cut',
    track: 'track-2',
    moduleId: 'position-shape',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: holdCut.cue },
        { id: '1', role: 'target', number: 1, p: holdCut.object },
        { id: '2', role: 'target', number: 2, p: vec(0.32, 2.25) },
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
            allowedSides: ['left'],
            minCutDeg: 8,
            maxCutDeg: 45,
            maxCueToTarget: 1.05,
            minRailClearance: 0.03,
            requireClearPath: true,
          },
        },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.6,
        defaultTip: vec(0, 0.3),
        hintKey: 'drills.shape-hold-cut.hint',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 2 · Module 2: Traffic & Obstacle Avoidance
  {
    id: 'traffic-draw-around',
    track: 'track-2',
    moduleId: 'traffic-control',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: trafficDrawCue },
        { id: '1', role: 'target', number: 1, p: trafficDrawObj },
        { id: '2', role: 'target', number: 2, p: vec(0.28, 1.98) },
        { id: 'b1', role: 'blocker', p: vec(0.66, 1.98) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        forbidBlockerContact: true,
        nextShape: {
          targetBall: '2',
          pocket: 'far-left',
          criteria: {
            maxCutDeg: 45,
            maxCueToTarget: 1.0,
            requireClearPath: true,
          },
        },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.2,
        defaultTip: vec(0, -0.2),
        hintKey: 'drills.traffic-draw-around.hint',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'traffic-rail-escape',
    track: 'track-2',
    moduleId: 'traffic-control',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: trafficRail.cue },
        { id: '1', role: 'target', number: 1, p: trafficRail.object },
        { id: '2', role: 'target', number: 2, p: vec(0.32, 2.08) },
        { id: 'b1', role: 'blocker', p: vec(0.54, 2.25) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        forbidBlockerContact: true,
        requiredCueRails: ['far', 'left'],
        nextShape: {
          targetBall: '2',
          pocket: 'far-left',
          criteria: {
            maxCutDeg: 48,
            maxCueToTarget: 1.1,
            requireClearPath: true,
          },
        },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.0,
        defaultTip: vec(0, -0.25),
        hintKey: 'drills.traffic-rail-escape.hint',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 2 · Module 3: Cut-Induced & Spin-Induced Throw
  {
    id: 'cit-overcut-compensation',
    track: 'track-2',
    moduleId: 'throw-gearing',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: citCut.cue },
        { id: '1', role: 'target', number: 1, p: citCut.object },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        aimMode: 'prealigned',
        tipMode: 'locked',
        defaultSpeed: 1.8,
        defaultTip: vec(0, 0),
        hintKey: 'drills.cit-overcut-compensation.hint',
        showGuideInitially: false,
        guideOverlay: 'throw',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'gearing-outside-english',
    track: 'track-2',
    moduleId: 'throw-gearing',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: citCut.cue },
        { id: '1', role: 'target', number: 1, p: citCut.object },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        aimMode: 'locked',
        tipMode: 'full',
        defaultSpeed: 1.8,
        defaultTip: vec(0, 0),
        hintKey: 'drills.gearing-outside-english.hint',
        showGuideInitially: false,
        guideOverlay: 'throw',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'sit-throw-pocket',
    track: 'track-2',
    moduleId: 'throw-gearing',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: sitCue },
        { id: '1', role: 'target', number: 1, p: sitObject },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        aimMode: 'locked',
        tipMode: 'full',
        fixedAngleRad: sitFixedAngle,
        defaultSpeed: 1.6,
        defaultTip: vec(0, 0),
        hintKey: 'drills.sit-throw-pocket.hint',
        showGuideInitially: false,
        guideOverlay: 'throw',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 2 · Module 4: Sidespin Prediction & Rail Execution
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
    id: 'sidespin-running-vs-check',
    track: 'track-2',
    moduleId: 'sidespin',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: sidespinCut.cue },
        { id: '1', role: 'target', number: 1, p: sidespinCut.object },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        requiredCueRails: ['far', 'left'],
        zone: { center: vec(0.46, 1.36), radius: 0.2 },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.5,
        defaultTip: vec(0, 0.25),
        hintKey: 'drills.sidespin-running-vs-check.hint',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 3 · Module 1: 1-Rail Kicks
  {
    id: 'kick-1rail-midpoint',
    track: 'track-3',
    moduleId: 'one-rail-kicks',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.54, 0.42) },
        { id: '1', role: 'target', number: 1, p: vec(0.54, 1.32) },
        { id: 'b1', role: 'blocker', p: vec(0.54, 0.87) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        requiredCueRailsBeforeHit: ['left'],
        requireContactOnly: true,
        forbidBlockerContact: true,
        kickRail: 'left',
        aimMode: 'manual',
        tipMode: 'locked',
        fixedAngleRad: (-44 * Math.PI) / 180,
        defaultSpeed: 2.3,
        defaultTip: vec(0, 0),
        hintKey: 'drills.kick-1rail-midpoint.hint',
        showGuideInitially: false,
        guideOverlay: 'kick-mirror',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'kick-1rail-mirror',
    track: 'track-3',
    moduleId: 'one-rail-kicks',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.55, 1.32) },
        { id: '1', role: 'target', number: 1, p: vec(1.16, 2.43) },
        { id: 'b1', role: 'blocker', p: vec(0.86, 1.88) },
        { id: 'b2', role: 'blocker', p: vec(0.76, 1.98) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        requiredCueRailsBeforeHit: ['left'],
        forbidBlockerContact: true,
        kickRail: 'left',
        aimMode: 'manual',
        tipMode: 'locked',
        fixedAngleRad: (-44 * Math.PI) / 180,
        defaultSpeed: 2.8,
        defaultTip: vec(0, 0),
        hintKey: 'drills.kick-1rail-mirror.hint',
        showGuideInitially: false,
        guideOverlay: 'kick-mirror',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'kick-1rail-spin-adjust',
    track: 'track-3',
    moduleId: 'one-rail-kicks',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.54, 0.38) },
        { id: '1', role: 'target', number: 1, p: vec(0.62, 1.62) },
        { id: 'b1', role: 'blocker', p: vec(0.58, 1.0) },
        { id: 'b2', role: 'blocker', p: vec(0.28, 1.1) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        requiredCueRailsBeforeHit: ['left'],
        requireContactOnly: true,
        forbidBlockerContact: true,
        kickRail: 'left',
        aimMode: 'manual',
        tipMode: 'full',
        fixedAngleRad: (-46 * Math.PI) / 180,
        defaultSpeed: 2.6,
        defaultTip: vec(0, 0),
        hintKey: 'drills.kick-1rail-spin-adjust.hint',
        showGuideInitially: false,
        guideOverlay: 'kick-mirror',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 3 · Module 2: 2-Rail & 3-Rail Diamond Kicks
  {
    id: 'kick-2rail-corner',
    track: 'track-3',
    moduleId: 'multi-rail-kicks',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.32, 1.55) },
        { id: '1', role: 'target', number: 1, p: vec(0.95, 1.38) },
        { id: 'b1', role: 'blocker', p: vec(0.64, 1.46) },
        { id: 'b2', role: 'blocker', p: vec(0.64, 1.62) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        requiredCueRailsBeforeHit: ['far', 'right'],
        requireContactOnly: true,
        forbidBlockerContact: true,
        aimMode: 'manual',
        tipMode: 'full',
        fixedAngleRad: (18 * Math.PI) / 180,
        guideAngleRad: (28.5 * Math.PI) / 180,
        defaultSpeed: 2.8,
        defaultTip: vec(0, 0.1),
        hintKey: 'drills.kick-2rail-corner.hint',
        showGuideInitially: false,
        guideOverlay: 'kick-plus',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'kick-3rail-corner5',
    track: 'track-3',
    moduleId: 'multi-rail-kicks',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.22, 0.32) },
        { id: '1', role: 'target', number: 1, p: vec(0.28, 0.96) },
        { id: 'b1', role: 'blocker', p: vec(0.25, 0.62) },
        { id: 'b2', role: 'blocker', p: vec(0.14, 0.62) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        requiredCueRailsBeforeHit: ['right', 'far', 'left'],
        requireContactOnly: true,
        forbidBlockerContact: true,
        aimMode: 'manual',
        tipMode: 'full',
        fixedAngleRad: (27 * Math.PI) / 180,
        guideAngleRad: (38 * Math.PI) / 180,
        defaultSpeed: 3.2,
        defaultTip: vec(0, 0.1),
        hintKey: 'drills.kick-3rail-corner5.hint',
        showGuideInitially: false,
        guideOverlay: 'kick-corner5',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'kick-2rail-plus',
    track: 'track-3',
    moduleId: 'multi-rail-kicks',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.82, 0.65) },
        { id: '1', role: 'target', number: 1, p: vec(0.95, 1.88) },
        { id: 'b1', role: 'blocker', p: vec(0.88, 1.25) },
        { id: 'b2', role: 'blocker', p: vec(0.76, 1.38) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        requiredCueRailsBeforeHit: ['left', 'far'],
        requireContactOnly: true,
        forbidBlockerContact: true,
        aimMode: 'manual',
        tipMode: 'full',
        fixedAngleRad: (-32 * Math.PI) / 180,
        guideAngleRad: (-42.5 * Math.PI) / 180,
        defaultSpeed: 3.0,
        defaultTip: vec(0, 0.1),
        hintKey: 'drills.kick-2rail-plus.hint',
        showGuideInitially: false,
        guideOverlay: 'kick-plus',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 3 · Module 3: Bank Shots
  {
    id: 'bank-cross-side',
    track: 'track-3',
    moduleId: 'bank-shots',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.68, 1.72) },
        { id: '1', role: 'target', number: 1, p: vec(0.96, 1.56) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'side-left',
        requiredObjectRails: ['right'],
        kickRail: 'right',
        aimMode: 'manual',
        tipMode: 'locked',
        fixedAngleRad: (121 * Math.PI) / 180,
        defaultSpeed: 2.5,
        defaultTip: vec(0, 0),
        hintKey: 'drills.bank-cross-side.hint',
        showGuideInitially: false,
        guideOverlay: 'bank-mirror',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'bank-cross-corner-transfer',
    track: 'track-3',
    moduleId: 'bank-shots',
    kind: 'execute',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.76, 1.54) },
        { id: '1', role: 'target', number: 1, p: vec(0.42, 1.72) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        requiredObjectRails: ['left'],
        kickRail: 'left',
        aimMode: 'locked',
        tipMode: 'full',
        fixedAngleRad: (-62.05 * Math.PI) / 180,
        defaultSpeed: 2.8,
        defaultTip: vec(0, 0),
        hintKey: 'drills.bank-cross-corner-transfer.hint',
        showGuideInitially: false,
        guideOverlay: 'bank-mirror',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'bank-bar-cushion',
    track: 'track-3',
    moduleId: 'bank-shots',
    kind: 'execute',
    setup: {
      preset: '7ft-bar',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.62, 1.16) },
        { id: '1', role: 'target', number: 1, p: vec(0.32, 1.32) },
      ],
    },
    steps: [
      {
        targetBall: '1',
        targetPocket: 'far-right',
        requiredObjectRails: ['left'],
        kickRail: 'left',
        aimMode: 'manual',
        tipMode: 'locked',
        fixedAngleRad: (-61.9 * Math.PI) / 180,
        defaultSpeed: 2.7,
        defaultTip: vec(0, 0),
        hintKey: 'drills.bank-bar-cushion.hint',
        showGuideInitially: false,
        guideOverlay: 'bank-mirror',
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },

  // Track 3 · Module 4: Multi-Shot Mini-Runouts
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
    studioHandoff: true,
  },
  {
    id: 'runout-bih-two-ball',
    track: 'track-3',
    moduleId: 'mini-runouts',
    kind: 'multi-shot',
    setup: {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.65, 1.4) },
        { id: '1', role: 'target', number: 1, p: vec(0.92, 1.88) },
        { id: '2', role: 'target', number: 2, p: vec(0.35, 2.02) },
        { id: 'b1', role: 'blocker', p: vec(0.65, 1.98) },
      ],
    },
    steps: [
      {
        ballInHand: true,
        targetBall: '1',
        targetPocket: 'far-right',
        forbidBlockerContact: true,
        nextShape: {
          targetBall: '2',
          pocket: 'far-left',
          criteria: {
            maxCutDeg: 50,
            maxCueToTarget: 1.15,
            requireClearPath: true,
          },
        },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.2,
        defaultTip: vec(0, 0),
        hintKey: 'drills.runout-bih-two-ball.hint1',
        showGuideInitially: false,
      },
      {
        targetBall: '2',
        targetPocket: 'far-left',
        forbidBlockerContact: true,
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.0,
        defaultTip: vec(0, 0),
        hintKey: 'drills.runout-bih-two-ball.hint2',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'runout-three-ball-bar',
    track: 'track-3',
    moduleId: 'mini-runouts',
    kind: 'multi-shot',
    setup: {
      preset: '7ft-bar',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.58, 0.96) },
        { id: '1', role: 'target', number: 1, p: vec(0.74, 1.48) },
        { id: '2', role: 'target', number: 2, p: vec(0.28, 1.54) },
        { id: '3', role: 'target', number: 3, p: vec(0.74, 0.92) },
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
        defaultSpeed: 2.6,
        defaultTip: vec(0, 0.3),
        hintKey: 'drills.runout-three-ball-bar.hint1',
        showGuideInitially: false,
      },
      {
        targetBall: '2',
        targetPocket: 'far-left',
        nextShape: {
          targetBall: '3',
          pocket: 'side-right',
          criteria: {
            maxCutDeg: 55,
            requireClearPath: true,
          },
        },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 2.0,
        defaultTip: vec(0, 0),
        hintKey: 'drills.runout-three-ball-bar.hint2',
        showGuideInitially: false,
      },
      {
        targetBall: '3',
        targetPocket: 'side-right',
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 1.8,
        defaultTip: vec(0, 0),
        hintKey: 'drills.runout-three-ball-bar.hint3',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
  {
    id: 'runout-bih-tournament',
    track: 'track-3',
    moduleId: 'mini-runouts',
    kind: 'multi-shot',
    setup: {
      preset: '9ft-tournament',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.55, 1.38) },
        { id: '1', role: 'target', number: 1, p: vec(0.94, 1.92) },
        { id: '2', role: 'target', number: 2, p: vec(0.36, 1.98) },
        { id: '3', role: 'target', number: 3, p: vec(0.92, 1.24) },
      ],
    },
    steps: [
      {
        ballInHand: true,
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
        defaultSpeed: 2.5,
        defaultTip: vec(0, 0.3),
        hintKey: 'drills.runout-bih-tournament.hint1',
        showGuideInitially: false,
      },
      {
        targetBall: '2',
        targetPocket: 'far-left',
        nextShape: {
          targetBall: '3',
          pocket: 'side-right',
          criteria: {
            maxCutDeg: 55,
            requireClearPath: true,
          },
        },
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 1.8,
        defaultTip: vec(0, 0),
        hintKey: 'drills.runout-bih-tournament.hint2',
        showGuideInitially: false,
      },
      {
        targetBall: '3',
        targetPocket: 'side-right',
        aimMode: 'prealigned',
        tipMode: 'full',
        defaultSpeed: 1.6,
        defaultTip: vec(0, 0),
        hintKey: 'drills.runout-bih-tournament.hint3',
        showGuideInitially: false,
      },
    ],
    mirrorable: true,
    studioHandoff: true,
  },
]

export const defaultDrillId: DrillId = 'aim-half-ball-intro'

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

function mirrorRail(rail: Rail): Rail {
  return rail === 'left' ? 'right' : rail === 'right' ? 'left' : rail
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
      requiredCueRails: step.requiredCueRails?.map(mirrorRail),
      requiredCueRailsBeforeHit: step.requiredCueRailsBeforeHit?.map(mirrorRail),
      requiredObjectRails: step.requiredObjectRails?.map(mirrorRail),
      kickRail: step.kickRail ? mirrorRail(step.kickRail) : undefined,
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
      fixedAngleRad: step.fixedAngleRad ? -step.fixedAngleRad : undefined,
      guideAngleRad: step.guideAngleRad ? -step.guideAngleRad : undefined,
    })),
  }
}

/** Compute ghost-aligned, target-directed, or fixed starting shot input for a step. */
export function initialShotForStep(step: DrillStep, setup: TableSetup): MultiShotInput {
  const m = setupModel(setup)
  const cue = setup.balls.find((b) => b.role === 'cue')
  const target = step.targetBall ? setup.balls.find((b) => b.id === step.targetBall) : undefined
  let angle = step.fixedAngleRad ?? 0
  if (step.fixedAngleRad === undefined && cue && target) {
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

/** Return focused +/-25 deg aim bounds around the target ball (or +/-45 deg around cushion aim for kicks). */
export function aimWindowForStep(
  step: DrillStep,
  setup: TableSetup,
): { minDeg: number; maxDeg: number; centerDeg: number } {
  if (step.aimMode === 'locked') {
    return { minDeg: -180, maxDeg: 180, centerDeg: 0 }
  }
  if (step.requiredCueRailsBeforeHit && step.requiredCueRailsBeforeHit.length > 0) {
    const centerDeg =
      step.fixedAngleRad !== undefined
        ? Math.round(((step.fixedAngleRad * 180) / Math.PI) * 10) / 10
        : 0
    return {
      centerDeg,
      minDeg: Math.max(-180, centerDeg - 45),
      maxDeg: Math.min(180, centerDeg + 45),
    }
  }
  if (!step.targetBall) {
    return { minDeg: -180, maxDeg: 180, centerDeg: 0 }
  }
  const cue = setup.balls.find((b) => b.role === 'cue')
  const target = setup.balls.find((b) => b.id === step.targetBall)
  if (!cue || !target) return { minDeg: -180, maxDeg: 180, centerDeg: 0 }
  const d = sub(target.p, cue.p)
  const centerDeg = Math.round(((Math.atan2(d.x, d.y) * 180) / Math.PI) * 10) / 10
  return {
    centerDeg,
    minDeg: Math.max(-180, centerDeg - 25),
    maxDeg: Math.min(180, centerDeg + 25),
  }
}

export function evaluateDrillStep(
  step: DrillStep,
  setup: TableSetup,
  outcome: MultiShotOutcome,
  predictedPoint?: Point,
): StepEvaluation {
  const m = setupModel(setup)
  if (outcome.status !== 'rest') return { passed: false, failureCode: 'unfinished' }
  if (outcome.scratched) return { passed: false, failureCode: 'scratch' }
  if (step.forbidBlockerContact && outcome.blockerContacts.length > 0) {
    return { passed: false, failureCode: 'hit-blocker' }
  }

  if (step.requiredCueRailsBeforeHit && step.requiredCueRailsBeforeHit.length > 0) {
    const matched = step.requiredCueRailsBeforeHit.every(
      (rail, i) => outcome.cueRailsBeforeHit[i] === rail,
    )
    if (!matched) return { passed: false, failureCode: 'wrong-rails' }
  }

  if (step.requiredCueRails && step.requiredCueRails.length > 0) {
    const allRails = [...outcome.cueRailsBeforeHit, ...outcome.cueRailsAfterHit]
    const matched = step.requiredCueRails.every((rail, i) => allRails[i] === rail)
    if (!matched) return { passed: false, failureCode: 'wrong-rails' }
  }

  if (step.targetBall) {
    if (step.requireContactOnly) {
      if (outcome.firstHit !== step.targetBall) {
        return { passed: false, failureCode: 'missed-contact' }
      }
    } else {
      const pottedTarget = outcome.potted.find((p) => p.id === step.targetBall)
      if (!pottedTarget) return { passed: false, failureCode: 'missed-pot' }
      if (step.targetPocket && pottedTarget.pocket !== step.targetPocket) {
        return { passed: false, failureCode: 'wrong-pocket' }
      }
      if (step.requiredObjectRails && step.requiredObjectRails.length > 0) {
        const objRails = outcome.objectRailsBeforePot[step.targetBall] ?? []
        const matched = step.requiredObjectRails.every((rail, i) => objRails[i] === rail)
        if (!matched) return { passed: false, failureCode: 'wrong-bank-rail' }
      }
    }
  }

  const cueEnd = outcome.nextSetup.balls.find((b) => b.role === 'cue')
  if (!cueEnd) return { passed: false, failureCode: 'scratch' }

  if (step.predictRadius !== undefined) {
    if (!predictedPoint) return { passed: false, failureCode: 'prediction-far' }
    const prediction = evaluateZone(cueEnd.p, predictedPoint, step.predictRadius, m)
    if (!prediction.inside) {
      return { passed: false, failureCode: 'prediction-far', prediction }
    }
    return { passed: true, prediction }
  }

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
