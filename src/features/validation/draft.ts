import { modelVersion, norm, maxTip, defaults, W, L } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { hasPocketConflict, readTrial } from './journal'
import type { Protocol, Sample, Trial, ContactKey, ContactReading } from './types'

export type XY = { x: string; y: string }
type End = XY & { pocket: boolean }
export type ContactDraft = XY & {
  order: string
  key: ContactKey | ''
  entrySpeed: string
  entryAngle: string
  spinZ: string
  exitAngle: string
}
export type Draft = {
  protocol: Protocol
  initial: Setup
  speed: string
  tip: XY
  equipment: string
  surface: string
  uncertainty: string
  sample: Sample
  cueRest: End
  objectRest: End
  contacts: ContactDraft[]
}
export function newContact(order: number): ContactDraft {
  return {
    order: String(order),
    key: '',
    x: '',
    y: '',
    entrySpeed: '',
    entryAngle: '',
    spinZ: '',
    exitAngle: '',
  }
}

const display = (n: number) => String(+n.toFixed(6))

export function newDraft(protocol: Protocol, initial: Setup, prior?: Draft): Draft {
  return {
    protocol,
    initial,
    speed: display(initial.speed),
    tip: { x: display(initial.tip.x), y: display(initial.tip.y) },
    equipment: prior?.equipment ?? '',
    surface: prior?.surface ?? '',
    uncertainty: prior?.uncertainty ?? '',
    sample: prior?.sample ?? 'calibration',
    cueRest: { x: '', y: '', pocket: false },
    objectRest: { x: '', y: '', pocket: false },
    contacts: [],
  }
}

export function repeatDraft(trial: Trial): Draft {
  return {
    ...newDraft(trial.protocol, trial.setup),
    equipment: trial.equipment,
    surface: trial.surface,
    sample: trial.sample,
    uncertainty: String(trial.uncertaintyCm),
  }
}

// Allow local decimal separators, never coerce a blank reading to zero.
function decimal(text: string) {
  const value = text.trim().replace(',', '.')
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN
}

function optional(text: string) {
  return text.trim() ? decimal(text) : undefined
}

function originalOrEdited(text: string, original: number) {
  return text === display(original) ? original : decimal(text)
}

export function trialSetup(d: Draft): Setup {
  const start = d.initial
  return {
    ...start,
    speed: originalOrEdited(d.speed, start.speed),
    tip: { x: originalOrEdited(d.tip.x, start.tip.x), y: originalOrEdited(d.tip.y, start.tip.y) },
  }
}

function point({ x, y }: XY) {
  if (!x.trim() && !y.trim()) return
  const p = { x: decimal(x) / 100, y: decimal(y) / 100 }
  return p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= L ? p : null
}

export function started(d: Draft) {
  return d.contacts.length > 0 || [d.cueRest, d.objectRest].some((r) => r.pocket || r.x || r.y)
}

export type FormError =
  | 'conditions'
  | 'precision'
  | 'launch'
  | 'coordinates'
  | 'empty'
  | 'sequence'
  | 'reading'
  | 'pocketConflict'

export function parseDraft(d: Draft, id: string, dateMs: number): Trial | FormError {
  if (!d.equipment.trim() || !d.surface.trim()) return 'conditions'
  const uncertaintyCm = decimal(d.uncertainty)
  if (!(uncertaintyCm > 0 && uncertaintyCm <= 100)) return 'precision'
  const setup = trialSetup(d)
  if (!(setup.speed >= 0.2 && setup.speed <= 5 && norm(setup.tip) <= maxTip + defaults.epsilon))
    return 'launch'
  const cueRest = d.cueRest.pocket ? 'pocket' : point(d.cueRest)
  const objectRest = d.objectRest.pocket ? 'pocket' : point(d.objectRest)
  if (cueRest === null || objectRest === null) return 'coordinates'
  if (!cueRest && !objectRest && !d.contacts.length) return 'empty'
  const contacts: ContactReading[] = []
  for (const row of d.contacts) {
    const order = decimal(row.order)
    if (
      !row.key ||
      !Number.isInteger(order) ||
      order <= (contacts.at(-1)?.order ?? 0) ||
      order > 256
    )
      return 'sequence'
    const position = point(row)
    if (position === null) return 'coordinates'
    contacts.push({
      key: row.key,
      order,
      position,
      entrySpeed: optional(row.entrySpeed),
      entryAngle: optional(row.entryAngle),
      spinZ: optional(row.spinZ),
      exitAngle: optional(row.exitAngle),
    })
  }
  return (
    readTrial({
      id,
      dateMs,
      modelVersion,
      protocol: d.protocol,
      setup,
      equipment: d.equipment,
      surface: d.surface,
      uncertaintyCm,
      sample: d.sample,
      contacts,
      cueRest,
      objectRest,
    }) ?? (hasPocketConflict({ contacts, cueRest, objectRest }) ? 'pocketConflict' : 'reading')
  )
}
