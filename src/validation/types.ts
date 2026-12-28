import type { Id, Point, Rail } from '../physics/model'
import type { Setup } from '../practice'

export const protocols = ['stop', 'draw', 'follow', 'cut', 'left', 'right'] as const
export type Protocol = (typeof protocols)[number] | 'custom'
export type Sample = 'calibration' | 'holdout'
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
}
