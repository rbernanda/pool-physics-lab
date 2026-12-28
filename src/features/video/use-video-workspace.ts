import { useMemo, useReducer } from 'react'
import { practice, straight, type Setup } from '@/domain/practice'
import { protocolSetup } from '@/domain/protocols'
import { compareRail } from '@/domain/rail-comparison'
import type { RailReading } from '@/domain/rail'
import { checkRest } from '@/domain/video-rest'
import { norm, sub, type Point } from '@/physics/model'
import { compareVideo, type Mark } from './analysis'
import { cutTime, exampleCorners, putMark } from './frames'
import { calibrate, onTable } from './projection'
import { initialRail, type RailDraft } from './rail-panel'
import type { Tool } from './setup-panel'
import type { AppliedSpeed, Interval } from './speed-panel'
import type { Step } from './stage'
import { useTransport } from './transport'
import { analysisOnly, type Plan } from './trial'
import { useClipCheck } from './trial-plan'
import type { Receipt } from './trial-review'

type WorkspaceState = {
  plan: Plan
  reviewing: boolean
  receipt?: Receipt
  phase: Step
  baseline: Setup
  setup: Setup
  corners: Point[]
  tool?: Tool
  check: Point[]
  origin: number
  prediction: Point[]
  marks: Mark[]
  interval: Interval
  railDraft: RailDraft
  rail?: RailReading
  applied?: AppliedSpeed
  radius: number
  outside: boolean
  saved: boolean
}

type Action =
  | { type: 'setPlan'; plan: Plan }
  | { type: 'setSetup'; setup: Setup }
  | { type: 'setCorners'; corners: Point[] }
  | { type: 'resetCorners' }
  | { type: 'chooseTool'; tool?: Tool }
  | { type: 'setCheck'; check: Point[] }
  | { type: 'setPhase'; phase: Step; origin?: number }
  | { type: 'setPrediction'; prediction: Point[] }
  | { type: 'appendPrediction'; world: Point }
  | { type: 'setMarks'; marks: Mark[]; changedTime: number; fps: number }
  | { type: 'setInterval'; interval: Interval }
  | { type: 'setRailDraft'; draft: RailDraft }
  | { type: 'lockRail'; rail?: RailReading }
  | { type: 'changeSpeed'; applied?: AppliedSpeed }
  | { type: 'setRadius'; radius: number }
  | { type: 'setOutside'; outside: boolean }
  | { type: 'setReviewing'; reviewing: boolean }
  | { type: 'finishReview'; receipt: Receipt }
  | { type: 'receiptRemoved' }
  | { type: 'markSaved' }

function initState(file: File | null, initial: Setup, railExample: boolean): WorkspaceState {
  const baseline = file ? initial : railExample ? protocolSetup('left') : straight('stop')
  return {
    plan: analysisOnly,
    reviewing: false,
    phase: 'calibrate',
    baseline,
    setup: baseline,
    corners: file ? [] : exampleCorners,
    check: [],
    origin: 0,
    prediction: [],
    marks: [],
    interval: {},
    railDraft: initialRail,
    radius: 1,
    outside: false,
    saved: false,
  }
}

function reducer(s: WorkspaceState, a: Action): WorkspaceState {
  switch (a.type) {
    case 'setPlan':
      return { ...s, plan: a.plan }
    case 'setSetup':
      return { ...s, setup: a.setup, outside: false }
    case 'setCorners':
      return { ...s, corners: a.corners, outside: false }
    case 'resetCorners': {
      const { cue, object, angle } = s.baseline
      return {
        ...s,
        tool: undefined,
        check: [],
        outside: false,
        corners: [],
        setup: { ...s.setup, cue, object, angle },
      }
    }
    case 'chooseTool':
      return { ...s, tool: a.tool, check: [], outside: false }
    case 'setCheck':
      return { ...s, check: a.check, outside: false }
    case 'setPhase':
      return {
        ...s,
        phase: a.phase,
        origin: a.origin ?? s.origin,
        tool: undefined,
        check: [],
        outside: false,
      }
    case 'setPrediction':
      return { ...s, prediction: a.prediction, outside: false }
    case 'appendPrediction': {
      const last = s.prediction.at(-1)
      if (last && norm(sub(last, a.world)) < 0.002) return { ...s, outside: false }
      return { ...s, prediction: [...s.prediction, a.world], outside: false }
    }
    case 'setMarks': {
      const fitEnd = s.applied && s.applied.evidence.endFrame / a.fps
      const clearRail = s.rail && a.changedTime <= s.rail.frames[3] / a.fps
      const clearSpeed = fitEnd !== undefined && a.changedTime <= fitEnd
      return {
        ...s,
        marks: a.marks,
        rail: clearRail ? undefined : s.rail,
        applied: clearSpeed ? undefined : s.applied,
        saved: false,
        outside: false,
      }
    }
    case 'setInterval': {
      const clearRail = s.rail && a.interval.firstContactFrame !== s.interval.firstContactFrame
      return {
        ...s,
        interval: a.interval,
        rail: clearRail ? undefined : s.rail,
        saved: clearRail ? false : s.saved,
      }
    }
    case 'setRailDraft':
      return { ...s, railDraft: a.draft }
    case 'lockRail':
      return { ...s, rail: a.rail, saved: false }
    case 'changeSpeed':
      return { ...s, rail: undefined, applied: a.applied, saved: false }
    case 'setRadius':
      return { ...s, radius: a.radius, applied: undefined, rail: undefined, saved: false }
    case 'setOutside':
      return { ...s, outside: a.outside }
    case 'setReviewing':
      return { ...s, reviewing: a.reviewing }
    case 'finishReview':
      return {
        ...s,
        receipt: a.receipt,
        reviewing: false,
        phase: 'results',
        tool: undefined,
        check: [],
        outside: false,
      }
    case 'receiptRemoved':
      return { ...s, receipt: undefined, plan: analysisOnly }
    case 'markSaved':
      return { ...s, saved: true }
  }
}

