import { readFile } from 'node:fs/promises'
import { it, expect } from 'vitest'
import { clipIdentity, isClipId } from '@/features/video/clip-id'
import { frameRates, isVideoFps, nominal } from '@/features/video/frames'

it.each(['public/straight-stop.mp4', 'e2e/fixtures/straight-stop.webm'])(
  'excludes the bundled fixture %s even after renaming',
  async (file) => {
    const renamed = new File([new Uint8Array(await readFile(file))], 'my-clip.mov')
    const key = await clipIdentity(renamed)
    expect(key).toMatch(/^[a-f0-9]{64}$/)
    expect(isClipId(key)).toBe(false)
  },
)
it('uses clip content across renames, checks middle bytes and supports cancellation', async () => {
  const part = new Uint8Array(4 * 1024 * 1024)
  const original = new File([part, '0', part], 'shot-a.mp4')
  const renamed = new File([original], 'shot-b.mp4')
  const id = await clipIdentity(original)
  expect(isClipId(id)).toBe(true)
  expect(await clipIdentity(renamed)).toBe(id)
  expect(await clipIdentity(new Blob([part, '1', part]))).not.toBe(id)
  await expect(clipIdentity(original, AbortSignal.abort())).rejects.toThrow()
  await expect(clipIdentity(new Blob())).rejects.toThrow()
})
it('recognizes the exact nominal timing grid of supported videos', () => {
  for (const rate of frameRates) expect(isVideoFps(nominal(rate))).toBe(true)
  for (const rate of [0, Infinity, NaN, 29.97, 210, '30']) expect(isVideoFps(rate)).toBe(false)
})
