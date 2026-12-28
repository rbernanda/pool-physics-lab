// Recognize all distributed examples even when they are picked as local files.
// The clip identity is strictly local. Only a separate, random trial ID is exported.
const examples = new Set([
  '397d00418bfa08ed03fc06d173a9a741d78281a4e0cb91c4de2f6de66c94a32b',
  'd046408660471cde5271e6b12375a7359799d77841eec16a115cf64317a59876',
  '02f9fcc43c3cf2277af4455b2ea6aa73b65df45986d6c37393cea4a15fbe501c',
  '92eeca89094fac95a89216b0ec4fd37c678c8575e26ed3dc7a3beec175ea733f',
])

export function isClipId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) && !examples.has(value)
}

const chunkSize = 4 * 1024 * 1024

/** One clip represents one strike. Read in bounded chunks so large phone clips
 * need no second in-memory copy. Hash the ordered digests for multi-part clips.
 * Renaming a file preserves its identity. Re-encoding or trimming changes it. */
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
