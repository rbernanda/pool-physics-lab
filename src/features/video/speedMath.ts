import { cloth } from '@/physics/forces'
import { defaults, launch, maxTip, norm, vec } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { withinUncertainty } from '@/features/validation/analysis'
import { isVideoFps } from './frames'

export const maxSpeedSeconds = 0.25
export type SpeedMath = {
  duration: number
  average: number
  position: [number, number]
  timing: [number, number]
  launch?: number
}

/** Before contact, planar-1 is rotationally symmetric. Solve along +Y with the
 * same drift then cloth impulse as simulate(), including any partial last step.
 * At fixed tip the slip at launch scales with speed, so distance is monotone
 * through both the sliding and rolling regimes within the practice limits. */
function invert(distanceM: number, duration: number, { slide, tip }: Setup) {
  const model = { ...defaults, slide }
  function travel(speed: number) {
    const cue = launch(vec(), 0, speed, tip)
    let distance = 0
    for (let t = 0; t < duration; t += model.step) {
      const dt = Math.min(model.step, duration - t)
      distance += cue.v.y * dt
      cloth(cue, dt, model)
    }
    return distance
  }

  let low = 0.2,
    high = 5
  const minDistance = travel(low),
    maxDistance = travel(high)
  // Permit only roundoff at the two bounds (up to 120 accumulated drifts).
  const roundoff = 128 * Number.EPSILON
  if (Math.abs(distanceM - minDistance) <= roundoff) return low
  if (Math.abs(distanceM - maxDistance) <= roundoff) return high
  if (distanceM < minDistance || distanceM > maxDistance) return

  // Fixed work, with a final bracket narrower than 3e-13 m/s.
  for (let i = 0; i < 44; i++) {
    const mid = (low + high) / 2
    if (travel(mid) < distanceM) low = mid
    else high = mid
  }
  return (low + high) / 2
}

/** Each range varies just one uncertainty source for average speed in m/s.
 * Two centers contribute two radii, two frame picks contribute half a frame
 * each. The optional launch is a conditional model estimate, in m/s. */
export function speedMath(
  distanceM: number,
  frameCount: number,
  fps: number,
  uncertaintyCm: number,
  setup: Setup,
): SpeedMath | undefined {
  if (
    !Number.isFinite(distanceM) ||
    distanceM < 0 ||
    !Number.isSafeInteger(frameCount) ||
    frameCount < 2 ||
    !isVideoFps(fps) ||
    !Number.isFinite(uncertaintyCm) ||
    uncertaintyCm <= 0 ||
    uncertaintyCm > 100 ||
    !Number.isFinite(setup?.slide) ||
    setup.slide < 0.1 ||
    setup.slide > 0.35 ||
    !Number.isFinite(setup.tip?.x) ||
    !Number.isFinite(setup.tip?.y) ||
    norm(setup.tip) > maxTip + defaults.epsilon
  )
    return
  const duration = frameCount / fps
  if (duration > maxSpeedSeconds) return
  const margin = (2 * uncertaintyCm) / 100
  const result: SpeedMath = {
    duration,
    average: distanceM / duration,
    position: [Math.max(0, distanceM - margin) / duration, (distanceM + margin) / duration],
    timing: [distanceM / ((frameCount + 1) / fps), distanceM / ((frameCount - 1) / fps)],
  }
  if (!Number.isFinite(result.timing[1]) || !Number.isFinite(result.position[1])) return
  if (!withinUncertainty(100 * distanceM, 2 * uncertaintyCm)) {
    const speed = invert(distanceM, duration, setup)
    if (speed !== undefined) result.launch = speed
  }
  return result
}
