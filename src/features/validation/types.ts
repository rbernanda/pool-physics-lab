import type { Id, Point, Rail } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { protocols, type Protocol, type Sample } from '@/domain/protocols'
import type { RailReading } from '@/domain/rail'
import type { SpeedEvidence } from '@/domain/speed'
import type { RestWindow } from '@/domain/video-rest'

export { protocols, type Protocol, type Sample }
export type ContactKey = 'ball' | `${Id}:${'rail' | 'pocket'}:${Rail}`
export type ContactReading = {
  order: number // one-based within the complete event sequence
  key: ContactKey
  position?: Point // center in meters, cue center at a ball contact
  entrySpeed?: number // m/s
  entryAngle?: number // degrees from normal, unsigned
  spinZ?: number // signed RPM
  exitAngle?: number // rail rebound magnitude OR signed object throw at a ball hit, degrees
}
export type Rest = Point | 'pocket'
export type Observations = {
  contacts: ContactReading[]
  cueRest?: Rest
  objectRest?: Rest
}
/** Three checks of the same resting ball support a single measured finish. */
export type VideoEvidence = {
  source: 'user_clip'
  clipId: string // local duplicate detection only
  fps: number
  strikeFrame: number
  speed?: SpeedEvidence
  // Video angles use finite displacements around a bounce. ContactReading
  // describes instantaneous events and uses a different measurement window.
  rail?: RailReading
  frames: RestWindow
}
export type Trial = Observations & {
  id: string
  dateMs: number
  modelVersion: string
  protocol: Protocol
  setup: Setup
  equipment: string
  surface: string
  sample: Sample
  uncertaintyCm: number // radial uncertainty of each measured center
  video?: VideoEvidence
}
