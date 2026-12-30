import { create } from 'zustand'
import { modelVersion, type Result, type Point } from '@/physics/model'
import {
  contacts,
  guided,
  initial,
  validate,
  rangeFor,
  type ValidationError,
  type Layout,
} from '@/domain/scenarios'
import { clock, frameAt, lessonEnd } from '@/domain/playback'
import { multiFrameAt } from '@/domain/multi-playback'
import type { FreeInputs } from '@/domain/inputs'
import { ghostContact } from '@/domain/ghost'
import {
  freeStart,
  straight,
  practice,
  opposite,
  legal,
  type Drill,
  type Setup,
} from '@/domain/practice'
import { moveZone, zoneFor, type Zone } from '@/domain/zone'
import { flip } from '@/shared/format'
import { grade } from '@/domain/scoring'
import { loadAttempts, recordAttempt, type Attempt } from '@/domain/progress'
import { readShotLink } from '@/domain/sharing'
import {
  defaultDrillId,
  drillById,
  evaluateDrillStep,
  isMultiDrill,
  type DrillId,
} from '@/domain/curriculum'
import {
  loadCurriculumProgress,
  recommendedNextDrill,
  recordDrillOutcome,
  type CurriculumProgressMap,
} from '@/domain/curriculum-progress'
import { runMultiShot } from '@/domain/multi-shot'
import type { MultiShotInput } from '@/domain/multi-setup'
import {
  loadDebugEnabled,
  loadLastDrillId,
  saveDebugEnabled,
  saveLastDrillId,
} from '@/shared/preferences'
import {
  activeStep,
  advanceSessionStep,
  applyShotPatch,
  clampPredictionPoint,
  createCurriculumSession,
  defaultDropPoint,
  studioInputsFromSession,
  type CurriculumSession,
} from './curriculum-session'

export type { Drill, CurriculumSession }
export type Workspace = 'curriculum' | 'studio' | 'lab'
type Phase = 'ready' | 'playing' | 'paused' | 'done'

type State = {
  workspace: Workspace
  activeDrillId: DrillId
  curriculumSession?: CurriculumSession
  curriculumRecords: CurriculumProgressMap
  debugEnabled: boolean
  layout: Layout
  shot: Result
  baseline?: Result
  guess: number
  phase: Phase
  revealed: boolean
  attempts: Attempt[]
  error?: ValidationError
  speed: number
  inspect?: number
  debug?: { index: number; returnTime: number; returnEnd: number; speed: number }
  drill?: Drill
  setup?: Setup
  guide?: { shot: Result; contact: ReturnType<typeof ghostContact> }
  linkNotice?: 'loaded' | 'invalid' | 'model' | 'version'
  zone?: Zone
  placing: boolean
  history: { setup: Setup; zone?: Zone }[]
}

const ready = {
  placing: false,
  phase: 'ready',
  revealed: false,
  inspect: undefined,
  debug: undefined,
  linkNotice: undefined,
  error: undefined,
} as const

function buildInitialState(): State {
  const attempts = loadAttempts()
  const curriculumRecords = loadCurriculumProgress()
  const savedDrill = loadLastDrillId()
  const resolvedSaved = savedDrill ? drillById(savedDrill) : undefined
  const initialDrillId: DrillId = resolvedSaved
    ? resolvedSaved.id
    : recommendedNextDrill(curriculumRecords, attempts)
  const drillDef = drillById(initialDrillId) ?? drillById(defaultDrillId)!

  if (isMultiDrill(drillDef)) {
    const opening = guided(initial)
    return {
      ...ready,
      workspace: 'curriculum',
      activeDrillId: drillDef.id,
      curriculumSession: createCurriculumSession(drillDef.id, false),
      curriculumRecords,
      debugEnabled: loadDebugEnabled(),
      layout: initial,
      shot: opening,
      guess: 2,
      attempts,
      speed: 1,
      history: [],
    }
  }

  const layout: Layout = { ...initial, railCount: drillDef.railCount }
  const opening = guided(layout)
  return {
    ...ready,
    workspace: 'curriculum',
    activeDrillId: drillDef.id,
    curriculumSession: undefined,
    curriculumRecords,
    debugEnabled: loadDebugEnabled(),
    layout,
    shot: opening,
    error: validate(opening, layout),
    guess: rangeFor(layout) / 2,
    attempts,
    speed: clock.speed,
    history: [],
  }
}

