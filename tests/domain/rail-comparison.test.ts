import { expect, it } from 'vitest'
import { W, sub, vec, type Result } from '@/physics/model'
import { freeStart, practice } from '@/domain/practice'
import { protocolSetup } from '@/domain/protocols'
import { videoCenter } from '@/features/video/analysis'
import { measureRail, type RailReading } from '@/domain/rail'
import { compareRail, compareRailOffset, railFields } from '@/domain/rail-comparison'
import { railTrial } from '../fixtures/rail-trial'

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
  expect(results.map((result) => result.effect)).toEqual(['running', 'neutral', 'reverse'])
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
  expect(mismatch.rail_timing_minus_half_status).toBeUndefined()
  expect(mismatch.rail_timing_plus_half_model_exit_deg).toBeUndefined()
  expect(fields.rail_timing_minus_half_status).toBe('match')
  expect(fields.rail_timing_plus_half_status).toBe('match')
  expect(fields.rail_timing_minus_half_model_exit_deg).toBe(result.timing![0].exit)
  expect(fields.rail_timing_plus_half_delta_exit_deg).toBe(result.timing![2].deltaExit)
  expect(railFields(reading).rail_entry_deg).toBe(reading.entry.angle)
  expect(Object.values(railFields()).every((cell) => cell === undefined)).toBe(true)
})

it('reproduces the 30 fps rail sample timing offset (+0.45 frame) and ±0.5 frame bounds', () => {
  const { setup, video } = railTrial()
  const shot = practice(setup)
  const hit = shot.events[0]
  const sampleFps = 30
  const strikeFrame = 15
  const bounceFrame = 36
  const exactOffset = strikeFrame + hit.before.time * sampleFps - bounceFrame
  expect(exactOffset).toBeCloseTo(0.45, 2)

  // Sample exact simulated centers at clip frame times [30, 35, 38, 43].
  const frames: RailReading['frames'] = [30, 35, 38, 43]
  const exactCheck = measureRail({
    rail: 'right',
    frame: bounceFrame,
    frames,
    fps: sampleFps,
    strikeFrame,
    object: setup.object,
    uncertaintyCm: 1,
    marks: frames.map((f) => ({
      time: f / sampleFps,
      position: videoCenter(shot, (f - strikeFrame) / sampleFps)!,
    })),
    contacts: [],
  })
  if (!exactCheck.ok) throw new Error(exactCheck.reason)
  const reading = exactCheck.reading
  expect(reading.exit.angle).toBeCloseTo(56.11, 2)

  const compared = compareRail(reading, shot, sampleFps)
  expect(compared.status).toBe('match')
  expect(compared.entry).toBeCloseTo(30, 6)
  expect(compared.exit).toBeCloseTo(58.02, 2)
  expect(compared.deltaExit).toBeCloseTo(reading.exit.angle - compared.exit!, 10)
  expect(compared.timing?.map((row) => row.offset)).toEqual([-0.5, 0, 0.5])
  const [minusHalf, nominal, plusHalf] = compared.timing!
  expect(nominal).toEqual({
    offset: 0,
    status: 'match',
    entry: compared.entry,
    exit: compared.exit,
    deltaEntry: compared.deltaEntry,
    deltaExit: compared.deltaExit,
  })
  expect(minusHalf.status).toBe('match')
  expect(plusHalf.status).toBe('match')
  // Entry is straight at 30°, so shifting contact time does not change entry angle.
  expect(minusHalf.entry).toBeCloseTo(30, 6)
  expect(plusHalf.entry).toBeCloseTo(30, 6)
  // Exit turns under cloth friction: +0.5 moves earlier toward impact (smaller angle, near 56.1°),
  // while -0.5 moves later after impact (larger angle).
  expect(plusHalf.exit!).toBeLessThan(nominal.exit!)
  expect(nominal.exit!).toBeLessThan(minusHalf.exit!)
  expect(plusHalf.exit!).toBeCloseTo(55.9, 1)

  const atKnownOffset = compareRailOffset(reading, shot, sampleFps, 0.45)
  expect(atKnownOffset?.status).toBe('match')
  expect(atKnownOffset?.exit).toBeCloseTo(reading.exit.angle, 1)
  const atExactOffset = compareRailOffset(reading, shot, sampleFps, exactOffset)
  expect(atExactOffset?.status).toBe('match')
  expect(atExactOffset?.deltaExit).toBeCloseTo(0, 9)

  // Also check the rounded fixture points retain the fixed nominal comparison.
  const fixtureResult = compareRail(video.rail, shot, video.fps)
  expect(fixtureResult.status).toBe('match')
  expect(fixtureResult.timing?.every((row) => row.status === 'match')).toBe(true)
  expect(fixtureResult.timing![1].exit).toBe(fixtureResult.exit)
})

