import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SavedShot } from '@/features/library/library'
import { modelVersion, vec } from '@/physics/model'
import { freeStart, practice, straight } from '@/domain/practice'
import { evaluateZone, moveZone, zoneFor } from '@/domain/zone'

const key = 'pool-physics-lab:library:v1'
const data = new Map<string, string>()
const old: SavedShot = {
  id: 'old',
  name: 'Sudut',
  drill: 'cut',
  modelVersion: 'planar-0',
  setup: freeStart(),
  zone: zoneFor('cut'),
}
let api: typeof import('@/features/library/library')

beforeEach(async () => {
  // Isolate the in-memory fallback like a new browser tab.
  vi.resetModules()
  api = await import('@/features/library/library')
  data.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, raw: string) => data.set(k, raw),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

it('reproduces exact event snapshots and target feedback from a saved setup', async () => {
  const setup = { ...freeStart(), angle: Math.PI / 900, slide: 0.21 }
  const zone = moveZone(zoneFor('cut'), vec(0.71, 1.23456789123), 0.08)
  const expected = practice(setup)
  expect(expected.events.length).toBeGreaterThan(1)
  const saved = api.saveShot(api.loadLibrary(), '  Coba lagi  ', 'cut', setup, zone)
  expect(saved.entries[0]).toEqual({
    id: expect.any(String),
    name: 'Coba lagi',
    drill: 'cut',
    modelVersion,
    setup,
    zone,
  })
  expect([...data.keys()]).toEqual([key])
  expect(JSON.parse(data.get(key)!)).toEqual({ schemaVersion: 1, entries: saved.entries })
  setup.tip.x = 0
  zone.center.x = 0.5
  vi.resetModules()
  const reopened = (await import('@/features/library/library')).loadLibrary()
  expect(reopened).toEqual(saved)
  const recovered = reopened.entries[0]
  const result = practice(recovered.setup)
  expect(result.events).toEqual(expected.events)
  expect(evaluateZone(result, recovered.zone!)).toEqual(
    evaluateZone(expected, saved.entries[0].zone!),
  )
  expect([...data.keys()]).toEqual([key])
})

it('lists newest first and preserves previous model metadata when copying or renaming', () => {
  data.set(key, JSON.stringify({ schemaVersion: 1, entries: [old] }))
  const first = api.loadLibrary()
  expect(first.entries).toEqual([old])
  const saved = api.saveShot(first, 'Stop', 'stop', straight('stop'))
  const copied = api.duplicateShot(saved, old.id, 'Salinan sudut')
  const [copy, stop, original] = copied.entries
  expect(original).toEqual(old)
  expect(copy.id).not.toBe(old.id)
  expect(copy).toEqual({ ...old, id: copy.id, name: 'Salinan sudut' })
  expect(copy.setup.cue).not.toBe(original.setup.cue)
  expect(copy.zone?.center).not.toBe(original.zone?.center)
  expect(stop.zone).toBeUndefined()
  const renamed = api.renameShot(copied, old.id, '  Latihan  ')
  expect(copied.entries[2]).toEqual(old)
  expect(renamed.entries).toEqual([copy, stop, { ...old, name: 'Latihan' }])
  api.deleteShot(renamed, stop.id)
  expect(api.loadLibrary().entries).toEqual([copy, { ...old, name: 'Latihan' }])
})

it('ignores missing IDs, blank or overlong names and invalid shot parameters', () => {
  const saved = api.saveShot(api.loadLibrary(), 'A'.repeat(api.nameLimit), 'draw', straight('draw'))
  const id = saved.entries[0].id
  expect(api.renameShot(saved, id, '  ')).toBe(saved)
  expect(api.renameShot(saved, 'absent', 'Test')).toBe(saved)
  expect(api.duplicateShot(saved, 'absent', 'Copy')).toBe(saved)
  expect(api.deleteShot(saved, 'absent')).toBe(saved)
  expect(api.duplicateShot(saved, id, 'A'.repeat(api.nameLimit + 1))).toBe(saved)
  expect(api.saveShot(saved, 'A', 'cut', { ...freeStart(), angle: NaN })).toBe(saved)
  expect(
    api.saveShot(saved, 'A', 'cut', freeStart(), { center: vec(1, 1), radius: Infinity }),
  ).toBe(saved)
  expect(api.loadLibrary()).toEqual(saved)
})

it('skips invalid rows, including unsafe ranges, without adjusting valid coordinates', () => {
  const invalid = [
    null,
    { ...old, id: '' },
    { ...old, name: '  ' },
    { ...old, modelVersion: null },
    { ...old, drill: 'far' },
    { ...old, setup: null },
    ...[
      { cue: { x: '0.8', y: 1 } },
      { cue: old.setup.object },
      { object: vec(0.01, 1) },
      { angle: Math.PI + 0.01 },
      { speed: 5.01 },
      { speed: 0.19 },
      { slide: 0.36 },
      { slide: 0.09 },
      { tip: vec(0.5, 0.1) },
      { tip: null },
    ].map((patch) => ({ ...old, setup: { ...old.setup, ...patch } })),
    { ...old, zone: { center: vec(), radius: 0.08 } },
    { ...old, zone: { center: vec(0.4, 0.9), radius: 0.3 } },
    { ...old, zone: { center: {}, radius: 0.16 } },
    { ...old, zone: null },
  ]
  const entries = [...invalid, old, { ...old, name: 'Duplicate ID' }]
  data.set(key, JSON.stringify({ schemaVersion: 1, entries }))
  expect(api.loadLibrary()).toEqual({
    entries: [old],
    skipped: invalid.length + 1,
    temporary: false,
    unsupported: false,
  })
})

it.each([
  '{',
  'null',
  '[]',
  '{"schemaVersion":2,"entries":[]}',
  '{"schemaVersion":1,"entries":{}}',
])('leaves an unsupported or corrupt envelope untouched (%s)', (raw) => {
  data.set(key, raw)
  const library = api.loadLibrary()
  expect(library).toMatchObject({ entries: [], temporary: true, unsupported: true })
  const edited = api.saveShot(library, 'Follow', 'follow', straight('follow'))
  expect(api.loadLibrary()).toEqual(edited)
  expect(edited.entries).toHaveLength(1)
  expect(data.get(key)).toBe(raw)
})

it('protects a newer schema written in another tab after the library was opened', () => {
  const loaded = api.loadLibrary()
  const raw = JSON.stringify({ schemaVersion: 2, entries: [old] })
  data.set(key, raw)
  const edited = api.saveShot(loaded, 'New', 'cut', freeStart())
  expect(edited.unsupported).toBe(true)
  expect(data.get(key)).toBe(raw)
})

it('does not overwrite another tab’s edits if the open dialog is stale', () => {
  const loaded = api.loadLibrary()
  const raw = JSON.stringify({ schemaVersion: 1, entries: [old] })
  data.set(key, raw)
  const edited = api.saveShot(loaded, 'New', 'cut', freeStart())
  expect(edited.temporary).toBe(true)
  expect(api.loadLibrary().entries[0].name).toBe('New')
  expect(data.get(key)).toBe(raw)
})

it.each(['read', 'write'])(
  'keeps temporary edits across dialog remounts after a %s error',
  (failure) => {
    const denied = () => {
      throw new Error('Disabled or over quota')
    }
    if (failure === 'read') localStorage.getItem = denied
    else localStorage.setItem = denied
    const saved = api.saveShot(api.loadLibrary(), 'First', 'cut', freeStart())
    expect(saved.temporary).toBe(true)
    expect(saved.unsupported).toBe(false)
    expect(api.loadLibrary()).toEqual(saved)
    const id = saved.entries[0].id
    api.renameShot(api.loadLibrary(), id, 'Second')
    expect(api.loadLibrary().entries[0].name).toBe('Second')
    api.deleteShot(api.loadLibrary(), id)
    expect(api.loadLibrary().entries).toEqual([])
    expect(data.has(key)).toBe(false)
  },
)