export const useLab = create<State>(buildInitialState)
const set = useLab.setState,
  get = useLab.getState

function resetTime() {
  clock.end = 0
  clock.seek(0)
}

export function setDebugEnabled(enabled: boolean) {
  saveDebugEnabled(enabled)
  set({ debugEnabled: enabled })
}

export function setWorkspace(workspace: Workspace) {
  const state = get()
  if (state.debug) closeDebug()
  if (workspace === state.workspace) return
  resetTime()
  if (workspace === 'lab') {
    set({ ...ready, workspace })
    return
  }
  if (workspace === 'studio') {
    if (state.setup || state.drill === 'far') {
      changeSpeed(1)
      set({ ...ready, workspace, curriculumSession: undefined })
    } else {
      selectDrill('cut')
    }
    return
  }
  // Returning to curriculum: restore active drill cleanly
  openCurriculumDrill(state.activeDrillId, state.curriculumSession?.mirrored ?? false)
}

export function openCurriculumDrill(drillId: string, mirrored = false) {
  const def = drillById(drillId)
  if (!def) return
  saveLastDrillId(def.id)
  if (isMultiDrill(def)) {
    const session = createCurriculumSession(def.id, mirrored)
    resetTime()
    changeSpeed(1)
    set({
      ...ready,
      workspace: 'curriculum',
      activeDrillId: def.id,
      curriculumSession: session,
      baseline: undefined,
    })
    return
  }
  const currentLayout = get().layout
  const layout: Layout =
    currentLayout.index === 5
      ? { ...initial, railCount: def.railCount }
      : { ...currentLayout, railCount: def.railCount }
  changeLayout(layout)
}

export function toggleCurriculumMirror() {
  const session = get().curriculumSession
  if (!session || !session.drill.mirrorable) return
  openCurriculumDrill(session.drillId, !session.mirrored)
}

export function editCurriculumShot(patch: Partial<MultiShotInput>) {
  const { phase, curriculumSession } = get()
  if (!curriculumSession || phase !== 'ready') return false
  const nextInput = applyShotPatch(curriculumSession, patch)
  if (!nextInput) return false
  set({ curriculumSession: { ...curriculumSession, shotInput: nextInput } })
  return true
}

export function setCurriculumPrediction(point: Point) {
  const { phase, curriculumSession } = get()
  if (!curriculumSession || phase !== 'ready' || curriculumSession.drill.kind !== 'predict-cloth') {
    return false
  }
  const clamped = clampPredictionPoint(point, curriculumSession.currentSetup)
  set({ curriculumSession: { ...curriculumSession, predictedPoint: clamped } })
  return true
}

export function dropCurriculumPrediction() {
  const { phase, curriculumSession } = get()
  if (!curriculumSession || phase !== 'ready' || curriculumSession.drill.kind !== 'predict-cloth') {
    return false
  }
  const point = curriculumSession.predictedPoint ?? defaultDropPoint(curriculumSession.currentSetup)
  set({ curriculumSession: { ...curriculumSession, predictedPoint: point } })
  return true
}

export function nudgeCurriculumPrediction(delta: Point) {
  const { phase, curriculumSession } = get()
  if (!curriculumSession || phase !== 'ready' || curriculumSession.drill.kind !== 'predict-cloth') {
    return false
  }
  const base = curriculumSession.predictedPoint ?? defaultDropPoint(curriculumSession.currentSetup)
  const clamped = clampPredictionPoint(
    { x: base.x + delta.x, y: base.y + delta.y },
    curriculumSession.currentSetup,
  )
  set({ curriculumSession: { ...curriculumSession, predictedPoint: clamped } })
  return true
}

export function revealCurriculumHint() {
  const { curriculumSession, phase } = get()
  if (!curriculumSession || phase !== 'ready') return
  const step = activeStep(curriculumSession)
  set({
    curriculumSession: {
      ...curriculumSession,
      hintRevealed: true,
      usedHintInRun: curriculumSession.usedHintInRun || !step.showGuideInitially,
    },
  })
}

export function advanceCurriculumStep() {
  const { curriculumSession } = get()
  if (!curriculumSession) return false
  const next = advanceSessionStep(curriculumSession)
  if (!next) return false
  resetTime()
  set({ ...ready, curriculumSession: next })
  return true
}

