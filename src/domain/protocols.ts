import { R, defaults, vec } from '@/physics/model'
import { straight, type Setup } from './practice'

export const protocols = ['stop', 'draw', 'follow', 'cut', 'left', 'right'] as const
export type Protocol = (typeof protocols)[number] | 'custom'
export type Sample = 'calibration' | 'holdout'

/** Fixed launch inputs, independent of any measured or simulated results. */
export function protocolSetup(protocol: Exclude<Protocol, 'custom'>): Setup {
  if (protocol === 'stop' || protocol === 'draw' || protocol === 'follow') return straight(protocol)
  if (protocol === 'cut') {
    // Offset object center by one radius for a 30° line of centers isolating cut-induced throw.
    return {
      cue: vec(0.64, 1.3),
      object: vec(0.64 - R, 1.72),
      angle: 0,
      speed: 1,
      tip: vec(),
      slide: defaults.slide,
    }
  }
  // Identical right-cushion approach with 1 ball out of play; only horizontal tip changes.
  return {
    cue: vec(0.8, 1.45),
    object: vec(0.32, 0.4),
    angle: Math.PI / 3,
    speed: 1,
    tip: vec(protocol === 'left' ? -0.2 : 0.2, 0),
    slide: defaults.slide,
  }
}
