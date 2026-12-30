import { expect, it } from 'vitest'
import { modelVersion, vec } from '@/physics/model'
import { practice } from '@/domain/practice'
import { predictions } from '@/features/validation/analysis'
import { trialsCsv } from '@/features/validation/csv'
import { protocolSetup } from '@/domain/protocols'
import type { Trial } from '@/features/validation/types'
import { fittedTrial } from '../../fixtures/fitted-speed'
import { railTrial } from '../../fixtures/rail-trial'

const base: Trial = {
  id: 'run-1',
  dateMs: 123,
  modelVersion,
  protocol: 'cut',
  setup: protocolSetup('cut'),
  equipment: 'Table 1',
  surface: 'Cloth B',
  sample: 'holdout',
  uncertaintyCm: 1,
  contacts: [],
}

// These fixtures have simple tokens. Quoted text has a separate literal check.
function rows(...trials: Trial[]) {
  const [header, ...lines] = trialsCsv(trials).trimEnd().split('\r\n')
  const names = header.split(',')
  expect(names).toHaveLength(new Set(names).size)
  return lines.map((line) => {
    const cells = line.split(',')
    expect(cells).toHaveLength(names.length)
    return Object.fromEntries(names.map((name, i) => [name, cells[i]]))
  })
}

it('exports measured trial inputs and signed errors per marker with explicit units', () => {
  const p = predictions(practice(base.setup))
  const first = p.contacts[0]
  const observed = {
    order: 1,
    key: 'ball' as const,
    spinZ: 0,
    exitAngle: -2,
    position: vec(first.position!.x + 0.01, first.position!.y),
  }
  const rest = vec(0.72, 1.3)
  const trial = { ...base, contacts: [observed], cueRest: rest }
  const [hit, end] = rows(trial)
  expect(hit).toMatchObject({
    trial_id: 'run-1',
    date_ms: '123',
    model_version: modelVersion,
    sample: 'holdout',
    equipment: 'Table 1',
    surface: 'Cloth B',
    protocol: 'cut',
    uncertainty_cm: '1',
    solver_status: 'rest',
    cue_start_x_m: String(base.setup.cue.x),
    object_start_y_m: String(base.setup.object.y),
    aim_rad: '0',
    tip_x_radii: '0',
    tip_y_radii: '0',
    start_speed_m_s: '1',
    slide: '0.2',
    marker: 'contact',
    event_order: '1',
    comparison: 'match',
    observed_key: 'ball',
    predicted_key: 'ball',
    observed_spin_z_rpm: '0',
    error_spin_z_rpm: '0',
    observed_entry_angle_deg: '',
    error_entry_angle_deg: '',
    observed_throw_deg: '-2',
    predicted_throw_deg: String(first.exitAngle),
    error_rebound_deg: '',
    within_uncertainty: '1',
  })
  expect(+hit.error_throw_deg).toBe(observed.exitAngle - first.exitAngle!)
  expect(+hit.dx_cm).toBeCloseTo(1, 12)
  expect(end).toMatchObject({
    marker: 'cueRest',
    event_order: '',
    observed_key: 'rest',
    predicted_key: 'rest',
    observed_x_m: '0.72',
    observed_y_m: '1.3',
    within_uncertainty: '0',
    error_throw_deg: '',
  })
  const cue = practice(base.setup).frames.at(-1)!.cue
  expect(+end.dx_cm).toBe(100 * (rest.x - cue.p.x))
  expect(+end.dy_cm).toBe(100 * (rest.y - cue.p.y))
  expect(+end.distance_cm).toBe(Math.hypot(+end.dx_cm, +end.dy_cm))
  expect(trialsCsv([trial])).toBe(trialsCsv([trial]))
})

