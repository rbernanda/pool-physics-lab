import { expect, it } from 'vitest'
import { modelVersion, vec } from '@/physics/model'
import { practice, straight } from '@/domain/practice'
import { compareVideo, type Mark } from '@/features/video/analysis'
import { videoCsv, type VideoData } from '@/features/video/csv'
import { compareRail } from '@/domain/rail-comparison'
import { fittedTrial } from '../../fixtures/fitted-speed'
import { railTrial } from '../../fixtures/rail-trial'

const setup = straight('stop')
type Clip = Omit<VideoData, 'rows' | 'solverStatus'> & { marks: Mark[] }
const clip: Clip = {
  source: 'user_clip',
  setup,
  fps: 29.97,
  start: 1.25,
  corners: [vec(0.05, 0.95), vec(0.95, 0.95), vec(0.75, 0.1), vec(0.25, 0.1)],
  uncertaintyCm: 1,
  prediction: [vec(0, 1.7), vec(0.8, 1.7), vec(0.8, 2)],
  marks: [
    { time: 1.25, position: vec(0.45, 1.69) },
    { time: 1.272, position: vec(0.5, 1.7) },
  ],
}

function exportClip(data: Clip) {
  const shot = practice(data.setup)
  const { rows } = compareVideo(
    shot,
    data.start,
    data.marks,
    data.prediction,
    data.uncertaintyCm,
    data.speed && data.speed.endFrame / data.fps,
  )
  return videoCsv({ ...data, solverStatus: shot.status, rows })
}
function records(data: Clip) {
  const csv = exportClip(data)
  expect(csv.endsWith('\r\n')).toBe(true)
  const [header, ...lines] = csv.slice(0, -2).split('\r\n')
  const names = header.split(',')
  expect(names.length).toBe(new Set(names).size)
  return lines.map((line) => {
    const cells = line.split(',')
    expect(cells).toHaveLength(names.length)
    return Object.fromEntries(names.map((key, i) => [key, cells[i]]))
  })
}

it('exports SI setup, normalized calibration and the full drawing once without private fields', () => {
  const extra = {
    ...clip,
    filename: 'private.mov',
    notes: 'private notes',
    setup: { ...setup, name: 'private shot' },
  }
  const [a, b] = records(extra)
  expect(a).toMatchObject({
    clip_source: 'user_clip',
    model_status: 'paired',
    model_version: modelVersion,
    solver_status: 'rest',
    fps: '29.97',
    start_s: '1.25',
    uncertainty_cm: '1',
    cue_start_x_m: String(setup.cue.x),
    object_start_y_m: String(setup.object.y),
    aim_rad: String(setup.angle),
    tip_x_radii: '0',
    tip_y_radii: String(setup.tip.y),
    start_speed_m_s: '2.1',
    speed_method: 'manual',
    speed_fit_interval: '0',
    original_speed_m_s: '',
    average_speed_m_s: '',
    speed_end_frame: '',
    first_contact_frame: '',
    slide: '0.2',
    near_left_x_norm: '0.05',
    near_right_y_norm: '0.95',
    far_right_x_norm: '0.75',
    far_left_x_norm: '0.25',
    prediction_xy_m: '0 1.7|0.8 1.7|0.8 2',
  })
  expect(b.prediction_xy_m).toBe('')
  expect(exportClip(extra)).not.toContain('private')
  expect(exportClip(extra)).toBe(exportClip(clip))
  expect(records({ ...clip, marks: [] })).toEqual([])
})

it('exports the speed interval, original input and applied launch with each video mark', () => {
  const { video, setup } = fittedTrial()
  const { fps, strikeFrame, speed } = video
  const start = strikeFrame / fps
  const data = records({
    ...clip,
    setup,
    fps,
    start,
    speed,
    marks: [
      { time: (strikeFrame - 1) / fps, position: speed.start },
      { time: start, position: speed.start },
      { time: (strikeFrame + 1) / fps, position: vec(0.47, 1.74) },
      { time: speed.endFrame / fps, position: speed.end },
      { time: (speed.endFrame + 1) / fps, position: vec(0.61, 1.88) },
    ],
  })
  expect(data.map((row) => row.speed_fit_interval)).toEqual(['0', '1', '1', '1', '0'])
  expect(data[3].model_distance_cm).not.toBe('')
  expect(data[3].drawing_distance_cm).not.toBe('')
  for (const row of data) {
    expect(row).toMatchObject({
      speed_method: 'cloth-1',
      start_speed_m_s: String(setup.speed),
      original_speed_m_s: String(speed.originalSpeed),
      average_speed_m_s: String(speed.average),
      start_s: '0.5',
      speed_end_frame: '18',
      speed_start_x_m: String(speed.start.x),
      speed_start_y_m: String(speed.start.y),
      speed_end_x_m: String(speed.end.x),
      speed_end_y_m: String(speed.end.y),
      first_contact_frame: '20',
    })
  }
})

