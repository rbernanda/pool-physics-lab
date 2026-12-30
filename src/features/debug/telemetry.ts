import { formatCsv, type CsvCell } from '@/shared/csv'
import {
  L,
  R,
  W,
  defaults,
  mass,
  modelVersion,
  norm,
  type Contact,
  type Frame,
  type Id,
  type Result,
} from '@/physics/model'
import {
  multiModelVersion,
  type MultiContact,
  type MultiFrame,
  type MultiResult,
} from '@/physics/multi-model'
import { incidence, rpm } from '@/physics/kinematics'
import type { Setup } from '@/domain/practice'
import { guidedModel, type Layout } from '@/domain/scenarios'
import type { Zone } from '@/domain/zone'
import { setupModel, type MultiShotInput, type TableSetup } from '@/domain/multi-setup'

export type TraceContext = { setup?: Setup; layout: Layout; zone?: Zone }
export type TraceRow = {
  frame: Frame
  index: number
  phase: 'illustration' | 'strike' | 'prescribed' | 'sample' | 'before' | 'after' | Result['status']
  event?: Contact
  eventIndex?: number
  solverTime?: number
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

/** Export numeric and closed-token snapshots in deterministic CSV order. */
export function shotCsv(shot: Result, context: TraceContext): string {
  const fields = shotFields(shot, context)
  const metadata = Object.values(fields) as CsvCell[]
  const metaKeys = Object.keys(fields)
  let headers: string[] = []
  const rows: CsvCell[][] = []
  for (const row of trace(shot, context)) {
    for (const id of ['cue', 'object'] as const) {
      const state = ballFields(row, id)
      if (!headers.length) headers = [...Object.keys(state), ...metaKeys]
      rows.push([...(Object.values(state) as CsvCell[]), ...metadata])
    }
  }
  return formatCsv(headers, rows)
}

export type MultiTraceContext = {
  setup: TableSetup
  shotInput: MultiShotInput
  drillId?: string
}

export type MultiTraceRow = {
  frame: MultiFrame
  index: number
  phase: 'strike' | 'sample' | 'before' | 'after' | MultiResult['status']
  event?: MultiContact
  eventIndex?: number
  solverTime: number
}

export function traceMulti(result: MultiResult): MultiTraceRow[] {
  const contacts = new Map<MultiFrame, { event: MultiContact; eventIndex: number }>()
  result.events.forEach((event, eventIndex) => {
    contacts.set(event.before, { event, eventIndex })
    contacts.set(event.after, { event, eventIndex })
  })
  return result.frames.map((frame, index): MultiTraceRow => {
    if (index === 0) return { frame, index, phase: 'strike', solverTime: frame.time }
    const hit = contacts.get(frame)
    if (hit) {
      return {
        frame,
        index,
        solverTime: frame.time,
        ...hit,
        phase: hit.event.before === frame ? 'before' : 'after',
      }
    }
    return {
      frame,
      index,
      solverTime: frame.time,
      phase: index === result.frames.length - 1 ? result.status : 'sample',
    }
  })
}

export function shotCsvMulti(result: MultiResult, context: MultiTraceContext): string {
  const model = setupModel(context.setup)
  const meta = {
    model_version: multiModelVersion,
    mode: 'curriculum',
    drill_id: context.drillId,
    table_preset: context.setup.preset,
    status: result.status,
    start_speed_m_s: context.shotInput.speed,
    aim_rad: context.shotInput.angle,
    tip_x_radii: context.shotInput.tip.x,
    tip_y_radii: context.shotInput.tip.y,
    table_width_m: model.tableWidth,
    table_length_m: model.tableLength,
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
  const metaKeys = Object.keys(meta)
  const metaValues = Object.values(meta) as CsvCell[]
  let headers: string[] = []
  const rows: CsvCell[][] = []

  for (const row of traceMulti(result)) {
    const { frame, index, phase, event, eventIndex, solverTime } = row
    for (const ball of frame.balls) {
      const involved =
        event &&
        (event.kind === 'ball' ? event.a === ball.id || event.b === ball.id : event.id === ball.id)
      const eventBall = !event
        ? undefined
        : event.kind === 'ball'
          ? `${event.a}x${event.b}`
          : event.id
      const rail = event && event.kind !== 'ball' ? event.rail : undefined
      const state = {
        frame_index: index,
        phase,
        playback_time_s: frame.time,
        solver_time_s: solverTime,
        ball_id: ball.id,
        gone: Number(ball.gone),
        x_m: ball.p.x,
        y_m: ball.p.y,
        vx_m_s: ball.v.x,
        vy_m_s: ball.v.y,
        speed_m_s: norm(ball.v),
        wx_rad_s: ball.w.x,
        wy_rad_s: ball.w.y,
        wz_rad_s: ball.w.z,
        spin_x_rpm: rpm(ball.w.x),
        spin_y_rpm: rpm(ball.w.y),
        spin_z_rpm: rpm(ball.w.z),
        event_order: eventIndex === undefined ? undefined : eventIndex + 1,
        event_kind: event?.kind,
        event_ball: eventBall,
        rail,
        normal_x: event?.normal.x,
        normal_y: event?.normal.y,
        angle_deg: involved ? incidence(ball.v, event.normal) : null,
      }
      if (!headers.length) headers = [...Object.keys(state), ...metaKeys]
      rows.push([...(Object.values(state) as CsvCell[]), ...metaValues])
    }
  }

  return formatCsv(headers, rows)
}
