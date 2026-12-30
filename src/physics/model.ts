export const R = 0.028575,
  W = 1.27,
  L = 2.54,
  mass = 0.17,
  inertia = (2 * mass * R * R) / 5
export const modelVersion = 'planar-1'
export const defaults = {
  tableWidth: W,
  tableLength: L,
  gravity: 9.81,
  slide: 0.2,
  rolling: 0.014,
  sideDecay: 7,
  railBounce: 0.82,
  railGrip: 0.18,
  ballBounce: 0.95,
  ballGrip: 0.05,
  cornerMouth: 0.072,
  sideMouth: 0.057,
  step: 1 / 480,
  limit: 36,
  stallLimit: 8,
  epsilon: 1e-9,
  samplePeriod: 1 / 90,
}
export type Model = typeof defaults
export type Point = { x: number; y: number }
export const vec = (x = 0, y = 0): Point => ({ x, y })
export const add = (a: Point, b: Point, k = 1) => vec(a.x + k * b.x, a.y + k * b.y)
export const sub = (a: Point, b: Point) => add(a, b, -1)
export const scale = (a: Point, k: number) => vec(a.x * k, a.y * k)
export const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y
export const norm = (a: Point) => Math.hypot(a.x, a.y)
export const unit = (a: Point) => scale(a, 1 / (norm(a) || 1))
export const perp = (a: Point) => vec(-a.y, a.x)
export type Ball = { p: Point; v: Point; w: Point & { z: number }; gone: boolean }
export function ball(p: Point, v = vec(), z = 0): Ball {
  return { p, v, w: { x: 0, y: 0, z }, gone: false }
}
export function energy(b: Ball) {
  return (mass * dot(b.v, b.v) + inertia * (dot(b.w, b.w) + b.w.z ** 2)) / 2
}
export const normals = { left: vec(1, 0), right: vec(-1, 0), near: vec(0, 1), far: vec(0, -1) }
export type Rail = keyof typeof normals
export type Id = 'cue' | 'object'
export type Frame = { time: number; cue: Ball; object: Ball }
export type Contact = {
  kind: 'ball' | 'rail' | 'pocket'
  id: Id
  rail?: Rail
  normal: Point
  before: Frame
  after: Frame
}
export type Result = {
  frames: Frame[]
  events: Contact[]
  duration: number
  status: 'rest' | 'timeout' | 'interrupted'
}
export const maxTip = 0.5,
  neutralSpeed = 0.01
/** Offsets in radii, x to shooter's right and y above center. */
export function launch(p: Point, angle: number, speed: number, tip: Point) {
  const d = vec(Math.sin(angle), Math.cos(angle))
  const k = ((2.5 * speed) / R) * Math.min(1, maxTip / (norm(tip) || 1))
  const b = ball(p, scale(d, speed), k * tip.x)
  b.w = { ...scale(perp(d), k * tip.y), z: b.w.z }
  return b
}
