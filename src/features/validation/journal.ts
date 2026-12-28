import { readInputs, record } from '@/domain/inputs'
import { L, W, type Point } from '@/physics/model'
import { isClipId } from '@/features/video/clip-id'
import { isVideoFps } from '@/features/video/frames'
import { readRail } from '@/features/video/rail'
import { readSpeedEvidence } from '@/features/video/speed'
import { checkWindow } from './video-rest'
import {
  protocols,
  type ContactKey,
  type ContactReading,
  type Observations,
  type Trial,
  type VideoEvidence,
} from './types'

export type Journal = {
  entries: Trial[]
  temporary: boolean
  unsupported: boolean
  skipped: number
}

const storageKey = 'pool-physics-lab:trials:v1'
let session: Journal | undefined

function within(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && value >= min && value <= max
}

function point(value: unknown): Point | undefined {
  // A measured center can lie inside the rail margin because of measurement error.
  if (record(value) && within(value.x, 0, W) && within(value.y, 0, L))
    return { x: value.x, y: value.y }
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
    const center = point(position)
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

/** A pocket removes that ball for the rest of the shot. An unobserved
 * pocket is still possible when the contact sequence has gaps. */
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

/** Rebuild one measured cue finish and any supporting video measurements.
 * Keep the finite rail chords separate from instantaneous contact readings. */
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

/** Rebuild from known inputs. A malformed measurement invalidates the entire
 * trial so that later contacts never shift into the wrong sequence slots. */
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
  // All protocols use the same editable free-shot input ranges.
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
    const value = rest === 'pocket' ? rest : point(rest)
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

function readStorage(): Journal {
  const empty: Journal = { entries: [], temporary: false, unsupported: false, skipped: 0 }
  let raw: string | null
  try {
    raw = localStorage.getItem(storageKey)
  } catch {
    return { ...empty, temporary: true }
  }
  if (raw === null) return empty
  const unsupported = { ...empty, temporary: true, unsupported: true }
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return unsupported
  }
  if (!record(data) || data.schemaVersion !== 1 || !Array.isArray(data.entries)) return unsupported
  const seen = new Set<string>()
  const clips = new Set<string>()
  const entries: Trial[] = []
  for (const row of data.entries) {
    const trial = readTrial(row)
    if (!trial || seen.has(trial.id) || (trial.video && clips.has(trial.video.clipId))) continue
    seen.add(trial.id)
    if (trial.video) clips.add(trial.video.clipId)
    entries.push(trial)
  }
  return {
    ...empty,
    entries: entries.sort(newestFirst),
    skipped: data.entries.length - entries.length,
  }
}

export function loadJournal(): Journal {
  return session ?? readStorage()
}

/** Save the four measured centers and event order. The angles and their
 * uncertainty bounds are derived from these observations on every load. */
function storedTrial(trial: Trial) {
  const video = trial.video
  if (!video?.rail) return trial
  const { rail, frame, frames, points, previous } = video.rail
  return { ...trial, video: { ...video, rail: { rail, frame, frames, points, previous } } }
}

function update(log: Journal, entries: Trial[]): Journal {
  // Recheck the snapshot before writing in case another tab changed or upgraded it.
  const current = log.temporary ? log : readStorage()
  if (
    !current.temporary &&
    current.skipped === log.skipped &&
    JSON.stringify(current.entries) === JSON.stringify(log.entries)
  ) {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ schemaVersion: 1, entries: entries.map(storedTrial) }),
      )
      return { ...log, entries, skipped: 0 }
    } catch {
      // Quota and access failures leave the previous stored data intact.
    }
  }
  session = { ...log, entries, temporary: true, unsupported: current.unsupported }
  return session
}

export function addTrial(log: Journal, trial: Trial): Journal {
  const clean = readTrial(trial)
  if (!clean) return log
  const clip = clean.video?.clipId
  if (log.entries.some((item) => item.id === clean.id || (clip && item.video?.clipId === clip)))
    return log
  return update(log, [clean, ...log.entries].sort(newestFirst))
}

export function deleteTrial(log: Journal, id: string): Journal {
  const entries = log.entries.filter((item) => item.id !== id)
  return entries.length === log.entries.length ? log : update(log, entries)
}