export function useVideoWorkspace(
  file: File | null,
  initial: Setup,
  railExample: boolean,
  dirty: (value: boolean) => void,
  top: () => void,
) {
  const player = useTransport(file, railExample)
  const [state, dispatch] = useReducer(reducer, undefined, () =>
    initState(file, initial, railExample),
  )
  const measuring = state.plan.purpose !== 'analysis'
  const clip = useClipCheck(file, measuring)
  const effective = useMemo(
    () => (state.applied ? { ...state.setup, speed: state.applied.speed } : state.setup),
    [state.setup, state.applied],
  )
  const restAfter = state.rail?.frames[3] ?? state.applied?.evidence.endFrame ?? state.origin
  const firstContact = state.rail ? undefined : state.applied?.evidence.firstContactFrame
  const fitEnd = state.applied && state.applied.evidence.endFrame / player.fps
  const projection = useMemo(() => calibrate(state.corners), [state.corners])
  const start = state.origin / player.fps
  const time = player.frame / player.fps
  const end = cutTime(state.marks)
  const rest = useMemo(
    () =>
      measuring
        ? checkRest(state.marks, restAfter, player.fps, state.radius, firstContact)
        : undefined,
    [measuring, state.marks, restAfter, player.fps, state.radius, firstContact],
  )
  const shot = useMemo(
    () => (state.phase === 'results' ? practice(effective) : undefined),
    [state.phase, effective],
  )
  const railComparison = useMemo(
    () => (state.rail && shot ? compareRail(state.rail, shot, player.fps) : undefined),
    [state.rail, shot, player.fps],
  )
  const result = useMemo(
    () => shot && compareVideo(shot, start, state.marks, state.prediction, state.radius, fitEnd),
    [shot, start, state.marks, state.prediction, state.radius, fitEnd],
  )
  const paused = !player.playing && !player.seeking && player.ready
  const canMark = paused && time >= start && time < end
  const canReview = state.marks.some((m) => 'position' in m && m.time < end)
  const drawing = state.prediction.length > 1
  const marking = state.phase === 'track' && canMark && !state.reviewing
  const selecting = state.phase === 'calibrate' && (state.corners.length < 4 || !!state.tool)
  const interactive = paused && (selecting || state.phase === 'predict' || marking)

  function changePhase(phase: Step, origin?: number) {
    dispatch({ type: 'setPhase', phase, origin })
    top()
  }

  function updateMarks(rows: Mark[], changedTime = time) {
    dirty(!!rows.length || !!state.prediction.length)
    dispatch({ type: 'setMarks', marks: rows, changedTime, fps: player.fps })
  }

  function editPath(path: Point[]) {
    dirty(!!path.length)
    dispatch({ type: 'setPrediction', prediction: path })
  }

  function onStagePoint(image: Point) {
    if (!projection) {
      if (state.corners.length < 4)
        dispatch({ type: 'setCorners', corners: [...state.corners, image] })
      return
    }
    const world = projection.toWorld(image)
    if (!world || !onTable(world)) {
      dispatch({ type: 'setOutside', outside: true })
      return
    }
    if (state.phase === 'calibrate') {
      if (state.tool === 'check')
        dispatch({
          type: 'setCheck',
          check: state.check.length === 2 ? [world] : [...state.check, world],
        })
      if (state.tool === 'cue' || state.tool === 'object')
        dispatch({ type: 'setSetup', setup: { ...state.setup, [state.tool]: world } })
      if (state.tool === 'aim') {
        const direction = sub(world, state.setup.cue)
        if (norm(direction) > 0.001)
          dispatch({
            type: 'setSetup',
            setup: { ...state.setup, angle: Math.atan2(direction.x, direction.y) },
          })
      }
    } else if (state.phase === 'predict') {
      dirty(true)
      dispatch({ type: 'appendPrediction', world })
    } else if (state.phase === 'track' && canMark) {
      updateMarks(putMark(state.marks, { time, position: world }))
    }
  }

  return {
    player,
    state,
    dispatch,
    measuring,
    clip,
    effective,
    projection,
    start,
    time,
    end,
    rest,
    shot,
    railComparison,
    result,
    paused,
    canMark,
    canReview,
    drawing,
    interactive,
    changePhase,
    updateMarks,
    editPath,
    onStagePoint,
  }
}

export type VideoWorkspaceModel = ReturnType<typeof useVideoWorkspace>
