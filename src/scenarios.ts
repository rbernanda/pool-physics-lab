import { W, L, R, defaults, ball, vec, sub, norm, type Result, type Rail } from './physics/model'
import { simulate } from './physics/simulate'
export const pairs = [
  [0.93, 0.629],
  [1, 0.61],
  [0.89, 0.63],
  [1.14, 0.699],
  [0.8, 0.515],
  [0.93, 0.31],
] as const
// Each row gives a cut slope and horizontal fraction, never a predicted answer.
export const threeRailPairs = [
  pairs[0],
  pairs[1],
  [1.4, 0.829],
  [1.55, 0.846],
  [1.7, 0.91],
] as const
export type RailCount = 2 | 3
export type Side = 'left' | 'right'
export type Layout = { index: number; mirror: boolean; side: Side; railCount?: RailCount }
export const initial: Layout = { index: 0, mirror: false, side: 'right' }
export const rangeFor = (layout: Layout) => (layout.railCount === 3 ? 8 : 4)
export const targetSide = (layout: Layout): Side => (layout.mirror ? 'right' : 'left')
export function positions({ index, mirror, railCount }: Layout) {
  const [a, f] = railCount === 3 ? threeRailPairs[index] : pairs[index]
  const point = (x: number, y: number) => vec(mirror ? W - x : x, y)
  const d = (2 * R) / Math.hypot(a, 1)
  return {
    cue: point(f * W, L - 0.857 * W),
    impact: point(f * W, L - (f / a) * W),
    object: point(f * W - a * d, L - (f / a) * W + d),
    target: point(0, L),
  }
}
export const guidedModel = { ballBounce: 1, ballGrip: 0 }
export function guided(
  layout: Layout,
  speed = layout.railCount === 3 ? 4.5 : 3.3,
  spin = layout.railCount === 3 ? 100 : 55,
): Result {
  const { cue, impact, object } = positions(layout)
  const c = ball(impact, vec(0, speed), spin * (layout.side === 'right' ? 1 : -1))
  const result = simulate(c, ball(object), guidedModel)
  // The approach is illustrative. Start the solver at contact, preserving stun.
  const lead = norm(sub(impact, cue)) / speed
  // Contact snapshots are shared between events and frames.
  for (const frame of result.frames) frame.time += lead
  result.duration += lead
  result.frames.unshift({ time: 0, cue: { ...c, p: cue }, object: ball(object) })
  return result
}
export function contacts(r: Result) {
  const hit = r.events.findIndex((e) => e.kind === 'ball')
  if (hit < 0) return []
  const rails = r.events.slice(hit + 1).filter((e) => e.kind === 'rail' && e.id === 'cue')
  return rails.filter(
    (e, i) =>
      i === 0 ||
      e.rail !== rails[i - 1].rail ||
      e.before.time - rails[i - 1].before.time > defaults.epsilon,
  )
}
export type ValidationError =
  'unfinished' | 'miss' | 'scratch' | 'wrongPocket' | 'stopped' | 'shortOfThird' | 'wrongRails'
export function validate(r: Result, layout: Layout): ValidationError | undefined {
  const [first, second, third] = contacts(r)
  const long: Rail = layout.mirror ? 'left' : 'right'
  const farFirst = layout.index === 5
  if (r.status !== 'rest') return 'unfinished'
  if (!r.events.some((e) => e.kind === 'ball')) return 'miss'
  if (r.events.some((e) => e.kind === 'pocket' && e.id === 'cue')) return 'scratch'
  const pot = r.events.find((e) => e.kind === 'pocket' && e.id === 'object')
  if (
    !pot ||
    norm(sub(pot.before.object.p, positions(layout).target)) >
      Math.hypot(defaults.cornerMouth, R) + defaults.epsilon
  )
    return 'wrongPocket'
  if (!second) return 'stopped'
  if (first.rail !== (farFirst ? 'far' : long) || second.rail !== (farFirst ? long : 'far'))
    return 'wrongRails'
  if (layout.railCount === 3) {
    if (!third) return 'shortOfThird'
    if (third.rail !== targetSide(layout)) return 'wrongRails'
  }
}
