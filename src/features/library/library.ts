import { modelVersion } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import type { Zone } from '@/domain/zone'
import { readInputs, record, type FreeInputs } from '@/domain/inputs'
import { createId } from '@/shared/id'
import { createVersionedStore, type VersionedCollection } from '@/shared/storage'

export type SavedShot = FreeInputs & {
  id: string
  name: string
  modelVersion: string
}

export type Library = VersionedCollection<SavedShot>

export const nameLimit = 60
const storageKey = 'pool-physics-lab:library:v1'

function readShot(value: unknown): SavedShot | undefined {
  if (!record(value)) return
  const { id, name, modelVersion } = value
  if (typeof id !== 'string' || !id.trim()) return
  if (typeof name !== 'string' || !name.trim() || name.trim().length > nameLimit) return
  if (typeof modelVersion !== 'string' || !modelVersion.trim()) return
  const inputs = readInputs(value)
  if (inputs) return { id, name: name.trim(), modelVersion, ...inputs }
}

const store = createVersionedStore<SavedShot>({
  storageKey,
  schemaVersion: 1,
  parseEntry: readShot,
  entryId: (shot) => shot.id,
})

export function loadLibrary(): Library {
  return store.load()
}

function insert(lib: Library, draft: Omit<SavedShot, 'id'>): Library {
  const shot = readShot({ ...draft, id: createId() })
  return shot ? store.commit(lib, [shot, ...lib.entries]) : lib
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
  return store.commit(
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
  return entries.length === lib.entries.length ? lib : store.commit(lib, entries)
}
