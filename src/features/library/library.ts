import { modelVersion } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import type { Zone } from '@/domain/zone'
import { readInputs, record, type FreeInputs } from '@/domain/inputs'

export type SavedShot = FreeInputs & {
  id: string
  name: string
  modelVersion: string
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

function readShot(value: unknown): SavedShot | undefined {
  if (!record(value)) return
  const { id, name, modelVersion } = value
  if (typeof id !== 'string' || !id.trim()) return
  if (typeof name !== 'string' || !name.trim() || name.trim().length > nameLimit) return
  if (typeof modelVersion !== 'string' || !modelVersion.trim()) return
  const inputs = readInputs(value)
  if (inputs) return { id, name: name.trim(), modelVersion, ...inputs }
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
