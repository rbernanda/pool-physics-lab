import { railEffect } from '@/physics/forces'
import { defaults, dot, sub, type Point, type Rail, type Result } from '@/physics/model'
import { incidence } from '@/physics/kinematics'
import { videoCenter } from './analysis'
import type { AngleReading, RailReading } from './rail'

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
}

function opposite(reading: AngleReading, chord: Point, normal: Point) {
  // World tangent is +Y on the long rails and +X on the short rails.
  const along = normal.x ? chord.y : chord.x
  return reading.direction * along < -defaults.epsilon
}

/** Match the complete cue sequence up to this contact. Never search ahead
 * for a more convenient rail after an earlier disagreement. */
export function compareRail(reading: RailReading, shot: Result, fps: number): RailComparison {
  const cue = shot.events.filter((e) => e.kind === 'ball' || e.id === 'cue')
  const index = reading.previous.length
  for (let i = 0; i <= index; i++) {
    const event = cue[i]
    if (!event) return { status: 'missing' }
    const expected = i === index ? reading.rail : reading.previous[i].kind
    const actual = event.kind === 'rail' ? event.rail : event.kind
    if (actual !== expected) return { status: 'mismatch', actual }
  }

  const { before, after, normal } = cue[index]
  const time = before.time
  const event = {
    actual: reading.rail,
    time,
    effect: railEffect(before.cue, normal),
    instantEntry: incidence(before.cue.v, normal) ?? undefined,
    instantExit: incidence(after.cue.v, normal) ?? undefined,
  } as const
  // Compare finite displacements at the same offsets from the exact solver
  // contact. Cloth friction can turn the outgoing path during this interval.
  const times = reading.frames.map((frame) => time + (frame - reading.frame) / fps)
  const [a, b, c, d] = times
  const unavailable = { ...event, status: 'window' } as const
  if (!(a < b && b < time && time < c && c < d)) return unavailable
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
    return { ...event, status: 'direction' }
  return {
    ...event,
    status: 'match',
    entry,
    exit,
    deltaEntry: reading.entry.angle - entry,
    deltaExit: reading.exit.angle - exit,
  }
}

/** Keep all four observed centers, including the sign of travel along the
 * cushion. Only a comparable pair supplies model chords and signed errors. */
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
  return fields
}
