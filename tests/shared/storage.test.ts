import { afterEach, expect, it, vi } from 'vitest'
import { createVersionedStore } from '@/shared/storage'

type Item = { id: string; tag?: string; score: number }

function makeMemoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v)
    },
    map,
  }
}

function makeStore(storageKey = 'test:store:v1') {
  return createVersionedStore<Item>({
    storageKey,
    schemaVersion: 1,
    parseEntry: (raw) => {
      if (!raw || typeof raw !== 'object') return
      const r = raw as Record<string, unknown>
      if (typeof r.id !== 'string' || typeof r.score !== 'number') return
      return { id: r.id, score: r.score, tag: typeof r.tag === 'string' ? r.tag : undefined }
    },
    entryId: (x) => x.id,
    extraUniqueKey: (x) => x.tag,
    sort: (a, b) => b.score - a.score,
    checkSkippedBeforeWrite: true,
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('filters invalid and duplicate entries, sorts results, and commits updates', () => {
  const mem = makeMemoryStorage()
  mem.setItem(
    'test:store:v1',
    JSON.stringify({
      schemaVersion: 1,
      entries: [
        { id: 'a', score: 1, tag: 'x' },
        { id: 'a', score: 9 },
        { id: 'b', score: 5, tag: 'x' },
        { id: 'c', score: 10 },
        { bad: true },
      ],
    }),
  )
  vi.stubGlobal('localStorage', mem)
  const store = makeStore()
  const loaded = store.load()
  expect(loaded.entries.map((e) => e.id)).toEqual(['c', 'a'])
  expect(loaded.skipped).toBe(3)
  expect(loaded.temporary).toBe(false)

  const committed = store.commit(loaded, [...loaded.entries, { id: 'd', score: 20 }])
  expect(committed.temporary).toBe(false)
  expect(committed.skipped).toBe(0)
  expect(committed.entries.map((e) => e.id)).toEqual(['d', 'c', 'a'])
})

it('preserves unknown schemas and degrades to session memory on concurrent edits or write errors', () => {
  const mem = makeMemoryStorage()
  mem.setItem('test:store:v1', JSON.stringify({ schemaVersion: 99, entries: [] }))
  vi.stubGlobal('localStorage', mem)
  const store = makeStore()
  const loaded = store.load()
  expect(loaded.unsupported).toBe(true)
  expect(loaded.temporary).toBe(true)
  const updated = store.commit(loaded, [{ id: 'only', score: 1 }])
  expect(updated.temporary).toBe(true)
  expect(JSON.parse(mem.getItem('test:store:v1')!).schemaVersion).toBe(99)
  expect(store.load().entries).toHaveLength(1)
})
