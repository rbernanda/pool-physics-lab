import { add, sub } from '@/physics/model'
import type { MultiBall, MultiFrame, MultiResult } from '@/physics/multi-model'

/** Last saved snapshot at or before time. Ties select the post-impulse state. */
export function multiFrameAt(r: MultiResult, time: number): number {
  const frames = r.frames
  let lo = 0,
    hi = frames.length
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (frames[mid].time <= time) lo = mid
    else hi = mid
  }
  return lo
}

/** Linearly interpolate ball centers for regular multi-ball playback. */
export function sampleMulti(r: MultiResult, time: number): MultiFrame {
  const index = multiFrameAt(r, time)
  const a = r.frames[index],
    b = r.frames[index + 1]
  if (!b || a.time >= time) return a
  const alpha = (time - a.time) / (b.time - a.time)
  const balls: MultiBall[] = a.balls.map((start, i) => {
    const end = b.balls[i]
    if (!end || start.gone) return start
    return { ...start, p: add(start.p, sub(end.p, start.p), alpha) }
  })
  return { time, balls }
}
