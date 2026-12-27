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
export type Side = 'left' | 'right'
export type Layout = { index: number; mirror: boolean; side: Side }
export const initial: Layout = { index: 0, mirror: false, side: 'right' }
export function positions({ index, mirror }: Layout) {
  const [a, f] = pairs[index]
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
export function guided(layout: Layout, speed = 3.3, spin = 55): Result {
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
export function validate(r: Result, layout: Layout): string | undefined {
  const [first, second] = contacts(r)
  const long: Rail = layout.mirror ? 'left' : 'right'
  const farFirst = layout.index === 5
  if (r.status !== 'rest') return 'Simulasi belum tuntas.'
  if (!r.events.some((e) => e.kind === 'ball')) return 'Bola putih tidak mengenai bola sasaran.'
  if (r.events.some((e) => e.kind === 'pocket' && e.id === 'cue'))
    return 'Scratch — bola putih masuk lubang.'
  const pot = r.events.find((e) => e.kind === 'pocket' && e.id === 'object')
  if (
    !pot ||
    norm(sub(pot.before.object.p, positions(layout).target)) >
      Math.hypot(defaults.cornerMouth, R) + defaults.epsilon
  )
    return 'Bola sasaran tidak masuk lubang tujuan.'
  if (!second) return 'Bola berhenti sebelum rail kedua.'
  if (first.rail !== (farFirst ? 'far' : long) || second.rail !== (farFirst ? long : 'far'))
    return 'Urutan rail berbeda dari rencana.'
}