it('shows zero timing sensitivity on straight paths and shrinks sensitivity as frame rate rises', () => {
  // Pure straight shot toward the far rail (zero sidespin, straight entry and exit).
  const straightSetup = { ...left, angle: 0, tip: vec() }
  const straightShot = practice(straightSetup)
  const straightHit = straightShot.events[0]
  expect(straightHit.rail).toBe('far')
  const straightReading = recorded(straightShot, 0)
  const straightResult = compareRail(straightReading, straightShot, fps)
  expect(straightResult.status).toBe('match')
  for (const sample of straightResult.timing!) {
    expect(sample.status).toBe('match')
    expect(sample.entry).toBeCloseTo(0, 9)
    expect(sample.exit).toBeCloseTo(0, 9)
  }

  // On the turning left-spin rebound, compare the same physical chord durations (~0.17s) across FPS.
  const hit = running.events[0]
  const spreads = [24, 30, 60, 120].map((rate) => {
    const H = Math.round(rate * 2)
    const span = Math.round(rate * (5 / 30))
    const gap = Math.max(1, Math.round(rate * (2 / 30)))
    const frames: RailReading['frames'] = [H - gap - span, H - gap, H + gap, H + gap + span]
    const check = measureRail({
      rail: 'right',
      frame: H,
      frames,
      fps: rate,
      strikeFrame: 0,
      object: left.object,
      uncertaintyCm: 0.1,
      marks: frames.map((f) => ({
        time: f / rate,
        position: videoCenter(running, hit.before.time + (f - H) / rate)!,
      })),
      contacts: [],
    })
    if (!check.ok) throw new Error(check.reason)
    const res = compareRail(check.reading, running, rate)
    expect(res.status).toBe('match')
    const [lo, , hi] = res.timing!
    expect(lo.status).toBe('match')
    expect(hi.status).toBe('match')
    return Math.abs(lo.exit! - hi.exit!)
  })
  expect(spreads[0]).toBeGreaterThan(spreads[1])
  expect(spreads[1]).toBeGreaterThan(spreads[2])
  expect(spreads[2]).toBeGreaterThan(spreads[3])
})

it('marks individual shifted windows unavailable on neighboring contacts or bounds without rescuing failures', () => {
  const reading = recorded(running)
  const hit = running.events[0]
  const [aOffset, , , dOffset] = reading.frames.map((f) => f - reading.frame)

  // Earlier cue contact falls inside the +0.5 shifted window (earlier solver time) only.
  const earlierTime = hit.before.time + (aOffset - 0.3) / fps
  const earlier = { ...hit, before: { ...hit.before, time: earlierTime } }
  const withEarlier = compareRail(
    { ...reading, previous: [{ frame: reading.frames[0] - 1, kind: 'right' }] },
    { ...running, events: [earlier, hit] },
    fps,
  )
  expect(withEarlier.status).toBe('match')
  expect(withEarlier.timing![0].status).toBe('match')
  expect(withEarlier.timing![1].status).toBe('match')
  expect(withEarlier.timing![2]).toEqual({ offset: 0.5, status: 'window' })
  const earlierFields = railFields(reading, withEarlier)
  expect(earlierFields.rail_timing_plus_half_status).toBe('window')
  expect(earlierFields.rail_timing_plus_half_model_exit_deg).toBeUndefined()
  expect(earlierFields.rail_timing_plus_half_delta_exit_deg).toBeUndefined()
  expect(earlierFields.rail_timing_minus_half_model_exit_deg).toBe(withEarlier.timing![0].exit)

  // Later cue contact falls inside the -0.5 shifted window (later solver time) only.
  const laterTime = hit.before.time + (dOffset + 0.3) / fps
  const later = { ...hit, before: { ...hit.before, time: laterTime } }
  const withLater = compareRail(reading, { ...running, events: [hit, later] }, fps)
  expect(withLater.status).toBe('match')
  expect(withLater.timing![0]).toEqual({ offset: -0.5, status: 'window' })
  expect(withLater.timing![1].status).toBe('match')
  expect(withLater.timing![2].status).toBe('match')

  // Unfinished solver ending strictly between d(0) and d(-0.5) invalidates -0.5 only.
  const cutoff = hit.before.time + (dOffset + 0.25) / fps
  const cutoffCue = videoCenter(running, cutoff)!
  const lastFrame = running.frames.findLast((f) => f.time < cutoff)!
  const truncated: Result = {
    ...running,
    status: 'interrupted',
    frames: [
      ...running.frames.filter((f) => f.time < cutoff),
      { ...lastFrame, time: cutoff, cue: { ...lastFrame.cue, p: cutoffCue } },
    ],
  }
  const truncRes = compareRail(reading, truncated, fps)
  expect(truncRes.status).toBe('match')
  expect(truncRes.timing![0]).toEqual({ offset: -0.5, status: 'window' })
  expect(truncRes.timing![2].status).toBe('match')

  // Shifted window starting before solver t=0 invalidates +0.5 only.
  const startCut = hit.before.time + (aOffset - 0.25) / fps
  const startCue = videoCenter(running, startCut)!
  const firstAfter = running.frames.find((f) => f.time > startCut)!
  const shiftedStartShot: Result = {
    ...running,
    frames: [
      { ...firstAfter, time: 0, cue: { ...firstAfter.cue, p: startCue } },
      ...running.frames
        .filter((f) => f.time > startCut)
        .map((f) => ({ ...f, time: f.time - startCut })),
    ],
    events: running.events.map((e) => ({
      ...e,
      before: { ...e.before, time: e.before.time - startCut },
      after: { ...e.after, time: e.after.time - startCut },
    })),
  }
  const startRes = compareRail(reading, shiftedStartShot, fps)
  expect(startRes.status).toBe('match')
  expect(startRes.timing![0].status).toBe('match')
  expect(startRes.timing![2]).toEqual({ offset: 0.5, status: 'window' })

  // A missing or mismatched contact cannot be rescued by shifting time.
  expect(compareRail({ ...reading, rail: 'far' }, running, fps).timing).toBeUndefined()
  expect(compareRailOffset({ ...reading, rail: 'far' }, running, fps, 0.5)).toBeUndefined()
  expect(compareRail(reading, { ...running, events: [] }, fps).timing).toBeUndefined()
  expect(compareRailOffset(reading, { ...running, events: [] }, fps, -0.5)).toBeUndefined()
})