it('keeps measured and predicted values separate on a disagreement or old model', () => {
  const left: Trial = {
    ...base,
    sample: 'calibration',
    protocol: 'left',
    setup: protocolSetup('left'),
    contacts: [{ order: 1, key: 'cue:rail:right', entrySpeed: 0.65, exitAngle: 36, spinZ: -120 }],
  }
  const right: Trial = { ...left, id: 'run-2', protocol: 'right', setup: protocolSetup('right') }
  const other: Trial = {
    ...left,
    id: 'run-3',
    contacts: [{ order: 1, key: 'ball', exitAngle: -1 }],
    objectRest: 'pocket',
  }
  const archived: Trial = { ...left, id: 'run-4', modelVersion: 'old', cueRest: vec(0.5, 0.7) }
  const data = rows(left, right, other, archived)
  expect(data).toHaveLength(6)
  const [a, b, wrong, wrongRest, old, oldRest] = data
  expect(a).toMatchObject({
    sample: 'calibration',
    observed_spin_z_rpm: '-120',
    observed_rebound_deg: '36',
    predicted_throw_deg: '',
    error_throw_deg: '',
    within_uncertainty: '',
  })
  expect(+a.predicted_rebound_deg).toBeGreaterThan(+b.predicted_rebound_deg)
  expect(+a.error_rebound_deg).toBe(36 - Number(a.predicted_rebound_deg))
  expect(+a.error_entry_speed_m_s).toBe(0.65 - Number(a.predicted_entry_speed_m_s))
  expect(wrong).toMatchObject({
    comparison: 'mismatch',
    observed_key: 'ball',
    predicted_key: 'cue:rail:right',
    observed_throw_deg: '-1',
    error_throw_deg: '',
    error_rebound_deg: '',
  })
  expect(wrongRest).toMatchObject({
    marker: 'objectRest',
    comparison: 'mismatch',
    predicted_key: 'rest',
    observed_key: 'pocket',
    dx_cm: '',
  })
  expect(old).toMatchObject({
    model_version: 'old',
    solver_status: '',
    comparison: 'unavailable',
    observed_rebound_deg: '36',
    predicted_rebound_deg: '',
    error_rebound_deg: '',
  })
  expect(oldRest).toMatchObject({
    comparison: 'unavailable',
    observed_x_m: '0.5',
    predicted_x_m: '',
    distance_cm: '',
  })
})

it('retains sparse contact order and categorical pockets without inventing coordinates', () => {
  const [pot, end] = rows({
    ...base,
    protocol: 'draw',
    setup: protocolSetup('draw'),
    contacts: [{ order: 2, key: 'object:pocket:far' }],
    objectRest: 'pocket',
  })
  expect(pot).toMatchObject({
    comparison: 'match',
    event_order: '2',
    predicted_key: 'object:pocket:far',
    observed_x_m: '',
    distance_cm: '',
  })
  expect(end).toMatchObject({
    comparison: 'match',
    observed_key: 'pocket',
    predicted_key: 'pocket',
    predicted_x_m: '',
    within_uncertainty: '',
  })
})

it('exports the source and three checks in a single finish row without the local clip id', () => {
  const clipId = 'f'.repeat(64)
  const trial: Trial = {
    ...base,
    cueRest: vec(0.53, 1.28),
    video: {
      source: 'user_clip',
      clipId,
      fps: 30,
      strikeFrame: 15,
      frames: [
        { frame: 30, position: vec(0.531, 1.279) },
        { frame: 33, position: vec(0.528, 1.28) },
        { frame: 36, position: vec(0.53, 1.28) },
      ],
    },
  }
  const result = rows(trial, { ...base, id: 'manual', cueRest: trial.cueRest })
  expect(result).toHaveLength(2)
  expect(result[0]).toMatchObject({
    source: 'user_clip',
    marker: 'cueRest',
    sample: 'holdout',
    observed_x_m: '0.53',
    observed_y_m: '1.28',
    video_fps: '30',
    strike_frame: '15',
    strike_time_s: '0.5',
    finish_frame: '36',
    finish_time_s: '1.2',
    supporting_frames: '3',
    rest_1_frame: '30',
    rest_1_x_m: '0.531',
    rest_1_y_m: '1.279',
    rest_2_frame: '33',
    rest_2_x_m: '0.528',
    rest_2_y_m: '1.28',
    rest_3_frame: '36',
    rest_3_x_m: '0.53',
    rest_3_y_m: '1.28',
  })
  expect(result[1]).toMatchObject({
    source: 'manual',
    video_fps: '',
    strike_frame: '',
    finish_frame: '',
    supporting_frames: '',
    rest_1_x_m: '',
  })
  expect(trialsCsv([trial])).not.toContain(clipId)
  expect(rows({ ...trial, modelVersion: 'old' })[0]).toMatchObject({
    comparison: 'unavailable',
    source: 'user_clip',
    observed_x_m: '0.53',
    rest_2_y_m: '1.28',
    finish_time_s: '1.2',
    distance_cm: '',
  })
})

it('exports a fitted launch with its single finish row and keeps manual evidence cells blank', () => {
  const fitted = fittedTrial()
  const {
    video: { speed },
    setup,
  } = fitted
  const data = rows(fitted, { ...fitted, id: 'manual', video: undefined })
  expect(data).toHaveLength(2)
  expect(data[0]).toMatchObject({
    marker: 'cueRest',
    source: 'user_clip',
    speed_method: 'cloth-1',
    start_speed_m_s: String(setup.speed),
    original_speed_m_s: String(speed.originalSpeed),
    average_speed_m_s: String(speed.average),
    strike_frame: '15',
    speed_end_frame: '18',
    speed_start_x_m: String(speed.start.x),
    speed_start_y_m: String(speed.start.y),
    speed_end_x_m: String(speed.end.x),
    speed_end_y_m: String(speed.end.y),
    first_contact_frame: '20',
    supporting_frames: '3',
    finish_frame: '66',
  })
  expect(data[1]).toMatchObject({
    speed_method: 'manual',
    start_speed_m_s: String(setup.speed),
    original_speed_m_s: '',
    average_speed_m_s: '',
    speed_end_frame: '',
    first_contact_frame: '',
  })
  expect(trialsCsv([fitted])).not.toContain(fitted.video.clipId)
})

