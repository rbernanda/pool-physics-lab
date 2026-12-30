import { ball, energy, vec, type Ball, type Point, type Rail } from './model'

export const multiModelVersion = 'planar-2'
export type BallId = string
export type MultiBall = Ball & { id: BallId }
export type MultiFrame = { time: number; balls: MultiBall[] }

export type MultiBallContact = {
  kind: 'ball'
  a: BallId
  b: BallId
  normal: Point
  before: MultiFrame
  after: MultiFrame
}

export type MultiRailContact = {
  kind: 'rail' | 'pocket'
  id: BallId
  rail: Rail
  normal: Point
  before: MultiFrame
  after: MultiFrame
}

export type MultiContact = MultiBallContact | MultiRailContact

export type MultiResult = {
  frames: MultiFrame[]
  events: MultiContact[]
  duration: number
  status: 'rest' | 'timeout' | 'interrupted'
}

export function multiBall(id: BallId, p: Point, v = vec(), z = 0): MultiBall {
  return { id, ...ball(p, v, z) }
}

export function withBallId(id: BallId, state: Ball): MultiBall {
  return { id, p: { ...state.p }, v: { ...state.v }, w: { ...state.w }, gone: state.gone }
}

export function ballById(frame: MultiFrame, id: BallId): MultiBall | undefined {
  return frame.balls.find((b) => b.id === id)
}

export function totalEnergy(frame: MultiFrame): number {
  let sum = 0
  for (const b of frame.balls) {
    if (!b.gone) sum += energy(b)
  }
  return sum
}
