import { modelVersion } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { sameSetup } from '@/features/validation/analysis'
import { readTrial } from '@/features/validation/journal'
import { protocolSetup } from '@/features/validation/protocols'
import { protocols, type Sample, type Trial } from '@/features/validation/types'
import type { RestWindow } from '@/features/validation/video-rest'
import type { RailReading } from './rail'
import type { SpeedEvidence } from './speed'
import { isClipId } from './clip-id'

export type Plan = {
  purpose: 'analysis' | Sample
  real: boolean
  equipment: string
  surface: string
}
export const analysisOnly: Plan = { purpose: 'analysis', real: false, equipment: '', surface: '' }

export function readyToMeasure(plan: Plan, clipId?: string) {
  return (
    plan.purpose === 'analysis' ||
    Boolean(plan.real && isClipId(clipId) && plan.equipment.trim() && plan.surface.trim())
  )
}

export function matchingProtocol(setup: Setup) {
  return protocols.find((key) => sameSetup(protocolSetup(key), setup)) ?? 'custom'
}

/** Transfer only the confirmed measurement. In particular no simulation
 * result or user prediction participates in constructing an observation. */
export function videoTrial(
  plan: Plan,
  clipId: string | undefined,
  setup: Setup,
  fps: number,
  strikeFrame: number,
  uncertaintyCm: number,
  frames: RestWindow,
  id: string,
  dateMs: number,
  speed?: SpeedEvidence,
  rail?: RailReading,
): Trial | undefined {
  if (plan.purpose === 'analysis' || !readyToMeasure(plan, clipId)) return
  return readTrial({
    id,
    dateMs,
    modelVersion,
    setup,
    protocol: matchingProtocol(setup),
    sample: plan.purpose,
    equipment: plan.equipment,
    surface: plan.surface,
    uncertaintyCm,
    cueRest: frames[2].position,
    contacts: [],
    video: { source: 'user_clip', clipId, fps, strikeFrame, frames, speed, rail },
  })
}
