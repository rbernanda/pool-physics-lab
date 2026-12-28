import { readInputs, record } from '@/domain/inputs'
import { isClipId, isVideoFps, readClothPoint } from '@/domain/measurement'
import { readRail } from '@/domain/rail'
import { readSpeedEvidence } from '@/domain/speed'
import { checkWindow } from '@/domain/video-rest'
import { createVersionedStore, type VersionedCollection } from '@/shared/storage'
import {
  protocols,
  type ContactKey,
  type ContactReading,
  type Observations,
  type Trial,
  type VideoEvidence,
} from './types'

export type Journal = VersionedCollection<Trial>

const storageKey = 'pool-physics-lab:trials:v1'

function within(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && value >= min && value <= max
}

function isContactKey(value: unknown): value is ContactKey {
  return (
    typeof value === 'string' &&
    /^(ball|(cue|object):(rail|pocket):(left|right|near|far))$/.test(value)
  )
}

function contact(value: unknown): ContactReading | undefined {
  if (!record(value)) return
  const { order, key, position, exitAngle } = value
  if (!within(order, 1, 256) || !Number.isInteger(order) || !isContactKey(key)) return
  const reading: ContactReading = { order, key }
  if (position !== undefined) {
    const center = readClothPoint(position)
    if (!center) return
    reading.position = center
  }
  for (const [name, min, max] of [
    ['entrySpeed', 0, 10],
    ['entryAngle', 0, 90],
    ['spinZ', -10000, 10000],
  ] as const) {
    const n = value[name]
    if (n === undefined) continue
    if (!within(n, min, max)) return
    reading[name] = n
  }
  if (exitAngle !== undefined) {
    if (key.includes(':pocket:') || !within(exitAngle, key === 'ball' ? -90 : 0, 90)) return
    reading.exitAngle = exitAngle
  }
  return reading
}

/** A pocket removes that ball for the rest of the shot. */
export function hasPocketConflict({ contacts, cueRest, objectRest }: Observations): boolean {
  const gone = new Set<string>()
  for (const { key } of contacts) {
    if (key === 'ball') {
      if (gone.size) return true
      continue
    }
    const [id, kind] = key.split(':')
    if (gone.has(id)) return true
    if (kind === 'pocket') gone.add(id)
  }
  return (
    (gone.has('cue') && cueRest !== undefined && cueRest !== 'pocket') ||
    (gone.has('object') && objectRest !== undefined && objectRest !== 'pocket')
  )
}

/** Rebuild one measured cue finish and any supporting video measurements. */
function readVideo(raw: unknown, trial: Trial): VideoEvidence | undefined {
  const { contacts, cueRest, objectRest, uncertaintyCm } = trial
  if (!record(raw) || contacts.length || objectRest || !cueRest || cueRest === 'pocket') return
  const { source, clipId, fps, strikeFrame } = raw
  if (
    source !== 'user_clip' ||
    !isClipId(clipId) ||
    !isVideoFps(fps) ||
    typeof strikeFrame !== 'number'
  )
    return
  const speed =
    raw.speed === undefined
      ? undefined
      : readSpeedEvidence(raw.speed, trial.setup, strikeFrame, fps, uncertaintyCm)
  if (raw.speed !== undefined && !speed) return
  const result = checkWindow(
    raw.frames,
    speed?.endFrame ?? strikeFrame,
    fps,
    uncertaintyCm,
    speed?.firstContactFrame,
  )
  if (!result.ok) return
  const end = result.frames[2].position
  if (end.x !== cueRest.x || end.y !== cueRest.y) return
  const video: VideoEvidence = { source, clipId, fps, strikeFrame, frames: result.frames }
  if (speed) video.speed = speed
  if (raw.rail !== undefined) {
    const rail = readRail(raw.rail, {
      strikeFrame,
      fps,
      uncertaintyCm,
      object: trial.setup.object,
      speed,
    })
    if (!rail || rail.frames[3] >= result.frames[0].frame) return
    video.rail = rail
  }
  return video
}

/** Rebuild a trial from known inputs; reject the entire entry on any malformed field. */
export function readTrial(raw: unknown): Trial | undefined {
  if (!record(raw)) return
  const { dateMs, sample, uncertaintyCm } = raw
  const id = typeof raw.id === 'string' && raw.id.trim()
  const modelVersion = typeof raw.modelVersion === 'string' && raw.modelVersion.trim()
  const equipment = typeof raw.equipment === 'string' && raw.equipment.trim()
  const surface = typeof raw.surface === 'string' && raw.surface.trim()
  const protocol = raw.protocol === 'custom' ? 'custom' : protocols.find((p) => p === raw.protocol)
  if (
    !id ||
    !modelVersion ||
    !protocol ||
    !equipment ||
    equipment.length > 80 ||
    !surface ||
    surface.length > 80
  )
    return
  if (sample !== 'calibration' && sample !== 'holdout') return
  if (!within(dateMs, 0, 8.64e15) || !Number.isInteger(dateMs)) return
  if (!within(uncertaintyCm, 0, 100) || uncertaintyCm === 0) return
  const inputs = readInputs({ drill: 'cut', setup: raw.setup })
  if (!inputs || !Array.isArray(raw.contacts) || raw.contacts.length > 256) return
  const contacts: ContactReading[] = []
  for (const item of raw.contacts) {
    const reading = contact(item)
    if (!reading || reading.order <= (contacts.at(-1)?.order ?? 0)) return
    contacts.push(reading)
  }
  const trial: Trial = {
    id,
    dateMs,
    modelVersion,
    protocol,
    setup: inputs.setup,
    equipment,
    surface,
    sample,
    uncertaintyCm,
    contacts,
  }
  for (const key of ['cueRest', 'objectRest'] as const) {
    const rest = raw[key]
    if (rest === undefined) continue
    const value = rest === 'pocket' ? rest : readClothPoint(rest)
    if (!value) return
    trial[key] = value
  }
  if (hasPocketConflict(trial)) return
  if (raw.video !== undefined) {
    const video = readVideo(raw.video, trial)
    if (!video) return
    trial.video = video
  }
  if (trial.contacts.length || trial.cueRest || trial.objectRest) return trial
}

function newestFirst(a: Trial, b: Trial) {
  return b.dateMs - a.dateMs
}

/** Store only the four observed rail centers and contact order; angles recompute on load. */
function storedTrial(trial: Trial) {
  const video = trial.video
  if (!video?.rail) return trial
  const { rail, frame, frames, points, previous } = video.rail
  return { ...trial, video: { ...video, rail: { rail, frame, frames, points, previous } } }
}

const store = createVersionedStore<Trial>({
  storageKey,
  schemaVersion: 1,
  parseEntry: readTrial,
  entryId: (trial) => trial.id,
  extraUniqueKey: (trial) => trial.video?.clipId,
  sort: newestFirst,
  serialize: storedTrial,
  checkSkippedBeforeWrite: true,
})

export function loadJournal(): Journal {
  return store.load()
}

export function addTrial(log: Journal, trial: Trial): Journal {
  const clean = readTrial(trial)
  if (!clean) return log
  const clip = clean.video?.clipId
  if (log.entries.some((item) => item.id === clean.id || (clip && item.video?.clipId === clip)))
    return log
  return store.commit(log, [clean, ...log.entries])
}

export function deleteTrial(log: Journal, id: string): Journal {
  const entries = log.entries.filter((item) => item.id !== id)
  return entries.length === log.entries.length ? log : store.commit(log, entries)
}
