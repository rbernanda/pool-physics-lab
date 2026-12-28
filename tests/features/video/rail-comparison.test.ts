import { expect, it } from 'vitest'
import { W, sub, vec, type Result } from '@/physics/model'
import { freeStart, practice } from '@/domain/practice'
import { protocolSetup } from '@/features/validation/protocols'
import { videoCenter } from '@/features/video/analysis'
import { measureRail, type RailReading } from '@/features/video/rail'
import { compareRail, railFields } from '@/features/video/rail-comparison'

const fps = 60
const left = protocolSetup('left')
const running = practice(left)
const reverse = practice(protocolSetup('right'))
const cut = practice(freeStart())

/** Synthetic review of a known trajectory. Clip time has an arbitrary offset
 * and neither measured chord includes the exact contact. */
function recorded(shot: Result, index = 0): RailReading {
  const cue = shot.events.filter((e) => e.id === 'cue')
  const event = cue[index]
  const rail = event.rail!
  const frame = 120
  const frames: RailReading['frames'] = [115, 119, 121, 125]
  const result = measureRail({
    rail,
    frame,
    frames,
    fps,
    strikeFrame: 0,
    object: shot.frames[0].object.p,
    uncertaintyCm: 0.1,
    marks: frames.map((f) => ({
      time: f / fps,
      position: videoCenter(shot, event.before.time + (f - frame) / fps)!,
    })),
    contacts: cue.slice(0, index).map((e) => ({
      kind: e.rail ?? 'ball',
      frame: frame + Math.round((e.before.time - event.before.time) * fps),
    })),
  })
  if (!result.ok) throw new Error(result.reason)
  return result.reading
}

it('compares like-duration chords and reports the separate instantaneous angles and spin effect', () => {
  const neutral = practice({ ...left, tip: vec() })
  const results = [running, neutral, reverse].map((shot) => {
    const reading = recorded(shot)
    const result = compareRail(reading, shot, fps)
    expect(result).toMatchObject({
      status: 'match',
      actual: 'right',
      time: shot.events[0].before.time,
    })
    expect(result.instantEntry).toBeCloseTo(30, 10)
    expect(result.entry).toBeCloseTo(30, 10)
    const displacement = sub(reading.points[3], reading.points[2])
    expect(result.exit).toBeCloseTo(
      (Math.atan2(displacement.y, -displacement.x) * 180) / Math.PI,
      10,
    )
    expect(result.deltaEntry).toBeCloseTo(0, 10)
    expect(result.deltaExit).toBeCloseTo(0, 10)
    expect(result.exit! - result.instantExit!).toBeGreaterThan(1)
    return result
  })
  expect(results.map((result) => result.effect)).toEqual(['running', 'netral', 'reverse'])
  expect(results[0].exit!).toBeGreaterThan(results[1].exit!)
  expect(results[1].exit!).toBeGreaterThan(results[2].exit!)
})

it('mirrors a running rebound across the table and retains observed minus model signs', () => {
  const mirror = practice({
    ...left,
    cue: vec(W - left.cue.x, left.cue.y),
    object: vec(W - left.object.x, left.object.y),
    angle: -left.angle,
    tip: vec(-left.tip.x, left.tip.y),
  })
  const reading = recorded(mirror)
  reading.entry.angle += 0.5
  reading.exit.angle -= 0.75
  const result = compareRail(reading, mirror, fps)
  expect(result).toMatchObject({ status: 'match', actual: 'left', effect: 'running' })
  expect(result.exit).toBeCloseTo(recorded(running).exit.angle, 10)
  expect(result.deltaEntry).toBeCloseTo(0.5, 10)
  expect(result.deltaExit).toBeCloseTo(-0.75, 10)
})

it('matches the entire confirmed cue history through a cut, ignoring object-only contacts', () => {
  const reading = recorded(cut, 2)
  expect(reading.previous.map((e) => e.kind)).toEqual(['ball', 'right'])
  expect(cut.events[2]).toMatchObject({ id: 'object', kind: 'pocket' })
  const match = compareRail(reading, cut, fps)
  expect(match).toMatchObject({ status: 'match', actual: 'far' })
  expect(match.deltaExit).toBeCloseTo(0, 10)
  const noHistory = { ...reading, previous: [] }
  expect(compareRail(noHistory, cut, fps)).toEqual({ status: 'mismatch', actual: 'ball' })
  reading.previous[1].kind = 'left'
  expect(compareRail(reading, cut, fps)).toEqual({ status: 'mismatch', actual: 'right' })
})

