import { add, sub, type Result, type Frame, type Ball } from './physics/model'
import { contacts, type RailCount } from './scenarios'

/** Last saved snapshot at or before time. Ties select the post-impulse state. */
export function frameAt(r: Result, time: number): number {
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

/** Interpolate positions only during regular playback. */
export function sample(r: Result, time: number): Frame {
  const index = frameAt(r, time)
  const a = r.frames[index],
    b = r.frames[index + 1]
  if (!b || a.time >= time) return a
  const mix = (x: Ball, y: Ball) => ({
    ...x,
    p: add(x.p, sub(y.p, x.p), (time - a.time) / (b.time - a.time)),
  })
  return { time, cue: mix(a.cue, b.cue), object: mix(a.object, b.object) }
}

export function lessonEnd(r: Result, railCount: RailCount = 2) {
  return Math.max(
    contacts(r)[railCount - 1]?.after.time ?? r.duration,
    r.events.find((e) => e.id === 'object' && e.kind === 'pocket')?.after.time ?? 0,
  )
}
/** Playback is an external clock. React only receives discrete changes. */
export const clock = {
  time: 0,
  end: 0,
  speed: 0.5,
  listeners: new Set<(t: number) => void>(),
  seek(time: number) {
    this.time = Math.max(0, Math.min(time, this.end))
    for (const fn of this.listeners) fn(this.time)
  },
  tick(dt: number) {
    this.seek(this.time + dt * this.speed)
    return this.time >= this.end
  },
}
