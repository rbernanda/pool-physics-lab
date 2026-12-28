export type VersionedCollection<T> = {
  entries: T[]
  temporary: boolean
  unsupported: boolean
  skipped: number
}

type StoreOptions<T> = {
  storageKey: string
  schemaVersion: number
  parseEntry: (raw: unknown) => T | undefined
  entryId: (entry: T) => string
  extraUniqueKey?: (entry: T) => string | undefined
  sort?: (a: T, b: T) => number
  serialize?: (entry: T) => unknown
  checkSkippedBeforeWrite?: boolean
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/** Versioned localStorage collection with optimistic concurrency and session fallback. */
export function createVersionedStore<T>(options: StoreOptions<T>) {
  let session: VersionedCollection<T> | undefined

  function readStorage(): VersionedCollection<T> {
    const empty: VersionedCollection<T> = {
      entries: [],
      temporary: false,
      unsupported: false,
      skipped: 0,
    }
    let raw: string | null
    try {
      raw = localStorage.getItem(options.storageKey)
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
    if (
      !isObjectRecord(data) ||
      data.schemaVersion !== options.schemaVersion ||
      !Array.isArray(data.entries)
    )
      return unsupported

    const seenIds = new Set<string>()
    const seenExtra = new Set<string>()
    const entries: T[] = []
    for (const row of data.entries) {
      const entry = options.parseEntry(row)
      if (!entry) continue
      const id = options.entryId(entry)
      const extra = options.extraUniqueKey?.(entry)
      if (seenIds.has(id) || (extra && seenExtra.has(extra))) continue
      seenIds.add(id)
      if (extra) seenExtra.add(extra)
      entries.push(entry)
    }
    if (options.sort) entries.sort(options.sort)
    return { ...empty, entries, skipped: data.entries.length - entries.length }
  }

  function load(): VersionedCollection<T> {
    return session ?? readStorage()
  }

  function commit(collection: VersionedCollection<T>, nextEntries: T[]): VersionedCollection<T> {
    const entries = options.sort ? [...nextEntries].sort(options.sort) : nextEntries
    // Recheck storage before writing in case another tab modified or upgraded it.
    const current = collection.temporary ? collection : readStorage()
    const unchanged =
      !current.temporary &&
      (!options.checkSkippedBeforeWrite || current.skipped === collection.skipped) &&
      JSON.stringify(current.entries) === JSON.stringify(collection.entries)
    if (unchanged) {
      try {
        const stored = options.serialize ? entries.map(options.serialize) : entries
        localStorage.setItem(
          options.storageKey,
          JSON.stringify({ schemaVersion: options.schemaVersion, entries: stored }),
        )
        return { ...collection, entries, skipped: 0 }
      } catch {
        // Keep edits in session memory when quota is full or storage is blocked.
      }
    }
    session = { ...collection, entries, temporary: true, unsupported: current.unsupported }
    return session
  }

  return { load, commit }
}