it('does not pair wrong rails, cue pockets or missing model contacts', () => {
  const reading = recorded(running)
  const wrong = { ...reading, rail: 'far' as const }
  expect(compareRail(wrong, running, fps)).toEqual({ status: 'mismatch', actual: 'right' })
  const pocket = { ...running.events[0], kind: 'pocket' as const }
  expect(compareRail(reading, { ...running, events: [pocket] }, fps)).toEqual({
    status: 'mismatch',
    actual: 'pocket',
  })
  expect(compareRail(reading, { ...running, events: [] }, fps)).toEqual({ status: 'missing' })
  expect(compareRail(recorded(cut, 1), practice(protocolSetup('cut')), fps)).toEqual({
    status: 'missing',
  })
})

it('suppresses angle residuals on conflicting tangent signs but allows an unresolved sign', () => {
  for (const [shot, index] of [
    [running, 0],
    [cut, 2],
  ] as const) {
    for (const side of ['entry', 'exit'] as const) {
      const reading = recorded(shot, index)
      reading[side].direction = reading[side].direction === 1 ? -1 : 1
      const result = compareRail(reading, shot, fps)
      expect(result.status).toBe('direction')
      expect(result.deltaEntry).toBeUndefined()
      expect(result.deltaExit).toBeUndefined()
      reading[side].direction = 0
      expect(compareRail(reading, shot, fps).status).toBe('match')
    }
  }
})

it('excludes a second cue event at a window boundary or at the same instant', () => {
  const reading = recorded(running)
  const hit = running.events[0]
  for (const offset of [0, 2, 5]) {
    const before = { ...hit.before, time: hit.before.time + offset / fps }
    const second = { ...hit, before }
    const shot = { ...running, events: [hit, second] }
    const result = compareRail(reading, shot, fps)
    expect(result.status).toBe('window')
    expect(result.deltaExit).toBeUndefined()
    second.id = 'object'
    expect(compareRail(reading, shot, fps).status).toBe('match')
  }
})

it('withholds estimates across missing solver samples or an invalid normal direction', () => {
  const reading = recorded(running)
  const time = running.events[0].before.time
  const incomplete: Result = {
    ...running,
    status: 'interrupted',
    frames: running.frames.filter((f) => f.time < time + 3 / fps),
  }
  expect(compareRail(reading, incomplete, fps).status).toBe('window')
  expect(compareRail(reading, running, 0).status).toBe('window')
  const reversed = running.frames.map((f) => ({
    ...f,
    cue: { ...f.cue, p: vec(W - f.cue.p.x, f.cue.p.y) },
  }))
  expect(compareRail(reading, { ...running, frames: reversed }, fps).status).toBe('direction')
})

it('exports a fixed set of fields with the four centers, previous events, bounds and comparisons', () => {
  const reading = recorded(cut, 2)
  const result = compareRail(reading, cut, fps)
  const fields = railFields(reading, result)
  expect(Object.keys(fields)).toEqual(Object.keys(railFields()))
  expect(fields).toMatchObject({
    rail_status: 'match',
    rail_side: 'far',
    rail_frame: 120,
    rail_previous_count: 2,
    rail_previous: reading.previous[0].frame + ' ball|' + reading.previous[1].frame + ' right',
    rail_1_frame: 115,
    rail_1_x_m: reading.points[0].x,
    rail_4_frame: 125,
    rail_4_y_m: reading.points[3].y,
    rail_entry_deg: reading.entry.angle,
    rail_exit_deg: reading.exit.angle,
    rail_entry_low_deg: reading.entry.low,
    rail_exit_high_deg: reading.exit.high,
    rail_exit_direction: -1,
    rail_model_entry_deg: result.entry,
    rail_model_exit_deg: result.exit,
    rail_model_instant_entry_deg: result.instantEntry,
    rail_model_instant_exit_deg: result.instantExit,
    rail_delta_entry_deg: result.deltaEntry,
    rail_delta_exit_deg: result.deltaExit,
  })
  const mismatch = railFields(reading, { status: 'mismatch', actual: 'right' })
  expect(mismatch.rail_status).toBe('mismatch')
  expect(mismatch.rail_model_entry_deg).toBeUndefined()
  expect(mismatch.rail_delta_exit_deg).toBeUndefined()
  expect(railFields(reading).rail_entry_deg).toBe(reading.entry.angle)
  expect(Object.values(railFields()).every((cell) => cell === undefined)).toBe(true)
})
