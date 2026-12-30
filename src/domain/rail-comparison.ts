import { railEffect } from '@/physics/forces'
import {
  defaults,
  dot,
  sub,
  type Contact,
  type Point,
  type Rail,
  type Result,
} from '@/physics/model'
import { incidence } from '@/physics/kinematics'
import { videoCenter } from './measurement'
import type { AngleReading, RailReading } from './rail'

export const railTimingOffsets = [-0.5, 0, 0.5] as const
export type RailTimingOffset = (typeof railTimingOffsets)[number]

export type RailTimingSample = {
  offset: number
  status: 'match' | 'window' | 'direction'
  entry?: number
  exit?: number
  deltaEntry?: number
  deltaExit?: number
}

export type RailComparison = {
  status: 'match' | 'mismatch' | 'missing' | 'window' | 'direction'
  actual?: Rail | 'ball' | 'pocket'
  time?: number
  effect?: ReturnType<typeof railEffect>
  instantEntry?: number
  instantExit?: number
  entry?: number
  exit?: number
  deltaEntry?: number
  deltaExit?: number
  timing?: readonly [RailTimingSample, RailTimingSample, RailTimingSample]
}

function opposite(reading: AngleReading, chord: Point, normal: Point) {
  // World tangent is +Y on the long rails and +X on the short rails.
  const along = normal.x ? chord.y : chord.x
  return reading.direction * along < -defaults.epsilon
}

function matchCueContact(reading: RailReading, shot: Result) {
  const cue = shot.events.filter((e) => e.kind === 'ball' || e.id === 'cue')
  const index = reading.previous.length
  for (let i = 0; i <= index; i++) {
    const event = cue[i]
    if (!event) return { status: 'missing' as const }
    const expected = i === index ? reading.rail : reading.previous[i].kind
    const actual = event.kind === 'rail' ? event.rail : event.kind
    if (actual !== expected) return { status: 'mismatch' as const, actual }
  }
  return { status: 'found' as const, cue, index, contact: cue[index] }
}

/** Sample four model centers shifted by `offsetFrames` around exact solver impact time `τ`. */
function evaluateWindow(
  reading: RailReading,
  shot: Result,
  cue: readonly Contact[],
  index: number,
  normal: Point,
  time: number,
  fps: number,
  offsetFrames: number,
): RailTimingSample {
  const unavailable: RailTimingSample = { offset: offsetFrames, status: 'window' }
  if (!(fps > 0) || !Number.isFinite(fps) || !Number.isFinite(offsetFrames)) return unavailable
  const times = reading.frames.map((frame) => time + (frame - reading.frame - offsetFrames) / fps)
  const [a, b, c, d] = times
  if (!(a < b && b < time - defaults.epsilon && time + defaults.epsilon < c && c < d))
    return unavailable
  if (
    cue.some(
      (e, i) =>
        i !== index &&
        e.before.time >= a - defaults.epsilon &&
        e.before.time <= d + defaults.epsilon,
    )
  )
    return unavailable
  const [p, q, r, s] = times.map((t) => videoCenter(shot, t))
  if (!p || !q || !r || !s) return unavailable
  const incoming = sub(q, p),
    outgoing = sub(s, r)
  const entry = incidence(incoming, normal),
    exit = incidence(outgoing, normal)
  if (entry === null || exit === null || !Number.isFinite(entry) || !Number.isFinite(exit))
    return unavailable
  if (
    dot(incoming, normal) >= -defaults.epsilon ||
    dot(outgoing, normal) <= defaults.epsilon ||
    opposite(reading.entry, incoming, normal) ||
    opposite(reading.exit, outgoing, normal)
  )
    return { offset: offsetFrames, status: 'direction' }
  return {
    offset: offsetFrames,
    status: 'match',
    entry,
    exit,
    deltaEntry: reading.entry.angle - entry,
    deltaExit: reading.exit.angle - exit,
  }
}

