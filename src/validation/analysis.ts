import type { Setup } from '../practice'
import { throwDegrees } from '../ghost'
import { L, defaults, norm, sub, type Ball, type Point, type Result } from '../physics/model'
import { incidence, rpm } from '../telemetry'
import type { ContactReading, Observations, Rest, Trial } from './types'

const fields = ['entrySpeed', 'entryAngle', 'spinZ', 'exitAngle'] as const
type Field = (typeof fields)[number]
export type Comparison = {
  marker: number | 'cueRest' | 'objectRest'
  status: 'match' | 'mismatch' | 'unavailable'
  dxCm?: number
  dyCm?: number
  distanceCm?: number
} & Pick<ContactReading, Field>

export type Metric = { n: number; bias?: number; mae?: number }
export type Summary = {
  total: number
  matched: number
  mismatched: number
  unavailable: number
  n: number
  meanDistanceCm?: number
  rmseCm?: number
  biasXCm?: number
  biasYCm?: number
  within: number
} & Record<Field, Metric>

const rest = (b: Ball): Rest => (b.gone ? 'pocket' : { ...b.p })

/** Use exact solver snapshots, including the shared timestamps of coincident contacts. */
export function predictions(shot: Result): Observations {
  const contacts = shot.events.map((e, index): ContactReading => {
    const id = e.kind === 'ball' ? 'cue' : e.id
    const incoming = e.before[id]
    const reading: ContactReading = {
      order: index + 1,
      key: e.kind === 'ball' ? 'ball' : `${id}:${e.kind}:${e.rail!}`,
      position: { ...incoming.p },
      entrySpeed: norm(incoming.v),
      entryAngle: incidence(incoming.v, e.normal) ?? undefined,
      spinZ: rpm(incoming.w.z),
    }
    if (e.kind === 'rail') reading.exitAngle = incidence(e.after[id].v, e.normal) ?? undefined
    if (e.kind === 'ball' && norm(sub(e.after.object.v, e.before.object.v)) > defaults.epsilon)
      reading.exitAngle = throwDegrees(e)
    return reading
  })
  const last = shot.frames.at(-1)
  if (!last || shot.status !== 'rest') return { contacts }
  return { contacts, cueRest: rest(last.cue), objectRest: rest(last.object) }
}

function displacement(measured: Point, expected: Point) {
  const dxCm = 100 * (measured.x - expected.x)
  const dyCm = 100 * (measured.y - expected.y)
  return { dxCm, dyCm, distanceCm: Math.hypot(dxCm, dyCm) }
}

/** Signed differences use measurement minus model. Missing observations are not zeros.
 * Event orders may be sparse. Once the sequence diverges, later contacts cannot
 * be aligned by index alone. Final outcomes can still be compared independently. */
export function compareReadings(measured: Observations, expected: Observations): Comparison[] {
  const results: Comparison[] = []
  const byOrder = new Map(expected.contacts.map((contact) => [contact.order, contact]))
  let diverged = false
  for (const reading of [...measured.contacts].sort((a, b) => a.order - b.order)) {
    const marker = reading.order
    const model = byOrder.get(marker)
    if (!model || diverged || model.key !== reading.key) {
      const mismatch = model && model.key !== reading.key
      results.push({ marker, status: mismatch ? 'mismatch' : 'unavailable' })
      diverged = true
      continue
    }
    const error: Comparison = { marker, status: 'match' }
    if (reading.position && model.position)
      Object.assign(error, displacement(reading.position, model.position))
    for (const field of fields) {
      const observed = reading[field],
        predicted = model[field]
      if (observed !== undefined && predicted !== undefined) error[field] = observed - predicted
    }
    results.push(error)
  }
  for (const marker of ['cueRest', 'objectRest'] as const) {
    const observed = measured[marker],
      predicted = expected[marker]
    if (!observed) continue
    if (!predicted) results.push({ marker, status: 'unavailable' })
    else if (observed === 'pocket' || predicted === 'pocket')
      results.push({ marker, status: observed === predicted ? 'match' : 'mismatch' })
    else results.push({ marker, status: 'match', ...displacement(observed, predicted) })
  }
  return results
}

