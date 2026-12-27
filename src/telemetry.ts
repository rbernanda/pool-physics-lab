import {
  L,
  R,
  W,
  defaults,
  dot,
  mass,
  modelVersion,
  norm,
  perp,
  type Contact,
  type Frame,
  type Id,
  type Point,
  type Result,
} from './physics/model'
import type { Setup } from './practice'
import { guidedModel, type Layout } from './scenarios'
import type { Zone } from './zone'

export type TraceContext = { setup?: Setup; layout: Layout; zone?: Zone }
export type TraceRow = {
  frame: Frame
  index: number
  phase: 'illustration' | 'strike' | 'prescribed' | 'sample' | 'before' | 'after' | Result['status']
  event?: Contact
  eventIndex?: number
  solverTime?: number
}

export const rpm = (radPerSec: number) => (radPerSec * 60) / (2 * Math.PI)

/** Acute angle in degrees from the normal line, independent of its orientation. */
export function incidence(v: Point, n: Point): number | null {
  if (norm(v) <= defaults.epsilon || norm(n) <= defaults.epsilon) return null
  return (Math.atan2(Math.abs(dot(v, perp(n))), Math.abs(dot(v, n))) * 180) / Math.PI
}

/** The solver shares snapshot objects with events. A time lookup would lose
 * the incoming state and could conflate multiple simultaneous contacts. */
export function trace(shot: Result, { setup }: TraceContext): TraceRow[] {
  const contacts = new Map<Frame, { event: Contact; eventIndex: number }>()
  shot.events.forEach((event, eventIndex) => {
    contacts.set(event.before, { event, eventIndex })
    contacts.set(event.after, { event, eventIndex })
  })
  const start = setup ? 0 : 1
  const lead = shot.frames[start].time
  return shot.frames.map((frame, index): TraceRow => {
    if (index < start) return { frame, index, phase: 'illustration' }
    const row = { frame, index, solverTime: frame.time - lead }
    if (index === start) return { ...row, phase: setup ? 'strike' : 'prescribed' }
    const hit = contacts.get(frame)
    if (hit) return { ...row, ...hit, phase: hit.event.before === frame ? 'before' : 'after' }
    return { ...row, phase: index === shot.frames.length - 1 ? shot.status : 'sample' }
  })
}

function shotFields(shot: Result, { setup, layout, zone }: TraceContext) {
  const model = { ...defaults, ...(setup ? { slide: setup.slide } : guidedModel) }
  const start = shot.frames[setup ? 0 : 1]
  return {
    model_version: modelVersion,
    mode: setup ? 'free' : 'guided',
    status: shot.status,
    layout_index: setup ? undefined : layout.index,
    mirror: setup ? undefined : Number(layout.mirror),
    target_rail_count: setup ? undefined : (layout.railCount ?? 2),
    spin_side: setup ? undefined : layout.side,
    cue_start_x_m: start.cue.p.x,
    cue_start_y_m: start.cue.p.y,
    object_start_x_m: start.object.p.x,
    object_start_y_m: start.object.p.y,
    start_speed_m_s: setup?.speed ?? norm(start.cue.v),
    start_spin_z_rad_s: start.cue.w.z,
    aim_rad: setup?.angle,
    tip_x_radii: setup?.tip.x,
    tip_y_radii: setup?.tip.y,
    zone_x_m: zone?.center.x,
    zone_y_m: zone?.center.y,
    zone_radius_m: zone?.radius,
    table_width_m: W,
    table_length_m: L,
    ball_radius_m: R,
    ball_mass_kg: mass,
    gravity_m_s2: model.gravity,
    slide: model.slide,
    rolling: model.rolling,
    side_decay_rad_s2: model.sideDecay,
    rail_bounce: model.railBounce,
    rail_grip: model.railGrip,
    ball_bounce: model.ballBounce,
    ball_grip: model.ballGrip,
    corner_mouth_m: model.cornerMouth,
    side_mouth_m: model.sideMouth,
    step_s: model.step,
    sample_period_s: model.samplePeriod,
    limit_s: model.limit,
    stall_limit: model.stallLimit,
    epsilon: model.epsilon,
  }
}

function ballFields({ frame, index, phase, event, eventIndex, solverTime }: TraceRow, id: Id) {
  const { p, v, w, gone } = frame[id]
  const involved = event && (event.kind === 'ball' || event.id === id)
  return {
    frame_index: index,
    phase,
    playback_time_s: frame.time,
    solver_time_s: solverTime,
    ball_id: id,
    gone: Number(gone),
    x_m: p.x,
    y_m: p.y,
    vx_m_s: v.x,
    vy_m_s: v.y,
    speed_m_s: norm(v),
    wx_rad_s: w.x,
    wy_rad_s: w.y,
    wz_rad_s: w.z,
    spin_x_rpm: rpm(w.x),
    spin_y_rpm: rpm(w.y),
    spin_z_rpm: rpm(w.z),
    event_order: eventIndex === undefined ? undefined : eventIndex + 1,
    event_kind: event?.kind,
    event_ball: event?.kind === 'ball' ? 'both' : event?.id,
    rail: event?.rail,
    normal_x: event?.normal.x,
    normal_y: event?.normal.y,
    angle_deg: involved ? incidence(v, event.normal) : null,
  }
}

/** Only numeric values and closed machine tokens enter the CSV. Array.join
 * preserves round-trippable JS decimal numbers and leaves missing cells empty. */
export function shotCsv(shot: Result, context: TraceContext): string {
  const fields = shotFields(shot, context)
  const metadata = Object.values(fields).join(',')
  const lines: string[] = []
  for (const row of trace(shot, context)) {
    for (const id of ['cue', 'object'] as const) {
      const state = ballFields(row, id)
      if (!lines.length) lines.push([...Object.keys(state), ...Object.keys(fields)].join(','))
      lines.push(Object.values(state).join(',') + ',' + metadata)
    }
  }
  return lines.join('\r\n') + '\r\n'
}
