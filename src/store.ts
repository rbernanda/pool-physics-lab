import { create } from 'zustand'
import { modelVersion, type Result } from './physics/model'
import { contacts, guided, initial, validate, type ValidationError, type Layout } from './scenarios'
import { flip, grade } from './scoring'
import { loadAttempts, recordAttempt, type Attempt } from './progress'
import { clock, lessonEnd } from './playback'
import { freeStart, straight, practice, opposite, legal, type Setup } from './practice'

type Phase = 'ready' | 'playing' | 'paused' | 'done'
export type Drill = 'cut' | 'draw' | 'stop' | 'follow' | 'far'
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
  drill?: Drill
  setup?: Setup
  history: Setup[]
}
const ready = { phase: 'ready', revealed: false, inspect: undefined, error: undefined } as const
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
    set({ guess: Math.round(Math.max(0, Math.min(4, value)) * 10) / 10 })
}
export function changeLayout(layout: Layout) {
  const shot = guided(layout)
  resetTime()
  changeSpeed(0.5)
  set({
    ...ready,
    layout,
    shot,
    guess: 2,
    baseline: undefined,
    drill: layout.index === 5 ? 'far' : undefined,
    setup: undefined,
    history: [],
    error: validate(shot, layout),
  })
}
export function nextLayout() {
  const { layout: l } = get()
  const mirror = !l.mirror
  changeLayout({
    index: mirror ? l.index : (l.index + 1) % 5,
    mirror,
    side: mirror ? 'left' : 'right',
  })
}
export function selectDrill(drill: Drill) {
  if (drill === 'far') return changeLayout({ ...initial, index: 5 })
  const setup = drill === 'cut' ? freeStart() : straight(drill)
  resetTime()
  changeSpeed(1)
  set({ ...ready, setup, drill, history: [], baseline: undefined })
}
export function edit(patch: Partial<Setup>, start = true) {
  const { phase, setup, history, baseline } = get()
  if (!setup || phase !== 'ready') return false
  const next = { ...setup, ...patch }
  if (!legal(next)) return false
  set({
    setup: next,
    history: start ? [...history.slice(-59), setup] : history,
    baseline: patch.cue || patch.object ? undefined : baseline,
  })
  return true
}
export function undo() {
  const { history, setup, baseline } = get()
  const last = history.at(-1)
  if (!last) return
  set({
    setup: last,
    history: history.slice(0, -1),
    baseline: last.cue === setup?.cue && last.object === setup.object ? baseline : undefined,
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
  clock.end = get().setup ? shot.duration : lessonEnd(shot)
  if (fresh || clock.time >= clock.end) clock.seek(0)
  set({ shot, phase: 'playing', inspect: undefined })
  if (fresh && window.matchMedia('(prefers-reduced-motion: reduce)').matches) finish()
}
export function play() {
  const { shot, setup, phase, error } = get()
  if (error) return
  start(phase === 'ready' && setup ? practice(setup) : shot, phase === 'ready')
}
export function finish() {
  const { shot, layout, guess, revealed, attempts, baseline, drill } = get()
  clock.seek(clock.end)
  const g = !drill && !revealed && !baseline ? grade(shot, layout, guess) : undefined
  const updated =
    g?.result !== undefined
      ? recordAttempt(attempts, {
          schemaVersion: 1,
          id: Date.now() + '-' + attempts.length,
          scenarioId: layout.index + '-' + (layout.mirror ? 'R' : 'L'),
          modelVersion,
          spin: layout.side,
          guess,
          result: g.result,
          timestamp: Date.now(),
        })
      : attempts
  const first = drill && drill !== 'far' ? shot.events[0] : contacts(shot)[0]
  set({
    phase: 'done',
    revealed: true,
    attempts: updated,
    inspect: first ? shot.events.indexOf(first) : undefined,
  })
}
export function pause() {
  set({ phase: 'paused' })
}
export function scrub(t: number, inspect?: number) {
  clock.seek(t)
  if (clock.time === clock.end) {
    finish()
    if (inspect !== undefined) set({ inspect })
  } else set({ phase: 'paused', inspect })
}
export function compare() {
  const { layout, shot, revealed, setup, history } = get()
  if (!revealed) return
  if (setup) {
    const other = opposite(setup)
    set({ setup: other, baseline: shot, history: [...history.slice(-59), setup] })
    return start(practice(other), true)
  }
  const other: Layout = { ...layout, side: flip(layout.side) }
  const result = guided(other)
  const error = validate(result, other)
  if (error) {
    set({ error })
    return
  }
  set({ layout: other, baseline: shot })
  start(result, true)
}