/** Evaluate a single contact-time offset (in frames) against a matched cue contact. */
export function compareRailOffset(
  reading: RailReading,
  shot: Result,
  fps: number,
  offsetFrames: number,
): RailTimingSample | undefined {
  const matched = matchCueContact(reading, shot)
  if (matched.status !== 'found') return
  const { cue, index, contact } = matched
  return evaluateWindow(
    reading,
    shot,
    cue,
    index,
    contact.normal,
    contact.before.time,
    fps,
    offsetFrames,
  )
}

/** Match the complete cue sequence up to this contact without skipping disagreements. */
export function compareRail(reading: RailReading, shot: Result, fps: number): RailComparison {
  const matched = matchCueContact(reading, shot)
  if (matched.status !== 'found') return matched
  const { cue, index, contact } = matched
  const { before, after, normal } = contact
  const time = before.time
  const event = {
    actual: reading.rail,
    time,
    effect: railEffect(before.cue, normal),
    instantEntry: incidence(before.cue.v, normal) ?? undefined,
    instantExit: incidence(after.cue.v, normal) ?? undefined,
  } as const
  const nominal = evaluateWindow(reading, shot, cue, index, normal, time, fps, 0)
  if (nominal.status !== 'match') return { ...event, status: nominal.status }
  const minusHalf = evaluateWindow(reading, shot, cue, index, normal, time, fps, -0.5)
  const plusHalf = evaluateWindow(reading, shot, cue, index, normal, time, fps, 0.5)
  return {
    ...event,
    status: 'match',
    entry: nominal.entry,
    exit: nominal.exit,
    deltaEntry: nominal.deltaEntry,
    deltaExit: nominal.deltaExit,
    timing: [minusHalf, nominal, plusHalf],
  }
}

/** Export all four observed centers and, when comparable, matched model chords, deltas, and ±½ frame timing checks. */
export function railFields(
  reading?: RailReading,
  comparison?: RailComparison,
): Record<string, number | string | undefined> {
  const fields: Record<string, number | string | undefined> = {
    rail_status: comparison?.status,
    rail_side: reading?.rail,
    rail_frame: reading?.frame,
    rail_previous_count: reading?.previous.length,
    rail_previous: reading?.previous.map(({ frame, kind }) => frame + ' ' + kind).join('|'),
    rail_model_actual: comparison?.actual,
    rail_model_time_s: comparison?.time,
    rail_model_effect: comparison?.effect,
  }
  for (let i = 0; i < 4; i++) {
    const prefix = 'rail_' + (i + 1)
    fields[prefix + '_frame'] = reading?.frames[i]
    fields[prefix + '_x_m'] = reading?.points[i].x
    fields[prefix + '_y_m'] = reading?.points[i].y
  }
  for (const side of ['entry', 'exit'] as const) {
    const angle = reading?.[side]
    const prefix = 'rail_' + side
    fields[prefix + '_deg'] = angle?.angle
    fields[prefix + '_low_deg'] = angle?.low
    fields[prefix + '_high_deg'] = angle?.high
    fields[prefix + '_direction'] = angle?.direction
    fields['rail_model_' + side + '_deg'] = comparison?.[side]
    fields['rail_model_instant_' + side + '_deg'] =
      side === 'entry' ? comparison?.instantEntry : comparison?.instantExit
    fields['rail_delta_' + side + '_deg'] =
      side === 'entry' ? comparison?.deltaEntry : comparison?.deltaExit
  }
  const shifted = [
    ['minus_half', comparison?.timing?.[0]],
    ['plus_half', comparison?.timing?.[2]],
  ] as const
  for (const [label, sample] of shifted) {
    const prefix = 'rail_timing_' + label
    fields[prefix + '_status'] = sample?.status
    fields[prefix + '_model_entry_deg'] = sample?.entry
    fields[prefix + '_delta_entry_deg'] = sample?.deltaEntry
    fields[prefix + '_model_exit_deg'] = sample?.exit
    fields[prefix + '_delta_exit_deg'] = sample?.deltaExit
  }
  return fields
}