export function retryCurriculumStep() {
  const { curriculumSession } = get()
  if (!curriculumSession) return
  resetTime()
  set({
    ...ready,
    curriculumSession: {
      ...curriculumSession,
      retriedInRun: true,
      lastOutcome: undefined,
      lastEval: undefined,
      runFinished: false,
      runPassed: false,
      runClean: false,
    },
  })
}

export function restartCurriculumDrill() {
  const { curriculumSession } = get()
  if (!curriculumSession) return
  openCurriculumDrill(curriculumSession.drillId, curriculumSession.mirrored)
}

export function openDrillInStudio() {
  const { curriculumSession } = get()
  if (!curriculumSession) return false
  const inputs = studioInputsFromSession(curriculumSession)
  if (!inputs) return false
  openShot(inputs, true)
  return true
}

export function setGuess(value: number) {
  if (get().phase === 'ready' && !get().drill && !get().curriculumSession)
    set({ guess: Math.round(Math.max(0, Math.min(rangeFor(get().layout), value)) * 10) / 10 })
}

export function changeLayout(layout: Layout) {
  const shot = guided(layout)
  const isFar = layout.index === 5
  const drillId = layout.railCount === 3 ? 'sidespin-3rail' : 'sidespin-2rail'
  if (!isFar) saveLastDrillId(drillId)
  resetTime()
  changeSpeed(0.5)
  set({
    ...ready,
    workspace: isFar ? 'studio' : 'curriculum',
    activeDrillId: isFar ? get().activeDrillId : drillId,
    curriculumSession: undefined,
    layout,
    shot,
    guess: rangeFor(layout) / 2,
    baseline: undefined,
    drill: isFar ? 'far' : undefined,
    setup: undefined,
    guide: undefined,
    zone: undefined,
    history: [],
    error: validate(shot, layout),
  })
}

export function nextLayout() {
  const { layout: l } = get()
  const mirror = !l.mirror
  changeLayout({
    railCount: l.railCount,
    index: mirror ? l.index : (l.index + 1) % 5,
    mirror,
    side: mirror ? 'left' : 'right',
  })
}

export function selectDrill(drill: Drill) {
  if (drill === 'far') return changeLayout({ ...initial, index: 5 })
  const setup = drill === 'cut' ? freeStart() : straight(drill)
  const zone = get().zone ? zoneFor(drill) : undefined
  openShot({ setup, drill, zone }, !!get().guide)
}

/** Library entries and links load as unplayed inputs. Only preset changes retain an active guide. */
export function openShot({ setup, drill, zone }: FreeInputs, showGuide = false) {
  resetTime()
  changeSpeed(1)
  const guide = showGuide ? guideFor(practice(setup)) : undefined
  set({
    ...ready,
    workspace: 'studio',
    curriculumSession: undefined,
    setup,
    drill,
    zone,
    guide,
    history: [],
    baseline: undefined,
  })
}

// The optional preview owns the trajectory used by the next strike.
function guideFor(shot: Result) {
  return { shot, contact: ghostContact(shot) }
}

export function toggleGuide() {
  const { setup, phase, guide, shot } = get()
  if (!setup || get().debug) return
  set({ guide: guide ? undefined : guideFor(phase === 'ready' ? practice(setup) : shot) })
}

function remember(setup: Setup) {
  const { history, zone } = get()
  return [...history.slice(-59), { setup, zone }]
}

export function clearLinkNotice() {
  set({ linkNotice: undefined })
}

/** Links are inputs only. The recipient always starts a new, unplayed setup. */
export function loadShotLink(hash: string) {
  const link = readShotLink(hash)
  if (!link) {
    if (get().linkNotice) clearLinkNotice()
    return false
  }
  if (!link.ok) {
    set({ linkNotice: link.error })
    return false
  }
  if (link.shot.kind === 'free') openShot(link.shot)
  else changeLayout(link.shot.layout)
  set({ linkNotice: 'loaded' })
  return true
}

export function toggleZone() {
  const { phase, zone, setup, drill } = get()
  if (!setup || phase !== 'ready' || !drill || drill === 'far') return
  set({ zone: zone ? undefined : zoneFor(drill), placing: false, history: remember(setup) })
}

export function placeZone(placing: boolean) {
  if (get().phase === 'ready' && get().zone) set({ placing })
}