it('quotes delimiters and neutralizes formula-like text without converting negative numbers', () => {
  const trial = {
    ...base,
    equipment: 'A, "B"\r\nC',
    surface: '=1+1',
    contacts: [{ order: 1, key: 'ball' as const, spinZ: -2 }],
  }
  const csv = trialsCsv([trial])
  expect(csv).toContain(`,"A, ""B""\r\nC",'=1+1,`)
  expect(csv).toContain(',-2,')
  for (const surface of ['-1', '+1', '@test', '  =5', '＝0']) {
    expect(trialsCsv([{ ...trial, surface }])).toContain(",'" + surface + ',')
  }
  expect(trialsCsv([{ ...trial, surface: '\t=4' }])).toContain(`,"'\t=4",`)
  expect(rows()).toEqual([])
})

it('exports one finish per strike with independent rail comparisons for repeated setups and old models', () => {
  const first = railTrial()
  const changed = railTrial()
  changed.id = 'changed'
  changed.video.clipId = 'e'.repeat(64)
  changed.video.rail.previous.push({ frame: 25, kind: 'ball' })
  const old = { ...first, id: 'archive', modelVersion: 'old' }
  const manual = { ...first, id: 'manual', video: undefined }
  const data = rows(first, old, changed, manual)
  expect(data.map((row) => row.trial_id)).toEqual([first.id, old.id, changed.id, manual.id])
  for (const row of data)
    expect(row).toMatchObject({
      marker: 'cueRest',
      event_order: '',
      observed_rebound_deg: '',
      observed_entry_angle_deg: '',
    })
  const [matched, archived, mismatch, plain] = data
  const { rail } = first.video
  for (const row of [matched, archived, mismatch]) {
    expect(row).toMatchObject({
      rail_side: 'right',
      rail_frame: '36',
      rail_entry_deg: String(rail.entry.angle),
      rail_exit_deg: String(rail.exit.angle),
      rail_entry_low_deg: String(rail.entry.low),
      rail_exit_high_deg: String(rail.exit.high),
      rail_exit_direction: '1',
    })
    for (const [i, frame] of rail.frames.entries()) {
      const prefix = 'rail_' + (i + 1)
      expect(row[prefix + '_frame']).toBe(String(frame))
      expect(row[prefix + '_x_m']).toBe(String(rail.points[i].x))
      expect(row[prefix + '_y_m']).toBe(String(rail.points[i].y))
    }
  }
  expect(matched).toMatchObject({
    rail_status: 'match',
    rail_model_actual: 'right',
    rail_model_effect: 'running',
  })
  expect(+matched.rail_model_instant_exit_deg).toBeCloseTo(36.081, 2)
  expect(+matched.rail_model_exit_deg).toBeCloseTo(58.02, 1)
  expect(+matched.rail_delta_exit_deg).toBe(rail.exit.angle - Number(matched.rail_model_exit_deg))
  expect(matched.rail_timing_minus_half_status).toBe('match')
  expect(matched.rail_timing_plus_half_status).toBe('match')
  expect(+matched.rail_timing_plus_half_model_exit_deg).toBeLessThan(+matched.rail_model_exit_deg)
  expect(+matched.rail_timing_minus_half_model_exit_deg).toBeGreaterThan(
    +matched.rail_model_exit_deg,
  )
  expect(+matched.rail_timing_plus_half_delta_exit_deg).toBe(
    rail.exit.angle - Number(matched.rail_timing_plus_half_model_exit_deg),
  )
  expect(mismatch).toMatchObject({
    rail_status: 'mismatch',
    rail_model_actual: 'right',
    rail_previous: '25 ball',
    rail_previous_count: '1',
  })
  expect(archived).toMatchObject({
    rail_status: '',
    rail_model_actual: '',
    comparison: 'unavailable',
  })
  expect(plain).toMatchObject({
    rail_side: '',
    rail_status: '',
    rail_1_frame: '',
    rail_frame: '',
    rail_previous_count: '',
  })
  for (const row of [archived, mismatch, plain])
    expect(row).toMatchObject({
      rail_model_entry_deg: '',
      rail_model_instant_exit_deg: '',
      rail_delta_exit_deg: '',
      rail_timing_minus_half_status: '',
      rail_timing_minus_half_model_exit_deg: '',
      rail_timing_plus_half_status: '',
      rail_timing_plus_half_delta_exit_deg: '',
    })
  expect(trialsCsv([first])).not.toContain(first.video.clipId)
})
