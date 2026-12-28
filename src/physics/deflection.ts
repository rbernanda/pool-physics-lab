import { R, add, ball, defaults, maxTip, norm, scale, sub, vec, type Point } from './model'
import { cloth, slip } from './forces'

/** Separate, collision-free teaching model. All distances in meters.
 * Aim is +Y. Tip is in ball radii, elevation in degrees, speed in m/s. */
export type Stroke = {
  tip: number
  elevation: number
  pivot: number
  speed: number
  slide: number
}

export const deflectionVersion = 'deflection-1'
// Dime profile, curvature radius in m. Alciatore TP B.1, p. 1.
const tipRadius = 0.0089535
export const defaultStroke: Stroke = {
  tip: 0.35,
  elevation: 5,
  pivot: 0.35,
  speed: 2,
  slide: defaults.slide,
}
export const strokeBounds = {
  tip: [-maxTip, maxTip],
  elevation: [0, 12],
  pivot: [0.2, 0.6],
  speed: [0.5, 4],
  slide: [0.1, 0.35],
} as const

export type Offset = { x: number; straight: number; bend: number; time: number }

/** Where the ball center ends a constant-acceleration phase. */
function end(p: Point, start: Point, finish: Point, seconds: number) {
  return add(p, add(start, finish), seconds / 2)
}

/** Time at a forward plane for a monotone segment. The rationalized quadratic
 * stays stable close to the start. Clamp roundoff at the stopping point. */
function elapsed(distance: number, forward: number, acceleration: number) {
  return (
    (2 * distance) / (forward + Math.sqrt(Math.max(0, forward ** 2 + 2 * acceleration * distance)))
  )
}

/** Estimate the center path from squirt at launch through slide and roll.
 * Squirt uses an assumed natural pivot length. At zero vertical tip offset
 * the elevated cue's impulse tilts the spin axis toward +Y for a right hit.
 * Vertical translation is constrained at the cloth. See docs/physics.md. */
export function deflect(stroke: Stroke) {
  for (const key of Object.keys(strokeBounds) as (keyof Stroke)[]) {
    const [lo, hi] = strokeBounds[key]
    if (!Number.isFinite(stroke[key]) || stroke[key] < lo || stroke[key] > hi)
      throw new RangeError('Invalid stroke ' + key)
  }

  const { tip, elevation, pivot, speed, slide } = stroke
  const alpha = (elevation * Math.PI) / 180
  // TP B.1 eq. 2, inverted for contact offset b = tip * R. The natural
  // pivot cancels deflection, so the launch angle has the opposite sign.
  const angle = tip === 0 ? 0 : -Math.asin((tip * (R + tipRadius)) / (pivot + R))
  const slope = Math.tan(angle)
  const forward = speed / Math.hypot(1, slope)
  const velocity = vec(slope * forward, forward)
  // r × impulse, including the squirt impulse at the back of the sphere.
  const rear = Math.sqrt(1 - tip ** 2) * Math.cos(alpha)
  const spin = (2.5 * forward * (tip + rear * slope)) / R
  const launch = ball(vec(), velocity, spin)
  launch.w.y = spin * Math.tan(alpha)

  // Reuse the main solver's slip and transition. With no impacts, sliding
  // acceleration has a fixed direction and the rolling leg is straight.
  const slideTime = norm(slip(launch)) / (3.5 * defaults.gravity * slide)
  const rolling = { ...launch, w: { ...launch.w } }
  cloth(rolling, slideTime, { ...defaults, slide })
  const slideAcceleration = scale(sub(rolling.v, velocity), 1 / slideTime)
  const roll = end(launch.p, velocity, rolling.v, slideTime)
  const rollTime = norm(rolling.v) / (defaults.gravity * defaults.rolling)
  const stop = end(roll, rolling.v, vec(), rollTime)

  /** Compare with the launch ray at the same forward distance, never at
   * equal time. There is no result past the stopping point. */
  function at(distance: number): Offset | undefined {
    if (!Number.isFinite(distance) || distance < 0 || distance > stop.y) return
    let time: number, x: number
    if (distance <= roll.y) {
      time = elapsed(distance, forward, slideAcceleration.y)
      x = velocity.x * time + 0.5 * slideAcceleration.x * time ** 2
    } else {
      const remaining = distance - roll.y
      time = slideTime + elapsed(remaining, rolling.v.y, -rolling.v.y / rollTime)
      x = roll.x + (remaining * rolling.v.x) / rolling.v.y
    }
    const straight = slope * distance
    // With a level cue there is no transverse slip relative to the ray.
    if (launch.w.y === 0) x = straight
    return { x, straight, bend: x - straight, time }
  }
  return { launch, angle, roll, stop, at }
}

export type Deflection = ReturnType<typeof deflect>
