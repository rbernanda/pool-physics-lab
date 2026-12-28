import { add, defaults, dot, sub, type Point, type Result } from '@/physics/model'
import { frameAt, sample } from '@/domain/playback'
import { withinUncertainty } from '@/features/validation/analysis'

/** Absolute clip seconds and cue centers in table meters. */
export type Mark =
  { time: number; position: Point } | { time: number; gap: 'occluded' | 'missing' | 'cut' }

export type Delta = { point: Point; dxCm: number; dyCm: number; distanceCm: number }
export type VideoRow = {
  mark: Mark
  model?: Delta
  drawing?: Delta
  modelStatus: 'paired' | 'gap' | 'before_strike' | 'camera_cut' | 'invalid' | 'unavailable'
}
export type Metrics = { n: number; meanCm?: number; rmseCm?: number; within: number }
export type VideoComparison = { rows: VideoRow[]; model: Metrics; drawing: Metrics }

/** Elapsed solver time in seconds. Use the same bracketing and post-contact
 * convention as playback. Subtracting the video origin can place an exact
 * contact a few floating-point units before its recorded time. */
export function videoCenter(shot: Result, elapsed: number): Point | undefined {
  const last = shot.frames.at(-1)
  if (!last || !Number.isFinite(elapsed) || elapsed < shot.frames[0].time) return
  if (shot.status !== 'rest' && elapsed > last.time + defaults.epsilon) return
  const next = shot.frames[frameAt(shot, elapsed) + 1]
  const time = next && next.time - elapsed <= defaults.epsilon ? next.time : elapsed
  const { cue } = sample(shot, time)
  if (!cue.gone) return cue.p
}

function finite(p: Point) {
  return Number.isFinite(p.x) && Number.isFinite(p.y)
}

/** A drawn path carries no speed information. Minimize distance to its
 * finite segments and prefer the earlier segment in a tie. */
function nearest(position: Point, path: readonly Point[]): Point | undefined {
  let minimum = Infinity
  let point: Point | undefined
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    const v = sub(b, a)
    const length2 = dot(v, v)
    if (!length2) continue
    const fraction = Math.max(0, Math.min(1, dot(sub(position, a), v) / length2))
    const candidate = add(a, v, fraction)
    const offset = sub(position, candidate)
    const distance2 = dot(offset, offset)
    if (distance2 < minimum) {
      minimum = distance2
      point = candidate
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

/** The fitted interval includes both reviewed endpoints in absolute clip time. */
export function inSpeedFit(time: number, start: number, end?: number) {
  return end !== undefined && Number.isFinite(end) && start <= time && time <= end
}

/** Preserve input order and gap annotations. A cut ends this shot even if
 * observations are entered out of order. Other gaps suppress only that mark.
 * Neither comparison interpolates the observed path across missing frames. */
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
  // Keep residuals for inspection. Only the model used these frames to fit
  // its launch speed. The drawing was locked before the measurements.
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