export function adjustZone(center: Point, radius?: number, start = true) {
  const { phase, setup, zone, history } = get()
  if (!setup || phase !== 'ready' || !zone) return
  const next = moveZone(zone, center, radius)
  set({ zone: next, history: start ? remember(setup) : history })
}

export function edit(patch: Partial<Setup>, start = true) {
  const { phase, setup, history, baseline } = get()
  if (!setup || phase !== 'ready') return false
  const next = { ...setup, ...patch }
  if (!legal(next)) return false
  set({
    setup: next,
    guide: get().guide && guideFor(practice(next)),
    history: start ? remember(setup) : history,
    placing: false,
    baseline: patch.cue || patch.object ? undefined : baseline,
  })
  return true
}

export function undo() {
  const { history, setup, baseline, guide, phase } = get()
  const last = history.at(-1)
  if (!last || phase !== 'ready') return
  set({
    ...last,
    guide: guide && last.setup !== setup ? guideFor(practice(last.setup)) : guide,
    placing: false,
    history: history.slice(0, -1),
    baseline:
      last.setup.cue === setup?.cue && last.setup.object === setup.object ? baseline : undefined,
  })
}

export function prepare(save = false) {
  resetTime()
  set({ ...ready, baseline: save ? get().shot : get().baseline })
}

export function changeSpeed(speed: number) {
  set({ speed })
  clock.speed = speed
}

function start(shot: Result, fresh: boolean) {
  clock.end = get().setup ? shot.duration : lessonEnd(shot, get().layout.railCount)
  if (fresh || clock.time >= clock.end) clock.seek(0)
  const guide = get().guide
  set({
    shot,
    phase: 'playing',
    inspect: undefined,
    placing: false,
    linkNotice: undefined,
    guide: guide && guide.shot !== shot ? guideFor(shot) : guide,
  })
  if (fresh && globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) finish()
}

export function play() {
  const { shot, setup, phase, error, debug, curriculumSession } = get()
  if (error) return
  if (debug) {
    if (phase === 'done') clock.seek(0)
    set({ phase: 'playing' })
    return
  }
  if (curriculumSession) {
    const fresh = phase === 'ready'
    if (
      fresh &&
      curriculumSession.drill.kind === 'predict-cloth' &&
      !curriculumSession.predictedPoint
    ) {
      return
    }
    const outcome = fresh
      ? runMultiShot(curriculumSession.currentSetup, curriculumSession.shotInput)
      : curriculumSession.lastOutcome
    if (!outcome) return
    clock.end = outcome.result.duration
    if (fresh || clock.time >= clock.end) clock.seek(0)
    set({
      curriculumSession: { ...curriculumSession, lastOutcome: outcome },
      phase: 'playing',
      inspect: undefined,
      linkNotice: undefined,
    })
    if (fresh && globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) finish()
    return
  }
  start(
    phase === 'ready' && setup ? (get().guide?.shot ?? practice(setup)) : shot,
    phase === 'ready',
  )
}

export function finish() {
  const {
    shot,
    layout,
    guess,
    revealed,
    attempts,
    baseline,
    drill,
    debug,
    curriculumSession,
    curriculumRecords,
  } = get()
  if (debug) {
    const frames = curriculumSession?.lastOutcome?.result.frames ?? shot.frames
    return seekFrame(frames.length - 1)
  }
  clock.seek(clock.end)

  if (curriculumSession?.lastOutcome) {
    if (revealed) {
      set({ phase: 'done' })
      return
    }
    const step = activeStep(curriculumSession)
    const evaluation = evaluateDrillStep(
      step,
      curriculumSession.currentSetup,
      curriculumSession.lastOutcome,
      curriculumSession.predictedPoint,
    )
    const isFinalStep = curriculumSession.stepIndex === curriculumSession.drill.steps.length - 1
    const runFinished = !evaluation.passed || isFinalStep
    const runPassed = evaluation.passed && isFinalStep
    const runClean =
      runPassed && !curriculumSession.usedHintInRun && !curriculumSession.retriedInRun
    const updatedRecords = runFinished
      ? recordDrillOutcome(curriculumRecords, {
          drillId: curriculumSession.drillId,
          mirrored: curriculumSession.mirrored,
          passed: runPassed,
          clean: runClean,
        })
      : curriculumRecords
    const firstEvent = curriculumSession.lastOutcome.result.events[0]
    set({
      phase: 'done',
      revealed: true,
      curriculumRecords: updatedRecords,
      curriculumSession: {
        ...curriculumSession,
        lastEval: evaluation,
        runFinished,
        runPassed,
        runClean,
      },
      inspect: firstEvent ? 0 : undefined,
    })
    return
  }

  const g = !drill && !revealed && !baseline ? grade(shot, layout, guess) : undefined
  const updated =
    g?.result !== undefined
      ? recordAttempt(attempts, {
          schemaVersion: 1,
          id: Date.now() + '-' + attempts.length,
          railCount: layout.railCount ?? 2,
          scenarioId:
            (layout.railCount === 3 ? 'three-' : '') +
            layout.index +
            '-' +
            (layout.mirror ? 'R' : 'L'),
          modelVersion,
          spin: layout.side,
          guess,
          result: g.result,
          timestamp: Date.now(),
        })
      : attempts
  const first =
    drill && drill !== 'far' ? shot.events[0] : contacts(shot)[(layout.railCount ?? 2) - 2]
  set({
    phase: 'done',
    revealed: true,
    attempts: updated,
    inspect: first ? shot.events.indexOf(first) : undefined,
  })
}

