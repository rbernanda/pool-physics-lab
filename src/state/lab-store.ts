import { create } from 'zustand'
import { R, modelVersion, vec, type Result, type Point } from '@/physics/model'
import type { BallId } from '@/physics/multi-model'
import type { TablePresetId } from '@/physics/presets'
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
import { multiGhostContact } from '@/domain/cut-geometry'
import {
  freeStart,
  straight,
  practice,
  opposite,
  legal,
  tipPoint,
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
import { runMultiShot, type MultiShotOutcome } from '@/domain/multi-shot'
import {
  fromDiamonds,
  legalMultiSetup,
  setupModel,
  toDiamonds,
  type MultiShotInput,
  type TableSetup,
} from '@/domain/multi-setup'
import {
  addStudioBall,
  moveStudioBall,
  practiceFromTableSetup,
  removeStudioBall,
  rescaleSetupForPreset,
  tableSetupFromPractice,
  type StudioMode,
} from '@/domain/studio'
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
  placeCueBallInSession,
  studioHandoffFromSession,
  type BihMode,
  type CurriculumSession,
} from './curriculum-session'

export type { Drill, CurriculumSession, StudioMode, BihMode }
export type Workspace = 'curriculum' | 'studio' | 'lab'
type Phase = 'ready' | 'playing' | 'paused' | 'done'

export type MultiStudioSession = {
  setup: TableSetup
  shotInput: MultiShotInput
  outcome?: MultiShotOutcome
  routeA?: { input: MultiShotInput; outcome: MultiShotOutcome }
  zone?: Zone
  guide: boolean
  guideData?: ReturnType<typeof multiGhostContact>
  history: { setup: TableSetup; shotInput: MultiShotInput; zone?: Zone }[]
}

