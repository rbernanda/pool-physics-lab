import { expect, it } from 'vitest'
import { ball, defaults, launch, norm, sub, vec } from '@/physics/model'
import { simulate } from '@/physics/simulate'
import { straight } from '@/domain/practice'
import { frameRates, nominal } from '@/features/video/frames'
import { maxSpeedSeconds, speedMath } from '@/features/video/speed-math'

const setup = straight('stop')
const { gravity: g, step: h, rolling } = defaults

it('separates constant motion from the cloth fit and varies one source of error at a time', () => {
  const measured = speedMath(0.2, 3, 30, 1, setup)!
  expect(measured.duration).toBe(0.1)
  expect(measured.average).toBe(2)
  // Two 1 cm marking errors on a 20 cm chord. Two half-frame timing errors.
  expect(measured.position[0]).toBeCloseTo(1.8, 12)
  expect(measured.position[1]).toBeCloseTo(2.2, 12)
  expect(measured.timing).toEqual([1.5, 3])
  expect(measured.launch).toBeGreaterThan(measured.average)
  const longer = speedMath(0.4, 6, 30, 1, setup)!
  expect(longer.average).toBe(measured.average)
  for (const source of ['timing', 'position'] as const) {
    expect(longer[source][0]).toBeGreaterThan(measured[source][0])
    expect(longer[source][1]).toBeLessThan(measured[source][1])
  }
})

it.each([
  { label: 'sliding draw', tip: -0.4, speed: 2.1, acceleration: -g * setup.slide },
  { label: 'pure roll', tip: 0.4, speed: 1.6, acceleration: -g * rolling },
  { label: 'overspin', tip: 0.5, speed: 4, acceleration: g * setup.slide },
])(
  'recovers $label launch from an independent constant-acceleration calculation',
  ({ tip, speed, acceleration }) => {
    // For a full number of drift steps the engine sums the arithmetic progression
    // V, V + ah, ... V + a(T-h). These three shots stay in one regime for 0.1 s.
    const time = 0.1
    const d = time * (speed + (acceleration * (time - h)) / 2)
    const observed = speedMath(d, 3, 30, 0.5, { ...setup, tip: vec(0, tip) })!
    expect(observed.launch).toBeCloseTo(speed, 11)
    expect(Math.sign(observed.average - observed.launch!)).toBe(Math.sign(acceleration))
    // This is a continuous reference, so account for the half-step offset.
    const continuous = time * (speed + (acceleration * time) / 2)
    expect(Math.abs(d - continuous)).toBeCloseTo(Math.abs((acceleration * time * h) / 2), 12)
  },
)

it('matches a closed-form slide-to-roll transition inside the interval', () => {
  // A center strike with initial slip V takes V/(3.5 μg) to roll.
  // Choosing an exact multiple of h also makes the discrete sums exact.
  const tSlide = 32 * h,
    tRoll = 64 * h
  const a = g * setup.slide
  const speed = 3.5 * a * tSlide
  const slid = tSlide * (speed - (a * (tSlide - h)) / 2)
  const rolled = tRoll * (speed - a * tSlide - (g * rolling * (tRoll - h)) / 2)
  const result = speedMath(slid + rolled, 6, 30, 0.1, { ...setup, tip: vec() })!
  expect(result.launch).toBeCloseTo(speed, 11)
})

it('returns the launch used by the full solver over arbitrary headings and partial steps', () => {
  const start = vec(0.635, 1.27)
  for (const rate of frameRates) {
    const fps = nominal(rate),
      count = Math.floor(fps * maxSpeedSeconds)
    const input = { ...setup, tip: vec(0.2, 0.18), slide: 0.31 }
    const speed = 1.24
    const shot = simulate(launch(start, 1.17, speed, input.tip), ball(vec(0.12, 0.4)), {
      limit: count / fps,
      slide: input.slide,
    })
    expect(shot.events).toHaveLength(0)
    const distance = norm(sub(shot.frames.at(-1)!.cue.p, start))
    const result = speedMath(distance, count, fps, 0.1, input)!
    expect(result.launch).toBeCloseTo(speed, 10)
    expect(speedMath(distance, count + 1, fps, 0.1, input)).toBeUndefined()
  }
})

it('captures a one-frame mistiming in the average-speed range, but a wrong FPS biases the fit', () => {
  const early = speedMath(0.2, 2, 30, 0.5, setup)!
  const right = speedMath(0.2, 3, 30, 0.5, setup)!
  const late = speedMath(0.2, 4, 30, 0.5, setup)!
  expect(early.timing[0]).toBe(right.average)
  expect(late.timing[1]).toBe(right.average)
  expect(early.launch).toBeGreaterThan(right.launch!)
  expect(late.launch).toBeLessThan(right.launch!)
  const wrong = speedMath(0.2, 3, 60, 0.5, setup)!
  expect(wrong.average).toBe(2 * right.average)
  expect(wrong.timing[0]).toBeGreaterThan(right.average)
})

it('returns exact setup limits and never clamps a physically incompatible distance', () => {
  const rollingShot = { ...setup, tip: vec(0, 0.4) }
  for (const speed of [0.2, 5]) {
    const d = 0.1 * (speed - (g * rolling * (0.1 - h)) / 2)
    expect(speedMath(d, 3, 30, 0.1, rollingShot)?.launch).toBe(speed)
    const outside = d + (speed === 5 ? 1e-6 : -1e-6)
    const result = speedMath(outside, 3, 30, 0.1, rollingShot)!
    expect(result.launch).toBeUndefined()
    expect(result.average).toBe(outside / 0.1)
  }
})

it('keeps the observed average but suppresses a fit when endpoint uncertainty regions touch or overlap', () => {
  for (const distance of [0, 0.03, 0.04]) {
    const result = speedMath(distance, 3, 30, 2, setup)!
    expect(result.launch).toBeUndefined()
    expect(result.position[0]).toBe(0)
    expect(result.average).toBe(distance / 0.1)
  }
  expect(speedMath(0.041, 3, 30, 2, setup)?.launch).toBeDefined()
})

it('is deterministic, leaves the setup unchanged and ignores the current speed, sidespin and aim', () => {
  const original = structuredClone(setup)
  const result = speedMath(0.2, 3, 30, 1, setup)
  expect(speedMath(0.2, 3, 30, 1, setup)).toStrictEqual(result)
  expect(
    speedMath(0.2, 3, 30, 1, { ...setup, speed: 0.25, angle: 1.9, tip: { ...setup.tip, x: 0.15 } }),
  ).toStrictEqual(result)
  expect(setup).toStrictEqual(original)
})

it('requires finite displacement, intact frame intervals, nominal FPS and valid model inputs', () => {
  for (const distance of [NaN, -0.1, Infinity, Number.MAX_VALUE])
    expect(speedMath(distance, 3, 30, 1, setup)).toBeUndefined()
  for (const frames of [NaN, -2, 0, 1, 2.5, 8])
    expect(speedMath(0.2, frames, 30, 1, setup)).toBeUndefined()
  for (const fps of [0, NaN, 29.97, Infinity])
    expect(speedMath(0.2, 3, fps, 1, setup)).toBeUndefined()
  for (const radius of [0, NaN, -1, 101, Infinity])
    expect(speedMath(0.2, 3, 30, radius, setup)).toBeUndefined()
  for (const patch of [
    { slide: NaN },
    { slide: 0.09 },
    { slide: 0.36 },
    { tip: vec(0.4, 0.4) },
    { tip: vec(NaN, 0) },
  ])
    expect(speedMath(0.2, 3, 30, 1, { ...setup, ...patch })).toBeUndefined()
})
