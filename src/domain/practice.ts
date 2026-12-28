import {
  L,
  R,
  W,
  add,
  ball,
  defaults,
  launch,
  maxTip,
  norm,
  scale,
  sub,
  vec,
  type Point,
  type Result,
} from '@/physics/model'
import { simulate } from '@/physics/simulate'
import { initial, positions } from './scenarios'

export type FreeDrill = 'cut' | 'draw' | 'stop' | 'follow'
export type Drill = FreeDrill | 'far'
export type Setup = {
  cue: Point
  object: Point
  /** Clockwise radians from the positive y axis. */
  angle: number
  speed: number
  tip: Point
  slide: number
}

export function tipPoint(p: Point): Point {
  const distance = norm(p)
  if (!Number.isFinite(distance)) return vec()
  return distance > maxTip ? scale(p, maxTip / distance) : p
}

/** Keep centers off the jaws as well as inside the cushion contact planes. */
function playable({ x, y }: Point) {
  const dx = Math.min(x, W - x)
  const dy = Math.min(y, L - y)
  return (
    dx >= R &&
    dy >= R &&
    (dx > defaults.cornerMouth || dy > defaults.cornerMouth) &&
    (dx > defaults.sideMouth || Math.abs(y - L / 2) > defaults.sideMouth)
  )
}

export function legal(s: Setup): boolean {
  return (
    playable(s.cue) &&
    playable(s.object) &&
    norm(sub(s.cue, s.object)) >= 2 * R - defaults.epsilon &&
    Number.isFinite(s.angle) &&
    Number.isFinite(s.speed) &&
    s.speed > 0 &&
    s.slide > 0 &&
    s.slide <= 1 &&
    norm(s.tip) <= maxTip + defaults.epsilon
  )
}

export function opposite(s: Setup): Setup {
  return { ...s, tip: vec(-s.tip.x, s.tip.y) }
}

export function practice(s: Setup): Result {
  if (!legal(s)) throw new RangeError('Invalid shot setup')
  return simulate(launch(s.cue, s.angle, s.speed, s.tip), ball(s.object), { slide: s.slide })
}

/** While sliding, a speed loss Δv adds 5Δv/2R to forward spin. Aim for
 * zero forward spin at contact, or a little draw on the stop shot to
 * cancel the cue's residual normal speed (1-e)v/2 after a full hit.
 * The continuous estimate differs from the drift-kick solver by one substep at most. */
function lowTip(speed: number, distance: number, stop: boolean) {
  const entry = Math.sqrt(speed ** 2 - 2 * defaults.slide * defaults.gravity * distance)
  const residual = stop ? ((1 - defaults.ballBounce) * entry) / 2 : 0
  return -(speed - entry + residual) / speed
}

export function freeStart(): Setup {
  const { cue, object, impact } = positions(initial)
  const speed = 2.8
  return {
    cue,
    object,
    angle: 0,
    speed,
    tip: vec(0.21, lowTip(speed, norm(sub(impact, cue)), false)),
    slide: defaults.slide,
  }
}

export function straight(kind: 'draw' | 'stop' | 'follow'): Setup {
  // Aim directly into the corner to prevent an object-ball rebound
  // obscuring the effect of backspin or forward roll.
  const cue = vec(W - 0.85, L - 0.85)
  const gap = 0.36
  const speed = 2.1
  const heights = { draw: -0.4, stop: lowTip(speed, gap, true), follow: 0.08 }
  return {
    cue,
    object: add(cue, vec(Math.SQRT1_2, Math.SQRT1_2), gap + 2 * R),
    angle: Math.PI / 4,
    speed,
    tip: vec(0, heights[kind]),
    slide: defaults.slide,
  }
}