export function pause() {
  const { debug, shot, curriculumSession } = get()
  if (debug) {
    const multiResult = curriculumSession?.lastOutcome?.result
    return seekFrame(
      multiResult ? multiFrameAt(multiResult, clock.time) : frameAt(shot, clock.time),
    )
  }
  set({ phase: 'paused' })
}

/** Inspect the original trajectory, including the part beyond a guided lesson. */
export function openDebug() {
  const { shot, revealed, debug, inspect, speed, curriculumSession } = get()
  if (!revealed || debug) return
  const multiResult = curriculumSession?.lastOutcome?.result
  if (multiResult) {
    const contact = inspect === undefined ? undefined : multiResult.events[inspect]
    const index = contact
      ? multiResult.frames.indexOf(contact.before)
      : multiFrameAt(multiResult, clock.time)
    const { time: returnTime, end: returnEnd } = clock
    clock.end = multiResult.duration
    clock.seek(multiResult.frames[index].time)
    set({
      debug: { index, returnTime, returnEnd, speed },
      phase: index === multiResult.frames.length - 1 ? 'done' : 'paused',
    })
    return
  }
  const contact = inspect === undefined ? undefined : shot.events[inspect]
  const index = contact ? shot.frames.indexOf(contact.before) : frameAt(shot, clock.time)
  const { time: returnTime, end: returnEnd } = clock
  clock.end = shot.duration
  clock.seek(shot.frames[index].time)
  set({
    debug: { index, returnTime, returnEnd, speed },
    phase: index === shot.frames.length - 1 ? 'done' : 'paused',
  })
}

/** A timestamp alone cannot select both sides of an impulse. */
export function seekFrame(index: number) {
  const { shot, debug, curriculumSession } = get()
  const frames = curriculumSession?.lastOutcome?.result.frames ?? shot.frames
  if (!debug || !Number.isInteger(index) || !frames[index]) return
  clock.seek(frames[index].time)
  set({
    debug: { ...debug, index },
    phase: index === frames.length - 1 ? 'done' : 'paused',
  })
}

export function closeDebug() {
  const { debug } = get()
  if (!debug) return
  clock.end = debug.returnEnd
  clock.speed = debug.speed
  clock.seek(debug.returnTime)
  set({ debug: undefined, speed: clock.speed, phase: clock.time === clock.end ? 'done' : 'paused' })
}

export function scrub(t: number, inspect?: number) {
  clock.seek(t)
  if (clock.time === clock.end) {
    finish()
    if (inspect !== undefined) set({ inspect })
  } else set({ phase: 'paused', inspect })
}

export function compare() {
  const { layout, shot, revealed, setup, debug, curriculumSession } = get()
  if (!revealed || debug || curriculumSession) return
  if (setup) {
    const other = opposite(setup)
    set({ setup: other, baseline: shot, revealed: false, history: remember(setup) })
    return start(practice(other), true)
  }
  const other: Layout = { ...layout, side: flip(layout.side) }
  const result = guided(other)
  const error = validate(result, other)
  if (error) {
    set({ error })
    return
  }
  set({ layout: other, baseline: shot, revealed: false })
  start(result, true)
}
