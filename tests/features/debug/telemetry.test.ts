import { expect, it } from 'vitest'
import { ball, defaults, L, modelVersion, R, vec, W } from '@/physics/model'
import { incidence, rpm } from '@/physics/kinematics'
import { simulate } from '@/physics/simulate'
import { freeStart, practice } from '@/domain/practice'
import { contacts, guided, initial } from '@/domain/scenarios'
import { grade } from '@/features/prediction/scoring'
import { shotCsv, trace } from '@/features/debug/telemetry'
import { zoneFor } from '@/domain/zone'

function rows(csv: string) {
  const [header, ...data] = csv.trimEnd().split('\r\n')
  const names = header.split(',')
  expect(new Set(names).size).toBe(names.length)
  return data.map((line) => {
    const values = line.split(',')
    if (values.length !== names.length) throw Error('Wrong field count')
    return Object.fromEntries(names.map((name, index) => [name, values[index]]))
  })
}

it('uses signed RPM and unsigned angles relative to a local normal line', () => {
  expect(rpm(-2 * Math.PI)).toBeCloseTo(-60, 12)
  expect(incidence(vec(3, 4), vec(-1, 0))).toBeCloseTo(53.130102, 6)
  expect(incidence(vec(-3, 4), vec(-1, 0))).toBeCloseTo(53.130102, 6)
  expect(incidence(vec(1, 1), vec(1, -1))).toBe(90)
  expect(incidence(vec(1, 1), vec(1, 1))).toBe(0)
  expect(incidence(vec(), vec(0, 1))).toBeNull()
})

it('preserves distinct incoming and outgoing states even for simultaneous contacts', () => {
  const shot = simulate(ball(vec(R, 1), vec(-1, 0)), ball(vec(1, R), vec(0, -1)))
  const frames = trace(shot, { setup: freeStart(), layout: initial })
  expect(frames).toHaveLength(shot.frames.length)
  expect(frames.slice(0, 5).map((r) => [r.phase, r.eventIndex, r.solverTime])).toEqual([
    ['strike', undefined, 0],
    ['before', 0, 0],
    ['after', 0, 0],
    ['before', 1, 0],
    ['after', 1, 0],
  ])
  expect(frames.at(-1)?.phase).toBe('rest')
  shot.events.forEach((e, i) => {
    const [before, after] = frames.filter((r) => r.eventIndex === i)
    expect(before.frame).toBe(e.before)
    expect(after.frame).toBe(e.after)
    expect(before.event).toBe(e)
    expect(after.event).toBe(e)
    expect(shot.frames[before.index]).toBe(e.before)
    expect(shot.frames[after.index]).toBe(e.after)
  })
})

it.each([2, 3] as const)('exports the exact graded contact in a %i-rail lesson', (railCount) => {
  const layout = { ...initial, railCount }
  const shot = guided(layout)
  const data = rows(shotCsv(shot, { layout }))
  expect(data).toHaveLength(shot.frames.length * 2)
  expect(data[0]).toMatchObject({
    phase: 'illustration',
    playback_time_s: '0',
    solver_time_s: '',
    mode: 'guided',
    ball_bounce: '1',
    ball_grip: '0',
    target_rail_count: String(railCount),
    aim_rad: '',
    tip_x_radii: '',
  })
  expect(data[2]).toMatchObject({ phase: 'prescribed', solver_time_s: '0' })
  expect(Number(data[2].playback_time_s)).toBeGreaterThan(0)
  expect(data[3]).toMatchObject({ ball_id: 'object', phase: 'prescribed' })
  expect(data[4]).toMatchObject({ phase: 'before', event_kind: 'ball', event_ball: 'both' })
  expect(data[5].angle_deg).toBe('')
  expect(Number(data[6].angle_deg)).toBeCloseTo(90, 8)
  expect(Number(data[7].angle_deg)).toBeCloseTo(0, 8)
  const target = contacts(shot)[railCount - 1]
  const [before, after] = data.filter(
    (r) => Number(r.event_order) === shot.events.indexOf(target) + 1 && r.ball_id === 'cue',
  )
  expect(before.phase).toBe('before')
  expect(after.phase).toBe('after')
  expect(before.rail).toBe(target.rail)
  expect(Number(before.x_m)).toBe(target.before.cue.p.x)
  expect(Number(before.y_m)).toBe(target.before.cue.p.y)
  expect(Number(before.wz_rad_s)).toBe(target.before.cue.w.z)
  expect(Number(after.spin_z_rpm)).toBe(rpm(target.after.cue.w.z))
  expect(Number(after.vx_m_s)).toBe(target.after.cue.v.x)
  expect(Number(after.vy_m_s)).toBe(target.after.cue.v.y)
  expect(Number(after.angle_deg)).toBe(incidence(target.after.cue.v, target.normal))
  const d = railCount === 2 ? (4 * Number(before.x_m)) / W : (8 * (L - Number(before.y_m))) / L
  expect(d).toBe(grade(shot, layout, 0).result)
  expect(data.at(-1)).toMatchObject({ phase: 'rest', status: 'rest' })
  expect(Number(data.at(-1)!.playback_time_s)).toBe(shot.duration)
})

it('exports actual free settings and target without stale layout data or personal labels', () => {
  const setup = { ...freeStart(), slide: 0.21 }
  const zone = zoneFor('cut')
  const shot = practice(setup)
  const context = { setup, zone, layout: initial, name: 'private,=1+1' }
  const csv = shotCsv(shot, context)
  expect(csv).not.toContain('private')
  expect(csv).toBe(shotCsv(shot, { setup, zone, layout: { ...initial, mirror: true, index: 4 } }))
  const data = rows(csv)
  expect(data[0]).toMatchObject({
    frame_index: '0',
    mode: 'free',
    phase: 'strike',
    solver_time_s: '0',
    model_version: modelVersion,
    start_speed_m_s: String(setup.speed),
    aim_rad: String(setup.angle),
    tip_x_radii: String(setup.tip.x),
    tip_y_radii: String(setup.tip.y),
    zone_x_m: String(zone.center.x),
    zone_y_m: String(zone.center.y),
    zone_radius_m: String(zone.radius),
    slide: '0.21',
    ball_grip: String(defaults.ballGrip),
    sample_period_s: String(defaults.samplePeriod),
    target_rail_count: '',
    rail: '',
    event_order: '',
    angle_deg: '',
  })
  const [incoming, outgoing] = data.filter(
    (r) => r.event_kind === 'pocket' && r.ball_id === 'object',
  )
  expect(incoming.gone).toBe('0')
  expect(incoming.angle_deg).not.toBe('')
  expect(outgoing).toMatchObject({ gone: '1', angle_deg: '', speed_m_s: '0' })
  expect(data[Number(incoming.frame_index) * 2].angle_deg).toBe('')
})

it.each(['timeout', 'interrupted'] as const)('retains an unresolved %s in the trace', (status) => {
  const setup = freeStart()
  const frames = practice(setup).frames.slice(0, 3)
  const shot = { frames, duration: frames[2].time, events: [], status }
  const data = rows(shotCsv(shot, { setup, layout: initial }))
  expect(data[0].status).toBe(status)
  expect(data.at(-2)).toMatchObject({ phase: status, ball_id: 'cue', status })
  expect(data.at(-1)).toMatchObject({ phase: status, ball_id: 'object', status })
})
