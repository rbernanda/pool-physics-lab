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
import { grade } from '@/features/prediction/scoring'
import { loadAttempts, recordAttempt, type Attempt } from '@/features/prediction/progress'
import { readShotLink } from '@/features/sharing/sharing'

export type { Drill }
type Phase = 'ready' | 'playing' | 'paused' | 'done'
type State = {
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
const opening = guided(initial)
export const useLab = create<State>(() => ({
  ...ready,
  layout: initial,
  shot: opening,
  error: validate(opening, initial),
  guess: 2,
  attempts: loadAttempts(),
  speed: clock.speed,
  history: [],
}))
const set = useLab.setState,
  get = useLab.getState
function resetTime() {
  clock.end = 0
  clock.seek(0)
}
export function setGuess(value: number) {
  if (get().phase === 'ready' && !get().drill)
    set({ guess: Math.round(Math.max(0, Math.min(rangeFor(get().layout), value)) * 10) / 10 })
}
export function changeLayout(layout: Layout) {
  const shot = guided(layout)
  resetTime()
  changeSpeed(0.5)
  set({
    ...ready,
    layout,
    shot,
    guess: rangeFor(layout) / 2,
    baseline: undefined,
    drill: layout.index === 5 ? 'far' : undefined,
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
  set({ ...ready, setup, drill, zone, guide, history: [], baseline: undefined })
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
  if (fresh && window.matchMedia('(prefers-reduced-motion: reduce)').matches) finish()
}
export function play() {
  const { shot, setup, phase, error, debug } = get()
  if (error) return
  if (debug) {
    if (phase === 'done') clock.seek(0)
    set({ phase: 'playing' })
    return
  }
  start(
    phase === 'ready' && setup ? (get().guide?.shot ?? practice(setup)) : shot,
    phase === 'ready',
  )
}
export function finish() {
  const { shot, layout, guess, revealed, attempts, baseline, drill, debug } = get()
  if (debug) return seekFrame(shot.frames.length - 1)
  clock.seek(clock.end)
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
  if (get().debug) return seekFrame(frameAt(get().shot, clock.time))
  set({ phase: 'paused' })
}

/** Inspect the original trajectory, including the part beyond a guided lesson. */
export function openDebug() {
  const { shot, revealed, debug, inspect, speed } = get()
  if (!revealed || debug) return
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
  const { shot, debug } = get()
  if (!debug || !Number.isInteger(index) || !shot.frames[index]) return
  clock.seek(shot.frames[index].time)
  set({
    debug: { ...debug, index },
    phase: index === shot.frames.length - 1 ? 'done' : 'paused',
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
  const { layout, shot, revealed, setup, debug } = get()
  if (!revealed || debug) return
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
