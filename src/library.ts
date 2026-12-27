import { modelVersion, type Point } from './physics/model'
import { legal, type FreeDrill, type Setup } from './practice'
import { moveZone, type Zone } from './zone'

export type SavedShot = {
  id: string
  name: string
  modelVersion: string
  drill: FreeDrill
  setup: Setup
  zone?: Zone
}

export type Library = {
  entries: SavedShot[]
  temporary: boolean
  skipped: number
  unsupported: boolean
}

export const nameLimit = 60
const storageKey = 'pool-physics-lab:library:v1'

// Survive dialog remounts even if reads work but writes fail (e.g. storage quota).
let session: Library | undefined

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function point(value: unknown): Point | undefined {
  if (record(value) && finite(value.x) && finite(value.y)) return { x: value.x, y: value.y }
}

// Validate against the practice controls without snapping aim or tip to slider steps.
function readSetup(value: unknown): Setup | undefined {
  if (!record(value)) return
  const { angle, speed, slide } = value
  const cue = point(value.cue)
  const object = point(value.object)
  const tip = point(value.tip)
  if (!cue || !object || !tip) return
  if (!finite(angle) || Math.abs(angle) > Math.PI) return
  if (!finite(speed) || speed < 0.2 || speed > 5) return
  if (!finite(slide) || slide < 0.1 || slide > 0.35) return
  const setup = { cue, object, tip, angle, speed, slide }
  if (legal(setup)) return setup
}

function readZone(value: unknown): Zone | undefined {
  if (!record(value) || !finite(value.radius)) return
  const center = point(value.center)
  if (!center) return
  const zone = moveZone({ center, radius: value.radius }, center)
  if (zone.radius === value.radius && zone.center.x === center.x && zone.center.y === center.y)
    return zone
}

function readShot(value: unknown): SavedShot | undefined {
  if (!record(value)) return
  const { id, name, drill, modelVersion } = value
  if (typeof id !== 'string' || !id.trim()) return
  if (typeof name !== 'string' || !name.trim() || name.trim().length > nameLimit) return
  if (typeof modelVersion !== 'string' || !modelVersion.trim()) return
  if (drill !== 'cut' && drill !== 'draw' && drill !== 'stop' && drill !== 'follow') return
  const setup = readSetup(value.setup)
  if (!setup) return
  const shot: SavedShot = { id, name: name.trim(), modelVersion, drill, setup }
  if (value.zone !== undefined) {
    const zone = readZone(value.zone)
    if (!zone) return
    shot.zone = zone
  }
  return shot
}

function readStorage(): Library {
  const empty: Library = { entries: [], skipped: 0, temporary: false, unsupported: false }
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
  const entries: SavedShot[] = []
  for (const row of data.entries) {
    const shot = readShot(row)
    if (!shot || seen.has(shot.id)) continue
    seen.add(shot.id)
    entries.push(shot)
  }
  return { ...empty, entries, skipped: data.entries.length - entries.length }
}

export function loadLibrary(): Library {
  return session ?? readStorage()
}

function update(lib: Library, entries: SavedShot[]): Library {
  // Check again in case another tab upgraded the schema while the dialog was open.
  const current = lib.temporary ? lib : readStorage()
  // A valid list may also have been edited in another tab. Keep both versions
  // available rather than silently overwriting those newer edits.
  if (!current.temporary && JSON.stringify(current.entries) === JSON.stringify(lib.entries)) {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ schemaVersion: 1, entries }))
      return { ...lib, entries, skipped: 0 }
    } catch {
      // Keep the full edited list in memory, including deletions.
    }
  }
  session = { ...lib, entries, temporary: true, unsupported: current.unsupported }
  return session
}

function insert(lib: Library, draft: Omit<SavedShot, 'id'>): Library {
  const id = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random()
  const shot = readShot({ ...draft, id })
  return shot ? update(lib, [shot, ...lib.entries]) : lib
}

export function saveShot(
  lib: Library,
  name: string,
  drill: SavedShot['drill'],
  setup: Setup,
  zone?: Zone,
): Library {
  return insert(lib, { name, modelVersion, drill, setup, zone })
}

export function renameShot(lib: Library, id: string, name: string): Library {
  const shot = lib.entries.find((entry) => entry.id === id)
  if (!shot) return lib
  const updated = readShot({ ...shot, name })
  if (!updated || updated.name === shot.name) return lib
  return update(
    lib,
    lib.entries.map((entry) => (entry === shot ? updated : entry)),
  )
}

export function duplicateShot(lib: Library, id: string, localizedName: string): Library {
  const shot = lib.entries.find((entry) => entry.id === id)
  return shot ? insert(lib, { ...shot, name: localizedName }) : lib
}

export function deleteShot(lib: Library, id: string): Library {
  const entries = lib.entries.filter((shot) => shot.id !== id)
  return entries.length === lib.entries.length ? lib : update(lib, entries)
}