it('retains absolute and relative times without rounding to the configured FPS', () => {
  const [a, b] = records(clip)
  expect(a).toMatchObject({
    clip_time_s: '1.25',
    elapsed_s: '0',
    mark: 'position',
    observed_x_m: '0.45',
    observed_y_m: '1.69',
    model_x_m: String(setup.cue.x),
    model_y_m: String(setup.cue.y),
    model_within_uncertainty: '0',
    drawing_within_uncertainty: '1',
  })
  expect(+a.model_dx_cm).toBeCloseTo(3, 12)
  expect(+a.drawing_dy_cm).toBeCloseTo(-1, 12)
  expect(+b.clip_time_s).toBe(1.272)
  expect(+b.elapsed_s).toBe(1.272 - clip.start)
  expect(+b.drawing_distance_cm).toBeCloseTo(0, 12)
  const result = compareVideo(
    practice(setup),
    clip.start,
    clip.marks,
    clip.prediction,
    clip.uncertaintyCm,
  )
  expect(+b.model_distance_cm).toBe(result.rows[1].model!.distanceCm)
  expect(+b.drawing_x_m).toBe(result.rows[1].drawing!.point.x)
})

it('keeps gap reasons, preserves observation order and suppresses invalid pairs around a cut', () => {
  const lines = records({
    ...clip,
    marks: [
      { time: 0, position: vec(0, 0) },
      { time: 1.26, gap: 'occluded' },
      { time: 1.27, gap: 'missing' },
      { time: 1.5, position: vec(0.1, 1) },
      { time: 1.4, gap: 'cut' },
      { time: 1.3, position: vec(0.4, 1.7) },
    ],
  })
  expect(lines.map((row) => row.model_status)).toEqual([
    'before_strike',
    'gap',
    'gap',
    'camera_cut',
    'camera_cut',
    'paired',
  ])
  expect(lines.map((row) => row.mark)).toEqual([
    'position',
    'occluded',
    'missing',
    'position',
    'cut',
    'position',
  ])
  expect(lines.map((row) => row.observed_x_m)).toEqual(['0', '', '', '0.1', '', '0.4'])
  for (const row of lines.slice(0, -1)) {
    for (const side of ['model', 'drawing'])
      for (const field of ['x_m', 'y_m', 'dx_cm', 'dy_cm', 'distance_cm', 'within_uncertainty'])
        expect(row[side + '_' + field]).toBe('')
  }
  expect(lines.at(-1)!.model_x_m).not.toBe('')
})

it('keeps unavailable distance and uncertainty cells blank even when the other side is comparable', () => {
  const invalid = { ...clip, prediction: [], uncertaintyCm: NaN }
  const [a] = records(invalid)
  expect(a).toMatchObject({
    uncertainty_cm: '',
    drawing_distance_cm: '',
    drawing_within_uncertainty: '',
    model_within_uncertainty: '',
  })
  expect(+a.model_distance_cm).toBeCloseTo(3, 12)
  expect(exportClip(invalid)).not.toMatch(/NaN|undefined|Infinity/)
})

it('repeats a locked rail measurement on every mark and leaves unpaired model angles blank', () => {
  const { setup, video } = railTrial()
  const { rail, fps, strikeFrame } = video
  const shot = practice(setup)
  const input = {
    ...clip,
    setup,
    fps,
    start: strikeFrame / fps,
    rail,
    marks: rail.frames.map((frame, i) => ({ time: frame / fps, position: rail.points[i] })),
  }
  const railComparison = compareRail(rail, shot, fps)
  const data = records({ ...input, railComparison })
  expect(data).toHaveLength(4)
  for (const [i, row] of data.entries()) {
    expect(row).toMatchObject({
      rail_side: 'right',
      rail_frame: '36',
      rail_status: 'match',
      rail_entry_deg: String(rail.entry.angle),
      rail_model_entry_deg: String(railComparison.entry),
      rail_delta_entry_deg: String(railComparison.deltaEntry),
      rail_timing_minus_half_status: 'match',
      rail_timing_minus_half_model_exit_deg: String(railComparison.timing![0].exit),
      rail_timing_plus_half_status: 'match',
      rail_timing_plus_half_delta_exit_deg: String(railComparison.timing![2].deltaExit),
      rail_exit_low_deg: String(rail.exit.low),
      rail_exit_high_deg: String(rail.exit.high),
      rail_4_frame: '43',
      observed_x_m: String(rail.points[i].x),
      observed_y_m: String(rail.points[i].y),
    })
  }
  const [mismatch] = records({ ...input, railComparison: { status: 'mismatch', actual: 'left' } })
  expect(mismatch).toMatchObject({
    rail_side: 'right',
    rail_status: 'mismatch',
    rail_model_actual: 'left',
    rail_entry_deg: String(rail.entry.angle),
    rail_model_entry_deg: '',
    rail_delta_entry_deg: '',
    rail_model_exit_deg: '',
    rail_delta_exit_deg: '',
    rail_timing_minus_half_status: '',
    rail_timing_plus_half_model_exit_deg: '',
  })
  const [unlocked] = records({ ...input, rail: undefined, railComparison })
  expect(unlocked).toMatchObject({
    rail_side: '',
    rail_status: '',
    rail_1_frame: '',
    rail_entry_deg: '',
    rail_model_exit_deg: '',
    rail_timing_minus_half_status: '',
    rail_timing_plus_half_delta_exit_deg: '',
  })
})