const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y

export function sameSetup(x: Setup, y: Setup): boolean {
  return (
    x.angle === y.angle &&
    x.slide === y.slide &&
    x.speed === y.speed &&
    samePoint(x.cue, y.cue) &&
    samePoint(x.object, y.object) &&
    samePoint(x.tip, y.tip)
  )
}

/** A speed fitted from video depends on the cloth model, even when a manual
 * input happens to have exactly the same numeric value. */
export function sameSeries(a: Trial, b: Trial): boolean {
  return (
    a.modelVersion === b.modelVersion &&
    a.protocol === b.protocol &&
    a.equipment === b.equipment &&
    a.surface === b.surface &&
    a.sample === b.sample &&
    a.video?.speed?.method === b.video?.speed?.method &&
    sameSetup(a.setup, b.setup)
  )
}

function metric(values: number[]): Metric {
  const n = values.length
  if (!n) return { n }
  return {
    n,
    bias: values.reduce((sum, x) => sum + x, 0) / n,
    mae: values.reduce((sum, x) => sum + Math.abs(x), 0) / n,
  }
}

/** Include the boundary, allowing roundoff from subtracting table coordinates. */
export function withinUncertainty(distanceCm: number, uncertaintyCm: number) {
  return distanceCm <= uncertaintyCm + Number.EPSILON * L * 100
}

/** One marker per independent trial. Position and each optional scalar have
 * their own denominator. The uncertainty bound is radial and inclusive. */
export function summarizeTrials(
  trials: Trial[],
  reference: Trial,
  expected: Observations,
  marker: Comparison['marker'],
): Summary {
  const seen = new Set<string>()
  const values: Record<Field, number[]> = {
    entrySpeed: [],
    entryAngle: [],
    spinZ: [],
    exitAngle: [],
  }
  let matched = 0,
    mismatched = 0,
    within = 0,
    n = 0
  let x = 0,
    y = 0,
    distance = 0,
    squared = 0
  for (const trial of trials) {
    if (!sameSeries(trial, reference) || seen.has(trial.id)) continue
    seen.add(trial.id)
    const row = compareReadings(trial, expected).find((r) => r.marker === marker)
    if (row?.status === 'mismatch') mismatched++
    if (row?.status !== 'match') continue
    matched++
    for (const field of fields) {
      const error = row[field]
      if (error !== undefined) values[field].push(error)
    }
    if (row.distanceCm === undefined) continue
    n++
    x += row.dxCm!
    y += row.dyCm!
    distance += row.distanceCm
    squared += row.distanceCm ** 2
    if (withinUncertainty(row.distanceCm, trial.uncertaintyCm)) within++
  }
  return {
    total: seen.size,
    matched,
    mismatched,
    unavailable: seen.size - matched - mismatched,
    n,
    within,
    meanDistanceCm: n ? distance / n : undefined,
    rmseCm: n ? Math.sqrt(squared / n) : undefined,
    biasXCm: n ? x / n : undefined,
    biasYCm: n ? y / n : undefined,
    entrySpeed: metric(values.entrySpeed),
    entryAngle: metric(values.entryAngle),
    spinZ: metric(values.spinZ),
    exitAngle: metric(values.exitAngle),
  }
}

export type Reading = Omit<ContactReading, 'key' | 'order'> & {
  key?: ContactReading['key'] | 'rest' | 'pocket'
}

export function reading(values: Observations, marker: Comparison['marker']): Reading {
  if (typeof marker === 'number') return values.contacts.find((c) => c.order === marker) ?? {}
  const point = values[marker]
  if (point === undefined) return {}
  return point === 'pocket' ? { key: 'pocket' } : { key: 'rest', position: point }
}
