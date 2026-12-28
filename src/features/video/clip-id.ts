import { isClipId } from '@/domain/measurement'

export { isClipId }

const chunkSize = 4 * 1024 * 1024

/** Hash in bounded chunks so large clips need no second in-memory copy. */
export async function clipIdentity(clip: Blob, signal?: AbortSignal): Promise<string> {
  if (!clip.size) throw new Error('Empty file')
  const parts: ArrayBuffer[] = []
  for (let offset = 0; offset < clip.size; offset += chunkSize) {
    signal?.throwIfAborted()
    const bytes = await clip.slice(offset, offset + chunkSize).arrayBuffer()
    parts.push(await crypto.subtle.digest('SHA-256', bytes))
  }
  signal?.throwIfAborted()
  const digest =
    parts.length === 1
      ? parts[0]
      : await crypto.subtle.digest('SHA-256', await new Blob(parts).arrayBuffer())
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
}
