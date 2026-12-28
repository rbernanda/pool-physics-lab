import { modelVersion, type Point, type Result } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { withinUncertainty } from '@/features/validation/analysis'
import { inSpeedFit, type VideoRow } from './analysis'
import type { RailReading } from './rail'
import { railFields, type RailComparison } from './rail-comparison'
import { speedFields, type SpeedEvidence } from './speed'

export type VideoData = {
  source: 'synthetic_sample' | 'user_clip'
  setup: Setup
  speed?: SpeedEvidence
  rail?: RailReading
  railComparison?: RailComparison
  fps: number
  start: number
  corners: readonly Point[]
  uncertaintyCm: number
  prediction: readonly Point[]
  solverStatus: Result['status']
  rows: readonly VideoRow[]
}

type Columns = Record<string, (row: VideoRow) => string | number | undefined>

function comparison(side: 'model' | 'drawing', radius: number): Columns {
  return {
    [side + '_x_m']: (r) => r[side]?.point.x,
    [side + '_y_m']: (r) => r[side]?.point.y,
    [side + '_dx_cm']: (r) => r[side]?.dxCm,
    [side + '_dy_cm']: (r) => r[side]?.dyCm,
    [side + '_distance_cm']: (r) => r[side]?.distanceCm,
    [side + '_within_uncertainty']: (r) => {
      const error = r[side]
      if (error && Number.isFinite(radius) && radius >= 0)
        return Number(withinUncertainty(error.distanceCm, radius))
    },
  }
}

function encode(value: string | number | undefined) {
  if (typeof value === 'number' && !Number.isFinite(value)) return ''
  return value ?? ''
}

/** One row per observed center or gap. Preserve the ordered polyline once in
 * the first row to bound file size. Fields contain only numbers, fixed codes
 * and "x y|x y" point pairs, independent of the active UI language. */
export function videoCsv({
  source,
  setup,
  speed,
  rail,
  railComparison,
  fps,
  start,
  corners,
  uncertaintyCm,
  prediction,
  solverStatus,
  rows,
}: VideoData): string {
  const inputs: Record<string, number | string | undefined> = {
    clip_source: source,
    model_version: modelVersion,
    solver_status: solverStatus,
    fps,
    start_s: start,
    uncertainty_cm: uncertaintyCm,
    cue_start_x_m: setup.cue.x,
    cue_start_y_m: setup.cue.y,
    object_start_x_m: setup.object.x,
    object_start_y_m: setup.object.y,
    aim_rad: setup.angle,
    start_speed_m_s: setup.speed,
    tip_x_radii: setup.tip.x,
    tip_y_radii: setup.tip.y,
    slide: setup.slide,
    ...speedFields(speed),
  }
  const names = ['near_left', 'near_right', 'far_right', 'far_left']
  names.forEach((name, i) => {
    inputs[name + '_x_norm'] = corners[i]?.x
    inputs[name + '_y_norm'] = corners[i]?.y
  })
  const path = prediction.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))
    ? prediction.map(({ x, y }) => x + ' ' + y).join('|')
    : ''
  const fitEndTime = speed && speed.endFrame / fps
  const columns: Columns = {
    clip_time_s: ({ mark }) => mark.time,
    elapsed_s: ({ mark }) => mark.time - start,
    speed_fit_interval: ({ mark }) => Number(inSpeedFit(mark.time, start, fitEndTime)),
    mark: ({ mark }) => ('gap' in mark ? mark.gap : 'position'),
    model_status: ({ modelStatus }) => modelStatus,
    observed_x_m: ({ mark }) => ('position' in mark ? mark.position.x : undefined),
    observed_y_m: ({ mark }) => ('position' in mark ? mark.position.y : undefined),
    ...comparison('model', uncertaintyCm),
    ...comparison('drawing', uncertaintyCm),
  }
  const rebound = railFields(rail, rail && railComparison)
  const header = [
    ...Object.keys(inputs),
    'prediction_xy_m',
    ...Object.keys(columns),
    ...Object.keys(rebound),
  ].join(',')
  const fields = Object.values(columns)
  const prefix = Object.values(inputs).map(encode)
  const suffix = Object.values(rebound).map(encode)
  const lines = rows.map((row, i) =>
    [...prefix, i === 0 ? path : '', ...fields.map((get) => encode(get(row))), ...suffix].join(','),
  )
  return [header, ...lines].join('\r\n') + '\r\n'
}
