import { modelVersion, vec } from '@/physics/model'
import { multiModelVersion } from '@/physics/multi-model'
import { isTablePresetId, tablePresets } from '@/physics/presets'
import type { Setup } from '@/domain/practice'
import type { Zone } from '@/domain/zone'
import { readInputs, record, type FreeInputs } from '@/domain/inputs'
import {
  legalMultiSetup,
  setupModel,
  type BallSpec,
  type MultiShotInput,
  type TableSetup,
} from '@/domain/multi-setup'
import { MAX_STUDIO_BALLS } from '@/domain/studio'
import { createId } from '@/shared/id'
import { createVersionedStore, type VersionedCollection } from '@/shared/storage'

export type SavedShotV1 = FreeInputs & {
  kind: 'planar-1'
  id: string
  name: string
  modelVersion: string
}

export type SavedShotV2 = {
  kind: 'planar-2'
  id: string
  name: string
  modelVersion: string
  setup: TableSetup
  shot: MultiShotInput
  zone?: Zone
}

export type SavedShot = SavedShotV1 | SavedShotV2

export type Library = VersionedCollection<SavedShot>

export const nameLimit = 60
const legacyStorageKey = 'pool-physics-lab:library:v1'
const storageKey = 'pool-physics-lab:library:v2'

function readBallSpec(value: unknown): BallSpec | undefined {
  if (!record(value)) return
  const { id, role, number, p } = value
  if (typeof id !== 'string' || !id) return
  if (role !== 'cue' && role !== 'target' && role !== 'blocker') return
  if (!record(p) || typeof p.x !== 'number' || typeof p.y !== 'number') return
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return
  if (role === 'target') {
    const num = typeof number === 'number' ? number : Number(id)
    if (!Number.isInteger(num) || num < 1 || num > 15) return
    return { id: String(num), role: 'target', number: num, p: vec(p.x, p.y) }
  }
  if (role === 'cue') {
    if (id !== 'cue') return
    return { id: 'cue', role: 'cue', p: vec(p.x, p.y) }
  }
  return { id, role: 'blocker', p: vec(p.x, p.y) }
}

function readMultiZone(value: unknown, setup: TableSetup): Zone | undefined {
  if (!record(value)) return
  const { center, radius } = value
  if (!record(center)) return
  if (
    typeof center.x !== 'number' ||
    typeof center.y !== 'number' ||
    typeof radius !== 'number' ||
    !Number.isFinite(center.x) ||
    !Number.isFinite(center.y) ||
    !Number.isFinite(radius)
  ) {
    return
  }
  const m = setupModel(setup)
  if (
    radius < 0.08 - 1e-9 ||
    radius > 0.24 + 1e-9 ||
    center.x < 0 ||
    center.x > m.tableWidth ||
    center.y < 0 ||
    center.y > m.tableLength
  ) {
    return
  }
  return { center: vec(center.x, center.y), radius }
}

function readLegacyV1Shot(value: unknown): SavedShotV1 | undefined {
  if (!record(value)) return
  const { id, name, modelVersion: mv } = value
  if (typeof id !== 'string' || !id.trim()) return
  if (typeof name !== 'string' || !name.trim() || name.trim().length > nameLimit) return
  if (typeof mv !== 'string' || !mv.trim()) return
  const inputs = readInputs(value)
  if (inputs) return { kind: 'planar-1', id, name: name.trim(), modelVersion: mv, ...inputs }
}

