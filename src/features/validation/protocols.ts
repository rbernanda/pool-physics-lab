import { R, defaults, vec } from '@/physics/model'
import { straight, type Setup } from '@/domain/practice'
import type { Protocol } from './types'

/** Fixed launch inputs, independent of any measured or simulated results. */
export function protocolSetup(protocol: Exclude<Protocol, 'custom'>): Setup {
  if (protocol === 'stop' || protocol === 'draw' || protocol === 'follow') return straight(protocol)
  if (protocol === 'cut') {
    // Offset the object center by one radius. The line of centers at the
    // 2R contact is 30° from the aim. A center hit isolates cut-induced throw.
    return {
      cue: vec(0.64, 1.3),
      object: vec(0.64 - R, 1.72),
      angle: 0,
      speed: 1,
      tip: vec(),
      slide: defaults.slide,
    }
  }
  // Same approach to the right cushion, with the 1 ball parked out of play.
  // Only the horizontal tip offset changes between these two runs.
  return {
    cue: vec(0.8, 1.45),
    object: vec(0.32, 0.4),
    angle: Math.PI / 3,
    speed: 1,
    tip: vec(protocol === 'left' ? -0.2 : 0.2, 0),
    slide: defaults.slide,
  }
}
