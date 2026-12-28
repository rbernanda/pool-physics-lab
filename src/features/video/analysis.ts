import { type Point, type Result } from '@/physics/model'
import { closestOnSegment } from '@/physics/kinematics'
import { inSpeedFit, videoCenter, withinUncertainty, type Mark } from '@/domain/measurement'

export { inSpeedFit, videoCenter, type Mark }

export type Delta = { point: Point; dxCm: number; dyCm: number; distanceCm: number }
export type VideoRow = {
  mark: Mark
  model?: Delta
  drawing?: Delta
  modelStatus: 'paired' | 'gap' | 'before_strike' | 'camera_cut' | 'invalid' | 'unavailable'
}
export type Metrics = { n: number; meanCm?: number; rmseCm?: number; within: number }
export type VideoComparison = { rows: VideoRow[]; model: Metrics; drawing: Metrics }

function finite(p: Point) {
  return Number.isFinite(p.x) && Number.isFinite(p.y)
}

/** Minimize distance to finite polyline segments, preferring the earlier segment on ties. */
function nearest(position: Point, path: readonly Point[]): Point | undefined {
  let minimum = Infinity
  let point: Point | undefined
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    if (a.x === b.x && a.y === b.y) continue
    const candidate = closestOnSegment(position, a, b)
    if (candidate.distance < minimum) {
      minimum = candidate.distance
      point = candidate.point
    }
  }
  return point
}

/** Signed residuals use observed center minus the comparison point. */
function delta(observed: Point, point: Point): Delta {
  const dxCm = 100 * (observed.x - point.x),
    dyCm = 100 * (observed.y - point.y)
  return { point, dxCm, dyCm, distanceCm: Math.hypot(dxCm, dyCm) }
}

function metrics(rows: VideoRow[], side: 'model' | 'drawing', uncertaintyCm: number): Metrics {
  let n = 0,
    sum = 0,
    squared = 0,
    within = 0
  for (const row of rows) {
    const error = row[side]
    if (!error) continue
    n++
    sum += error.distanceCm
    squared += error.distanceCm ** 2
    if (
      Number.isFinite(uncertaintyCm) &&
      uncertaintyCm >= 0 &&
      withinUncertainty(error.distanceCm, uncertaintyCm)
    )
      within++
  }
  if (!n) return { n, within }
  return { n, within, meanCm: sum / n, rmseCm: Math.sqrt(squared / n) }
}

/** Preserve input order and gap annotations without interpolating across gaps. */
export function compareVideo(
  shot: Result,
  start: number,
  marks: readonly Mark[],
  prediction: readonly Point[],
  uncertaintyCm: number,
  fitEndTime?: number,
): VideoComparison {
  let end = Infinity
  for (const mark of marks) {
    if ('gap' in mark && mark.gap === 'cut' && mark.time >= start) end = Math.min(end, mark.time)
  }
  const validPath = prediction.every(finite)
  const rows = marks.map((mark): VideoRow => {
    if (!Number.isFinite(start) || !Number.isFinite(mark.time))
      return { mark, modelStatus: 'invalid' }
    if (mark.time < start) return { mark, modelStatus: 'before_strike' }
    if (mark.time >= end) return { mark, modelStatus: 'camera_cut' }
    if ('gap' in mark) return { mark, modelStatus: 'gap' }
    if (!finite(mark.position)) return { mark, modelStatus: 'invalid' }
    const model = videoCenter(shot, mark.time - start)
    const row: VideoRow = { mark, modelStatus: model ? 'paired' : 'unavailable' }
    if (model) row.model = delta(mark.position, model)
    const drawing = validPath && nearest(mark.position, prediction)
    if (drawing) row.drawing = delta(mark.position, drawing)
    return row
  })
  // Exclude frames used to fit launch speed from model summary metrics.
  const modelRows =
    fitEndTime === undefined
      ? rows
      : rows.filter(({ mark }) => !inSpeedFit(mark.time, start, fitEndTime))
  return {
    rows,
    model: metrics(modelRows, 'model', uncertaintyCm),
    drawing: metrics(rows, 'drawing', uncertaintyCm),
  }
}