function readMultiShot(value: unknown): SavedShotV2 | undefined {
  if (!record(value)) return
  const { id, name, modelVersion: mv, setup, shot, zone } = value
  if (typeof id !== 'string' || !id.trim()) return
  if (typeof name !== 'string' || !name.trim() || name.trim().length > nameLimit) return
  if (typeof mv !== 'string' || !mv.trim()) return
  if (!record(setup) || !record(shot)) return
  if (!isTablePresetId(setup.preset) || !Array.isArray(setup.balls)) return
  if (setup.balls.length === 0 || setup.balls.length > MAX_STUDIO_BALLS) return

  const balls: BallSpec[] = []
  for (const rawBall of setup.balls) {
    const parsed = readBallSpec(rawBall)
    if (!parsed) return
    balls.push(parsed)
  }

  let overrides: TableSetup['overrides']
  if (setup.overrides !== undefined) {
    if (!record(setup.overrides)) return
    if (setup.overrides.slide !== undefined) {
      if (
        typeof setup.overrides.slide !== 'number' ||
        !Number.isFinite(setup.overrides.slide) ||
        setup.overrides.slide < 0.1 ||
        setup.overrides.slide > 0.35
      ) {
        return
      }
      if (Math.abs(setup.overrides.slide - tablePresets[setup.preset].slide) > 1e-9) {
        overrides = { slide: setup.overrides.slide }
      }
    }
  }

  const { angle, speed, tip } = shot
  if (
    typeof angle !== 'number' ||
    typeof speed !== 'number' ||
    !record(tip) ||
    typeof tip.x !== 'number' ||
    typeof tip.y !== 'number'
  ) {
    return
  }

  const tableSetup: TableSetup = overrides
    ? { preset: setup.preset, balls, overrides }
    : { preset: setup.preset, balls }
  const shotInput: MultiShotInput = { angle, speed, tip: vec(tip.x, tip.y) }
  if (!legalMultiSetup(tableSetup, shotInput)) return

  let parsedZone: Zone | undefined
  if (zone !== undefined) {
    parsedZone = readMultiZone(zone, tableSetup)
    if (!parsedZone) return
  }

  return {
    kind: 'planar-2',
    id,
    name: name.trim(),
    modelVersion: mv,
    setup: tableSetup,
    shot: shotInput,
    zone: parsedZone,
  }
}

function readShot(value: unknown): SavedShot | undefined {
  if (!record(value)) return
  if (value.kind === 'planar-2') return readMultiShot(value)
  if (value.kind === 'planar-1' || value.kind === undefined) return readLegacyV1Shot(value)
  return undefined
}

const store = createVersionedStore<SavedShot>({
  storageKey,
  schemaVersion: 2,
  parseEntry: readShot,
  entryId: (shot) => shot.id,
})

/** Transparently migrate valid entries from legacy v1 storage on first v2 load without deleting v1. */
function migrateLegacyIfNeeded(): Library | undefined {
  let hasV2 = false
  let rawV1: string | null = null
  try {
    hasV2 = localStorage.getItem(storageKey) !== null
    if (hasV2) return undefined
    rawV1 = localStorage.getItem(legacyStorageKey)
  } catch {
    return undefined
  }
  if (rawV1 === null) return undefined

  let data: unknown
  try {
    data = JSON.parse(rawV1)
  } catch {
    return undefined
  }
  if (!record(data) || data.schemaVersion !== 1 || !Array.isArray(data.entries)) return undefined

  const seen = new Set<string>()
  const entries: SavedShot[] = []
  for (const row of data.entries) {
    const parsed = readLegacyV1Shot(row)
    if (!parsed || seen.has(parsed.id)) continue
    seen.add(parsed.id)
    entries.push(parsed)
  }
  const skipped = data.entries.length - entries.length
  try {
    localStorage.setItem(storageKey, JSON.stringify({ schemaVersion: 2, entries }))
    return { entries, temporary: false, unsupported: false, skipped }
  } catch {
    return { entries, temporary: true, unsupported: false, skipped }
  }
}

export function loadLibrary(): Library {
  return migrateLegacyIfNeeded() ?? store.load()
}

function insert(lib: Library, draft: Omit<SavedShotV1, 'id'> | Omit<SavedShotV2, 'id'>): Library {
  const shot = readShot({ ...draft, id: createId() })
  return shot ? store.commit(lib, [shot, ...lib.entries]) : lib
}

export function saveShot(
  lib: Library,
  name: string,
  drill: SavedShotV1['drill'],
  setup: Setup,
  zone?: Zone,
): Library {
  return insert(lib, { kind: 'planar-1', name, modelVersion, drill, setup, zone })
}

export function saveMultiShot(
  lib: Library,
  name: string,
  setup: TableSetup,
  shot: MultiShotInput,
  zone?: Zone,
): Library {
  return insert(lib, {
    kind: 'planar-2',
    name,
    modelVersion: multiModelVersion,
    setup,
    shot,
    zone,
  })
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
  if (!shot) return lib
  if (shot.kind === 'planar-2') {
    return insert(lib, {
      kind: 'planar-2',
      name: localizedName,
      modelVersion: shot.modelVersion,
      setup: shot.setup,
      shot: shot.shot,
      zone: shot.zone,
    })
  }
  return insert(lib, {
    kind: 'planar-1',
    name: localizedName,
    modelVersion: shot.modelVersion,
    drill: shot.drill,
    setup: shot.setup,
    zone: shot.zone,
  })
}

export function deleteShot(lib: Library, id: string): Library {
  const entries = lib.entries.filter((shot) => shot.id !== id)
  return entries.length === lib.entries.length ? lib : store.commit(lib, entries)
}
