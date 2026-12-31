import { R, vec, type Point } from '@/physics/model'
import { tipPoint, type Setup } from '@/domain/practice'
import type { FreeInputs } from '@/domain/inputs'
import type { Zone } from '@/domain/zone'
import { moveStudioBall, practiceFromTableSetup } from '@/domain/studio'
import {
  drillById,
  initialShotForStep,
  isMultiDrill,
  mirrorDrill,
  type DrillStep,
  type MultiDrillDef,
  type MultiDrillId,
  type StepEvaluation,
} from '@/domain/curriculum'
import {
  legalMultiSetup,
  setupModel,
  type MultiShotInput,
  type TableSetup,
} from '@/domain/multi-setup'
import type { MultiShotOutcome } from '@/domain/multi-shot'

export type BihMode = 'place' | 'aim'

export type CurriculumStepRecord = {
  setup: TableSetup
  shotInput: MultiShotInput
  outcome: MultiShotOutcome
  evaluation: StepEvaluation
}

export type CurriculumSession = {
  drillId: MultiDrillId
  mirrored: boolean
  drill: MultiDrillDef
  stepIndex: number
  currentSetup: TableSetup
  shotInput: MultiShotInput
  bihMode: BihMode
  predictedPoint?: Point
  hintRevealed: boolean
  usedHintInRun: boolean
  retriedInRun: boolean
  lastOutcome?: MultiShotOutcome
  lastEval?: StepEvaluation
  runFinished: boolean
  runPassed: boolean
  runClean: boolean
  stepHistory: CurriculumStepRecord[]
}

export function activeStep(session: CurriculumSession): DrillStep {
  return session.drill.steps[session.stepIndex]
}

export function createCurriculumSession(
  drillId: string,
  mirrored = false,
): CurriculumSession | undefined {
  const base = drillById(drillId)
  if (!base || !isMultiDrill(base)) return undefined
  const useMirror = mirrored && base.mirrorable
  const drill = useMirror ? mirrorDrill(base) : base
  const firstStep = drill.steps[0]
  return {
    drillId: base.id,
    mirrored: useMirror,
    drill,
    stepIndex: 0,
    currentSetup: drill.setup,
    shotInput: initialShotForStep(firstStep, drill.setup),
    bihMode: firstStep.ballInHand ? 'place' : 'aim',
    hintRevealed: !!firstStep.showGuideInitially,
    usedHintInRun: false,
    retriedInRun: false,
    runFinished: false,
    runPassed: false,
    runClean: false,
    stepHistory: [],
  }
}

export function placeCueBallInSession(
  session: CurriculumSession,
  point: Point,
): CurriculumSession | undefined {
  const step = activeStep(session)
  if (!step.ballInHand) return undefined
  const nextSetup = moveStudioBall(session.currentSetup, 'cue', point)
  if (!nextSetup) return undefined
  const aligned = initialShotForStep(step, nextSetup)
  const shotInput: MultiShotInput =
    step.aimMode === 'prealigned'
      ? { angle: aligned.angle, speed: session.shotInput.speed, tip: { ...session.shotInput.tip } }
      : session.shotInput
  if (!legalMultiSetup(nextSetup, shotInput)) return undefined
  return {
    ...session,
    currentSetup: nextSetup,
    shotInput,
  }
}

export function applyShotPatch(
  session: CurriculumSession,
  patch: Partial<MultiShotInput>,
): MultiShotInput | undefined {
  const step = activeStep(session)
  const angle =
    patch.angle !== undefined && step.aimMode !== 'locked' ? patch.angle : session.shotInput.angle
  const speed =
    patch.speed !== undefined ? Math.max(0.2, Math.min(5, patch.speed)) : session.shotInput.speed
  let tip = session.shotInput.tip
  if (patch.tip !== undefined && step.tipMode !== 'locked') {
    const raw = step.tipMode === 'vertical' ? vec(0, patch.tip.y) : patch.tip
    tip = tipPoint(raw)
  }
  const next: MultiShotInput = { angle, speed, tip }
  return legalMultiSetup(session.currentSetup, next) ? next : undefined
}

export function advanceSessionStep(session: CurriculumSession): CurriculumSession | undefined {
  const nextIndex = session.stepIndex + 1
  if (
    !session.lastOutcome ||
    !session.lastEval?.passed ||
    nextIndex >= session.drill.steps.length
  ) {
    return undefined
  }
  const nextSetup = session.lastOutcome.nextSetup
  const nextStep = session.drill.steps[nextIndex]
  const shotInput = initialShotForStep(nextStep, nextSetup)
  if (!legalMultiSetup(nextSetup, shotInput)) return undefined
  return {
    ...session,
    stepIndex: nextIndex,
    currentSetup: nextSetup,
    shotInput,
    bihMode: nextStep.ballInHand ? 'place' : 'aim',
    predictedPoint: undefined,
    hintRevealed: !!nextStep.showGuideInitially,
    lastOutcome: undefined,
    lastEval: undefined,
    stepHistory: [
      ...session.stepHistory,
      {
        setup: session.currentSetup,
        shotInput: session.shotInput,
        outcome: session.lastOutcome,
        evaluation: session.lastEval,
      },
    ],
  }
}

export function clampPredictionPoint(point: Point, setup: TableSetup): Point {
  const m = setupModel(setup)
  const margin = R + 0.01
  return vec(
    Math.max(margin, Math.min(m.tableWidth - margin, point.x)),
    Math.max(margin, Math.min(m.tableLength - margin, point.y)),
  )
}

export function defaultDropPoint(setup: TableSetup): Point {
  const m = setupModel(setup)
  return clampPredictionPoint(vec(m.tableWidth / 2, m.tableLength * 0.65), setup)
}

export type StudioHandoff =
  | { kind: 'planar-1'; inputs: FreeInputs }
  | { kind: 'planar-2'; setup: TableSetup; shot: MultiShotInput; zone?: Zone }

/** Map any multi-ball curriculum drill (2-ball, 3-ball, blockers, lag, or active runout lie) into Studio. */
export function studioHandoffFromSession(session: CurriculumSession): StudioHandoff | undefined {
  if (!session.drill.studioHandoff) return undefined
  const step = activeStep(session)
  const zone: Zone | undefined = step.zone
    ? { center: { ...step.zone.center }, radius: Math.max(0.08, Math.min(0.24, step.zone.radius)) }
    : undefined

  const planar1: Setup | undefined = practiceFromTableSetup(session.currentSetup, session.shotInput)
  if (planar1) {
    return { kind: 'planar-1', inputs: { drill: 'cut', setup: planar1, zone } }
  }

  return {
    kind: 'planar-2',
    setup: {
      ...session.currentSetup,
      balls: session.currentSetup.balls.map((b) => ({ ...b, p: { ...b.p } })),
      overrides: session.currentSetup.overrides ? { ...session.currentSetup.overrides } : undefined,
    },
    shot: {
      angle: session.shotInput.angle,
      speed: session.shotInput.speed,
      tip: { ...session.shotInput.tip },
    },
    zone,
  }
}
