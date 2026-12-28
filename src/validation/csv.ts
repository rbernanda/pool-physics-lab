import { modelVersion, type Result } from '../physics/model'
import { practice } from '../practice'
import { speedFields } from '../video/speed'
import {
  compareReadings,
  predictions,
  reading,
  type Reading,
  withinUncertainty,
  type Comparison,
} from './analysis'
import type { Observations, Trial } from './types'

type Cell = string | number | undefined
type Forecast = { status?: Result['status']; predicted: Observations }
type Row = {
  trial: Trial
  status?: Result['status']
  observed: Reading
  predicted: Reading
  error: Comparison
}

type Columns = Record<string, (row: Row) => Cell>
function readings(side: 'observed' | 'predicted'): Columns {
  return {
    [side + '_key']: (row) => row[side].key,
    [side + '_x_m']: (row) => row[side].position?.x,
    [side + '_y_m']: (row) => row[side].position?.y,
    [side + '_entry_speed_m_s']: (row) => row[side].entrySpeed,
    [side + '_entry_angle_deg']: (row) => row[side].entryAngle,
    [side + '_spin_z_rpm']: (row) => row[side].spinZ,
    [side + '_rebound_deg']: (row) =>
      row[side].key?.includes(':rail:') ? row[side].exitAngle : undefined,
    [side + '_throw_deg']: (row) => (row[side].key === 'ball' ? row[side].exitAngle : undefined),
  }
}

// Keep the checks on one row so grouping by marker counts each strike once.
function restFrame(index: 0 | 1 | 2): Columns {
  const name = 'rest_' + (index + 1)
  return {
    [name + '_frame']: (r) => r.trial.video?.frames[index].frame,
    [name + '_x_m']: (r) => r.trial.video?.frames[index].position.x,
    [name + '_y_m']: (r) => r.trial.video?.frames[index].position.y,
  }
}

const columns: Columns = {
  trial_id: (r) => r.trial.id,
  date_ms: (r) => r.trial.dateMs,
  model_version: (r) => r.trial.modelVersion,
  protocol: (r) => r.trial.protocol,
  sample: (r) => r.trial.sample,
  equipment: (r) => r.trial.equipment,
  surface: (r) => r.trial.surface,
  uncertainty_cm: (r) => r.trial.uncertaintyCm,
  cue_start_x_m: (r) => r.trial.setup.cue.x,
  cue_start_y_m: (r) => r.trial.setup.cue.y,
  object_start_x_m: (r) => r.trial.setup.object.x,
  object_start_y_m: (r) => r.trial.setup.object.y,
  aim_rad: (r) => r.trial.setup.angle,
  start_speed_m_s: (r) => r.trial.setup.speed,
  tip_x_radii: (r) => r.trial.setup.tip.x,
  tip_y_radii: (r) => r.trial.setup.tip.y,
  slide: (r) => r.trial.setup.slide,
  solver_status: (r) => r.status,
  marker: (r) => (typeof r.error.marker === 'number' ? 'contact' : r.error.marker),
  event_order: (r) => (typeof r.error.marker === 'number' ? r.error.marker : undefined),
  comparison: (r) => r.error.status,
  ...readings('observed'),
  ...readings('predicted'),
  dx_cm: (r) => r.error.dxCm,
  dy_cm: (r) => r.error.dyCm,
  distance_cm: (r) => r.error.distanceCm,
  within_uncertainty: (r) =>
    r.error.distanceCm === undefined
      ? undefined
      : Number(withinUncertainty(r.error.distanceCm, r.trial.uncertaintyCm)),
  error_entry_speed_m_s: (r) => r.error.entrySpeed,
  error_entry_angle_deg: (r) => r.error.entryAngle,
  error_spin_z_rpm: (r) => r.error.spinZ,
  error_rebound_deg: (r) => (r.observed.key?.includes(':rail:') ? r.error.exitAngle : undefined),
  error_throw_deg: (r) => (r.observed.key === 'ball' ? r.error.exitAngle : undefined),
  source: (r) => r.trial.video?.source ?? 'manual',
  video_fps: (r) => r.trial.video?.fps,
  strike_frame: (r) => r.trial.video?.strikeFrame,
  strike_time_s: ({ trial: { video } }) => video && video.strikeFrame / video.fps,
  finish_frame: (r) => r.trial.video?.frames[2].frame,
  finish_time_s: ({ trial: { video } }) => video && video.frames[2].frame / video.fps,
  supporting_frames: (r) => r.trial.video?.frames.length,
  ...restFrame(0),
  ...restFrame(1),
  ...restFrame(2),
}

function encode(value: Cell): string {
  if (value === undefined) return ''
  if (typeof value === 'number') return String(value)
  // Quotes alone do not prevent spreadsheet programs from evaluating a cell.
  // Escape formula-like text without altering signed numeric measurements.
  const unsafe = /^[\t\r\n]|^[\s\p{C}]*[=+@\-＝＋＠－]/u.test(value)
  const text = unsafe ? "'" + value : value
  return /[",;\t\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
}

/** One row per observed marker. Only run the current engine against its own
 * inputs, once per distinct setup. Historical measurements remain exportable. */
export function trialsCsv(trials: Trial[]): string {
  const cache = new Map<string, Forecast>()
  const speedKeys = Object.keys(speedFields())
  const lines = [[...Object.keys(columns), ...speedKeys].join(',')]
  const getters = Object.values(columns)
  for (const trial of trials) {
    let forecast: Forecast = { predicted: { contacts: [] } }
    if (trial.modelVersion === modelVersion) {
      const key = JSON.stringify(trial.setup)
      const cached = cache.get(key)
      if (cached) forecast = cached
      else {
        const shot = practice(trial.setup)
        forecast = { status: shot.status, predicted: predictions(shot) }
        cache.set(key, forecast)
      }
    }
    const speed = speedFields(trial.video?.speed)
    const speedCells = speedKeys.map((key) => encode(speed[key]))
    for (const error of compareReadings(trial, forecast.predicted)) {
      const row = {
        trial,
        status: forecast.status,
        observed: reading(trial, error.marker),
        predicted: reading(forecast.predicted, error.marker),
        error,
      }
      lines.push([...getters.map((get) => encode(get(row))), ...speedCells].join(','))
    }
  }
  return lines.join('\r\n') + '\r\n'
}
