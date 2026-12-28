import { L, W, defaults, vec, type Point, type Result } from '@/physics/model'
import { record } from './inputs'
import { frameAt, sample } from './playback'
import type { Setup } from './practice'

/** Absolute clip seconds and cue centers in table meters. */
export type Mark =
  { time: number; position: Point } | { time: number; gap: 'occluded' | 'missing' | 'cut' }

export const frameRates = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60, 100, 120, 240]

export const nominal = (fps: number) =>
  [23.976, 29.97, 59.94].includes(fps) ? (Math.round(fps) * 1000) / 1001 : fps

export function isVideoFps(value: unknown): value is number {
  return frameRates.some((rate) => nominal(rate) === value)
}

// Recognize bundled synthetic examples even when picked as local files.
const exampleClips = new Set([
  '397d00418bfa08ed03fc06d173a9a741d78281a4e0cb91c4de2f6de66c94a32b',
  'd046408660471cde5271e6b12375a7359799d77841eec16a115cf64317a59876',
  '02f9fcc43c3cf2277af4455b2ea6aa73b65df45986d6c37393cea4a15fbe501c',
  '92eeca89094fac95a89216b0ec4fd37c678c8575e26ed3dc7a3beec175ea733f',
])

export function isClipId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) && !exampleClips.has(value)
}

/** A measured center can lie inside the rail margin due to marking uncertainty. */
export function onCloth(value: unknown): value is Point {
  if (!record(value)) return false
  const { x, y } = value
  return typeof x === 'number' && x >= 0 && x <= W && typeof y === 'number' && y >= 0 && y <= L
}

export function readClothPoint(value: unknown): Point | undefined {
  return onCloth(value) ? vec(value.x, value.y) : undefined
}

/** Include the boundary, allowing roundoff from subtracting table coordinates. */
export function withinUncertainty(distanceCm: number, uncertaintyCm: number) {
  return distanceCm <= uncertaintyCm + Number.EPSILON * L * 100
}

const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y

export function sameSetup(x: Setup, y: Setup): boolean {
  return (
    x.angle === y.angle &&
    x.slide === y.slide &&
    x.speed === y.speed &&
    samePoint(x.cue, y.cue) &&
    samePoint(x.object, y.object) &&
    samePoint(x.tip, y.tip)
  )
}

/** The fitted interval includes both reviewed endpoints in absolute clip time. */
export function inSpeedFit(time: number, start: number, end?: number) {
  return end !== undefined && Number.isFinite(end) && start <= time && time <= end
}

/** Elapsed solver time in seconds, using playback bracketing and post-contact selection. */
export function videoCenter(shot: Result, elapsed: number): Point | undefined {
  const last = shot.frames.at(-1)
  if (!last || !Number.isFinite(elapsed) || elapsed < shot.frames[0].time) return
  if (shot.status !== 'rest' && elapsed > last.time + defaults.epsilon) return
  const next = shot.frames[frameAt(shot, elapsed) + 1]
  const time = next && next.time - elapsed <= defaults.epsilon ? next.time : elapsed
  const { cue } = sample(shot, time)
  if (!cue.gone) return cue.p
}