type State = {
  workspace: Workspace
  activeDrillId: DrillId
  curriculumSession?: CurriculumSession
  curriculumRecords: CurriculumProgressMap
  debugEnabled: boolean
  studioMode: StudioMode
  diamondLines: boolean
  selectedBallId: BallId
  multiStudio?: MultiStudioSession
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
      studioMode: 'aim',
      diamondLines: false,
      selectedBallId: 'cue',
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
    studioMode: 'aim',
    diamondLines: false,
    selectedBallId: 'cue',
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

function activeMultiResult(s: State) {
  return s.curriculumSession?.lastOutcome?.result ?? s.multiStudio?.outcome?.result
}

function clampZoneForModel(center: Point, radius: number, setup: TableSetup): Zone {
  const m = setupModel(setup)
  const r = Math.max(0.08, Math.min(0.24, radius))
  const x = Math.max(R, Math.min(m.tableWidth - R, center.x))
  const y = Math.max(R, Math.min(m.tableLength - R, center.y))
  return { center: vec(x, y), radius: r }
}

function rescaleZoneForPreset(
  zone: Zone | undefined,
  from: TableSetup,
  to: TableSetup,
): Zone | undefined {
  if (!zone) return undefined
  const prevM = setupModel(from)
  const nextM = setupModel(to)
  const d = toDiamonds(zone.center, prevM)
  return clampZoneForModel(fromDiamonds(d.x, d.y, nextM), zone.radius, to)
}

function rememberMulti(ms: MultiStudioSession) {
  return [
    ...ms.history.slice(-59),
    {
      setup: ms.setup,
      shotInput: ms.shotInput,
      zone: ms.zone,
    },
  ]
}

export function setDebugEnabled(enabled: boolean) {
  saveDebugEnabled(enabled)
  set({ debugEnabled: enabled })
}

export function setStudioMode(mode: StudioMode) {
  const { phase, setup, multiStudio, zone, selectedBallId } = get()
  if (phase !== 'ready') return
  const validBall = multiStudio
    ? multiStudio.setup.balls.some((b) => b.id === selectedBallId)
      ? selectedBallId
      : 'cue'
    : selectedBallId === 'cue' || selectedBallId === '1'
      ? selectedBallId
      : 'cue'
  set({
    studioMode: mode,
    selectedBallId: validBall,
    placing: mode === 'target' && !!(setup ? zone : multiStudio?.zone),
  })
}

export function selectStudioBall(id: BallId) {
  const { setup, multiStudio } = get()
  if (multiStudio && !multiStudio.setup.balls.some((b) => b.id === id)) return
  if (setup && id !== 'cue' && id !== '1') return
  set({ selectedBallId: id })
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
    if (state.multiStudio) {
      changeSpeed(1)
      set({
        ...ready,
        workspace,
        curriculumSession: undefined,
        multiStudio: { ...state.multiStudio, outcome: undefined },
      })
    } else if (state.setup || state.drill === 'far') {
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

export function setCurriculumBihMode(bihMode: BihMode) {
  const { phase, curriculumSession } = get()
  if (!curriculumSession || phase !== 'ready') return
  if (!activeStep(curriculumSession).ballInHand) return
  set({ curriculumSession: { ...curriculumSession, bihMode } })
}

export function placeCurriculumCue(point: Point) {
  const { phase, curriculumSession } = get()
  if (!curriculumSession || phase !== 'ready') return false
  const next = placeCueBallInSession(curriculumSession, point)
  if (!next) return false
  set({ curriculumSession: next })
  return true
}

export function nudgeCurriculumCue(delta: Point) {
  const { phase, curriculumSession } = get()
  if (!curriculumSession || phase !== 'ready') return false
  const cue = curriculumSession.currentSetup.balls.find((b) => b.role === 'cue')
  if (!cue) return false
  return placeCurriculumCue(vec(cue.p.x + delta.x, cue.p.y + delta.y))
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

export function openMultiStudio(
  setup: TableSetup,
  shotInput: MultiShotInput,
  zone?: Zone,
  showGuide = false,
) {
  resetTime()
  changeSpeed(1)
  const guideData = showGuide ? multiGhostContact(setup, shotInput) : undefined
  set({
    ...ready,
    workspace: 'studio',
    curriculumSession: undefined,
    setup: undefined,
    drill: 'cut',
    guide: undefined,
    zone: undefined,
    baseline: undefined,
    history: [],
    studioMode: 'aim',
    selectedBallId: 'cue',
    multiStudio: {
      setup,
      shotInput,
      zone,
      guide: showGuide,
      guideData,
      history: [],
    },
  })
}

export function openDrillInStudio() {
  const { curriculumSession } = get()
  if (!curriculumSession) return false
  const handoff = studioHandoffFromSession(curriculumSession)
  if (!handoff) return false
  if (handoff.kind === 'planar-1') {
    openShot(handoff.inputs, true)
  } else {
    openMultiStudio(handoff.setup, handoff.shot, handoff.zone, true)
  }
  return true
}

export function setStudioPreset(preset: TablePresetId) {
  const { phase, setup, multiStudio, zone, guide } = get()
  if (phase !== 'ready') return false
  if (setup) {
    if (preset === '9ft-club') return true
    const { tableSetup, shotInput } = tableSetupFromPractice(setup)
    const nextSetup = rescaleSetupForPreset(tableSetup, preset)
    const nextZone = rescaleZoneForPreset(zone, tableSetup, nextSetup)
    openMultiStudio(nextSetup, shotInput, nextZone, !!guide)
    return true
  }
  if (!multiStudio) return false
  if (multiStudio.setup.preset === preset) return true
  const nextSetup = rescaleSetupForPreset(multiStudio.setup, preset)
  const nextZone = rescaleZoneForPreset(multiStudio.zone, multiStudio.setup, nextSetup)
  const maybePlanar1 = practiceFromTableSetup(nextSetup, multiStudio.shotInput)
  if (maybePlanar1) {
    openShot({ drill: 'cut', setup: maybePlanar1, zone: nextZone }, multiStudio.guide)
    return true
  }
  set({
    multiStudio: {
      ...multiStudio,
      setup: nextSetup,
      zone: nextZone,
      outcome: undefined,
      routeA: undefined,
      guideData: multiStudio.guide
        ? multiGhostContact(nextSetup, multiStudio.shotInput)
        : undefined,
      history: rememberMulti(multiStudio),
    },
  })
  return true
}

export function addStudioBallAction(role: 'target' | 'blocker') {
  const { phase, setup, multiStudio, zone, guide } = get()
  if (phase !== 'ready') return false
  if (setup) {
    const { tableSetup, shotInput } = tableSetupFromPractice(setup)
    const added = addStudioBall(tableSetup, role)
    if (!added) return false
    openMultiStudio(added.setup, shotInput, zone, !!guide)
    set({ studioMode: 'move', selectedBallId: added.addedId })
    return true
  }
  if (!multiStudio) return false
  const added = addStudioBall(multiStudio.setup, role)
  if (!added) return false
  set({
    studioMode: 'move',
    selectedBallId: added.addedId,
    multiStudio: {
      ...multiStudio,
      setup: added.setup,
      outcome: undefined,
      routeA: undefined,
      guideData: multiStudio.guide
        ? multiGhostContact(added.setup, multiStudio.shotInput)
        : undefined,
      history: rememberMulti(multiStudio),
    },
  })
  return true
}

export function removeStudioBallAction(id: BallId) {
  const { phase, setup, multiStudio, zone, guide } = get()
  if (phase !== 'ready' || id === 'cue') return false
  if (setup) {
    if (id !== '1') return false
    const { tableSetup, shotInput } = tableSetupFromPractice(setup)
    const nextSetup = removeStudioBall(tableSetup, '1')
    if (!nextSetup) return false
    openMultiStudio(nextSetup, shotInput, zone, !!guide)
    set({ studioMode: 'move', selectedBallId: 'cue' })
    return true
  }
  if (!multiStudio) return false
  const nextSetup = removeStudioBall(multiStudio.setup, id)
  if (!nextSetup) return false
  const maybePlanar1 = practiceFromTableSetup(nextSetup, multiStudio.shotInput)
  if (maybePlanar1) {
    openShot({ drill: 'cut', setup: maybePlanar1, zone: multiStudio.zone }, multiStudio.guide)
    set({ studioMode: 'move', selectedBallId: 'cue' })
    return true
  }
  set({
    selectedBallId: get().selectedBallId === id ? 'cue' : get().selectedBallId,
    multiStudio: {
      ...multiStudio,
      setup: nextSetup,
      outcome: undefined,
      routeA: undefined,
      guideData: multiStudio.guide
        ? multiGhostContact(nextSetup, multiStudio.shotInput)
        : undefined,
      history: rememberMulti(multiStudio),
    },
  })
  return true
}

export function editMultiStudio(
  patch: {
    shot?: Partial<MultiShotInput>
    move?: { id: BallId; p: Point }
    slide?: number
    zone?: Zone | null
  },
  start = true,
) {
  const { phase, multiStudio } = get()
  if (!multiStudio || phase !== 'ready') return false

  let nextSetup = multiStudio.setup
  if (patch.move) {
    const moved = moveStudioBall(nextSetup, patch.move.id, patch.move.p)
    if (!moved) return false
    nextSetup = moved
  }
  if (patch.slide !== undefined) {
    const clampedSlide = Math.max(0.1, Math.min(0.35, patch.slide))
    nextSetup = {
      ...nextSetup,
      overrides: { ...nextSetup.overrides, slide: clampedSlide },
    }
  }

  let nextShot = multiStudio.shotInput
  if (patch.shot) {
    const angle = patch.shot.angle ?? nextShot.angle
    const speed =
      patch.shot.speed !== undefined ? Math.max(0.2, Math.min(5, patch.shot.speed)) : nextShot.speed
    const tip = patch.shot.tip ? tipPoint(patch.shot.tip) : nextShot.tip
    nextShot = { angle, speed, tip }
  }

  if (!legalMultiSetup(nextSetup, nextShot)) return false

  const nextZone =
    patch.zone === null
      ? undefined
      : patch.zone !== undefined
        ? clampZoneForModel(patch.zone.center, patch.zone.radius, nextSetup)
        : multiStudio.zone

  const layoutMoved = !!patch.move
  set({
    multiStudio: {
      ...multiStudio,
      setup: nextSetup,
      shotInput: nextShot,
      zone: nextZone,
      routeA: layoutMoved ? undefined : multiStudio.routeA,
      guideData: multiStudio.guide ? multiGhostContact(nextSetup, nextShot) : undefined,
      history: start ? rememberMulti(multiStudio) : multiStudio.history,
    },
  })
  return true
}

export function clearStudioRouteA() {
  const { multiStudio, baseline } = get()
  if (multiStudio) {
    set({ multiStudio: { ...multiStudio, routeA: undefined } })
  } else if (baseline) {
    set({ baseline: undefined })
  }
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
    multiStudio: undefined,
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
  const prevZone = get().zone ?? get().multiStudio?.zone
  const zone = prevZone ? zoneFor(drill) : undefined
  const showGuide = !!get().guide || !!get().multiStudio?.guide
  openShot({ setup, drill, zone }, showGuide)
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
    multiStudio: undefined,
    studioMode: 'aim',
    selectedBallId: 'cue',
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

export function toggleDiamondLines() {
  const { setup, multiStudio, debug, diamondLines } = get()
  if (debug || (!setup && !multiStudio)) return
  set({ diamondLines: !diamondLines })
}

export function toggleGuide() {
  const { setup, multiStudio, phase, guide, shot, debug } = get()
  if (debug) return
  if (multiStudio) {
    const nextOn = !multiStudio.guide
    set({
      multiStudio: {
        ...multiStudio,
        guide: nextOn,
        guideData: nextOn
          ? multiGhostContact(
              multiStudio.setup,
              multiStudio.shotInput,
              phase === 'ready' ? undefined : multiStudio.outcome,
            )
          : undefined,
      },
    })
    return
  }
  if (!setup) return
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
  else if (link.shot.kind === 'multi') {
    const maybePlanar1 = practiceFromTableSetup(link.shot.setup, link.shot.shot)
    if (maybePlanar1) {
      openShot({ drill: 'cut', setup: maybePlanar1, zone: link.shot.zone })
    } else {
      openMultiStudio(link.shot.setup, link.shot.shot, link.shot.zone)
    }
  } else changeLayout(link.shot.layout)
  set({ linkNotice: 'loaded' })
  return true
}

export function toggleZone() {
  const { phase, zone, setup, drill, multiStudio } = get()
  if (phase !== 'ready') return
  if (multiStudio) {
    const m = setupModel(multiStudio.setup)
    const nextZone = multiStudio.zone
      ? undefined
      : clampZoneForModel(vec(m.tableWidth * 0.45, m.tableLength * 0.65), 0.16, multiStudio.setup)
    set({
      placing: false,
      studioMode: nextZone ? 'target' : 'aim',
      multiStudio: {
        ...multiStudio,
        zone: nextZone,
        history: rememberMulti(multiStudio),
      },
    })
    return
  }
  if (!setup || !drill || drill === 'far') return
  const nextZone = zone ? undefined : zoneFor(drill)
  set({
    zone: nextZone,
    placing: false,
    studioMode: nextZone ? 'target' : 'aim',
    history: remember(setup),
  })
}

export function placeZone(placing: boolean) {
  const { phase, zone, multiStudio } = get()
  if (phase === 'ready' && (zone || multiStudio?.zone)) {
    set({ placing, studioMode: placing ? 'target' : get().studioMode })
  }
}

export function adjustZone(center: Point, radius?: number, start = true) {
  const { phase, setup, zone, history, multiStudio } = get()
  if (phase !== 'ready') return
  if (multiStudio) {
    if (!multiStudio.zone) return
    const next = clampZoneForModel(center, radius ?? multiStudio.zone.radius, multiStudio.setup)
    set({
      multiStudio: {
        ...multiStudio,
        zone: next,
        history: start ? rememberMulti(multiStudio) : multiStudio.history,
      },
    })
    return
  }
  if (!setup || !zone) return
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
  const { history, setup, baseline, guide, phase, multiStudio } = get()
  if (phase !== 'ready') return
  if (multiStudio) {
    const last = multiStudio.history.at(-1)
    if (!last) return
    const ballsUnchanged =
      last.setup.balls.length === multiStudio.setup.balls.length &&
      last.setup.preset === multiStudio.setup.preset &&
      last.setup.balls.every(
        (b, i) =>
          b.id === multiStudio.setup.balls[i]?.id &&
          b.p.x === multiStudio.setup.balls[i]?.p.x &&
          b.p.y === multiStudio.setup.balls[i]?.p.y,
      )
    set({
      placing: false,
      multiStudio: {
        ...multiStudio,
        setup: last.setup,
        shotInput: last.shotInput,
        zone: last.zone,
        routeA: ballsUnchanged ? multiStudio.routeA : undefined,
        guideData: multiStudio.guide ? multiGhostContact(last.setup, last.shotInput) : undefined,
        history: multiStudio.history.slice(0, -1),
      },
    })
    return
  }
  const last = history.at(-1)
  if (!last) return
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
  const { multiStudio } = get()
  if (multiStudio) {
    const nextRouteA =
      save && multiStudio.outcome
        ? { input: { ...multiStudio.shotInput }, outcome: multiStudio.outcome }
        : multiStudio.routeA
    set({
      ...ready,
      multiStudio: {
        ...multiStudio,
        outcome: undefined,
        routeA: nextRouteA,
        guideData: multiStudio.guide
          ? multiGhostContact(multiStudio.setup, multiStudio.shotInput)
          : undefined,
      },
    })
    return
  }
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
  const { shot, setup, phase, error, debug, curriculumSession, multiStudio } = get()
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
  if (multiStudio) {
    const fresh = phase === 'ready'
    const outcome = fresh
      ? (multiStudio.guideData?.outcome ?? runMultiShot(multiStudio.setup, multiStudio.shotInput))
      : multiStudio.outcome
    if (!outcome) return
    clock.end = outcome.result.duration
    if (fresh || clock.time >= clock.end) clock.seek(0)
    set({
      multiStudio: {
        ...multiStudio,
        outcome,
        guideData: multiStudio.guide
          ? multiGhostContact(multiStudio.setup, multiStudio.shotInput, outcome)
          : undefined,
      },
      phase: 'playing',
      inspect: undefined,
      placing: false,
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
  const state = get()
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
    multiStudio,
  } = state
  if (debug) {
    const frames = activeMultiResult(state)?.frames ?? shot.frames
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

  if (multiStudio?.outcome) {
    const firstEvent = multiStudio.outcome.result.events[0]
    set({
      phase: 'done',
      revealed: true,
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
  const state = get()
  if (state.debug) {
    const multiResult = activeMultiResult(state)
    return seekFrame(
      multiResult ? multiFrameAt(multiResult, clock.time) : frameAt(state.shot, clock.time),
    )
  }
  set({ phase: 'paused' })
}

/** Inspect the original trajectory, including the part beyond a guided lesson. */
export function openDebug() {
  const state = get()
  const { shot, revealed, debug, inspect, speed } = state
  if (!revealed || debug) return
  const multiResult = activeMultiResult(state)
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
  const state = get()
  const frames = activeMultiResult(state)?.frames ?? state.shot.frames
  if (!state.debug || !Number.isInteger(index) || !frames[index]) return
  clock.seek(frames[index].time)
  set({
    debug: { ...state.debug, index },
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
  const { layout, shot, revealed, setup, debug, curriculumSession, multiStudio } = get()
  if (!revealed || debug || curriculumSession || multiStudio) return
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

export function resetStudioLayout() {
  const { drill, multiStudio } = get()
  if (multiStudio) {
    selectDrill('cut')
    return
  }
  if (drill) selectDrill(drill)
}
