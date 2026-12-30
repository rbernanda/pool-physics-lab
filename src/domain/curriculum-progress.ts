import { attemptsFor, summarize, type Attempt } from './progress'
import {
  defaultDrillId,
  drillById,
  drills,
  isMultiDrill,
  type DrillDefinition,
  type DrillId,
  type TrackId,
} from './curriculum'

export type DrillProgressRecord = {
  schemaVersion: 1
  id: string
  originalPassedClean: boolean
  mirrorPassedClean: boolean
  originalPracticed: boolean
  mirrorPracticed: boolean
  attempts: number
  lastUpdated: number
}

export type CurriculumProgressMap = Record<string, DrillProgressRecord>
export type DrillStatus = 'not-started' | 'completed' | 'mastered'

const storageKey = 'pool-physics-lab:curriculum:v1'
const predictionCompleteCount = 3
const predictionMasterCount = 5
const predictionMasterMae = 0.4

function isRecord(value: unknown): value is DrillProgressRecord {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<DrillProgressRecord>
  return (
    row.schemaVersion === 1 &&
    typeof row.id === 'string' &&
    row.id.trim().length > 0 &&
    typeof row.originalPassedClean === 'boolean' &&
    typeof row.mirrorPassedClean === 'boolean' &&
    typeof row.originalPracticed === 'boolean' &&
    typeof row.mirrorPracticed === 'boolean' &&
    typeof row.attempts === 'number' &&
    Number.isInteger(row.attempts) &&
    row.attempts >= 0 &&
    typeof row.lastUpdated === 'number' &&
    Number.isFinite(row.lastUpdated) &&
    row.lastUpdated >= 0
  )
}

export function loadCurriculumProgress(): CurriculumProgressMap {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    const result: CurriculumProgressMap = {}
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (isRecord(value) && value.id === key && drillById(key)) {
        result[key] = value
      }
    }
    return result
  } catch {
    return {}
  }
}

export function recordDrillOutcome(
  map: CurriculumProgressMap,
  input: {
    drillId: string
    mirrored: boolean
    passed: boolean
    clean: boolean
    timestamp?: number
  },
): CurriculumProgressMap {
  const drill = drillById(input.drillId)
  if (!drill || !isMultiDrill(drill)) return map
  const prev = map[input.drillId] ?? {
    schemaVersion: 1 as const,
    id: input.drillId,
    originalPassedClean: false,
    mirrorPassedClean: false,
    originalPracticed: false,
    mirrorPracticed: false,
    attempts: 0,
    lastUpdated: 0,
  }

  const next: DrillProgressRecord = {
    ...prev,
    attempts: prev.attempts + 1,
    originalPracticed: prev.originalPracticed || (!input.mirrored && input.passed),
    mirrorPracticed: prev.mirrorPracticed || (input.mirrored && input.passed),
    originalPassedClean:
      prev.originalPassedClean || (!input.mirrored && input.passed && input.clean),
    mirrorPassedClean: prev.mirrorPassedClean || (input.mirrored && input.passed && input.clean),
    lastUpdated: input.timestamp ?? Date.now(),
  }

  const updated: CurriculumProgressMap = { ...map, [input.drillId]: next }
  try {
    localStorage.setItem(storageKey, JSON.stringify(updated))
  } catch {
    // Keep session progress even when storage is disabled or full.
  }
  return updated
}

export function drillStatus(
  drill: DrillDefinition,
  records: CurriculumProgressMap,
  attempts: Attempt[],
): DrillStatus {
  if (drill.kind === 'prediction') {
    const rows = attemptsFor(attempts, drill.railCount)
    const { count, mae } = summarize(rows)
    if (count >= predictionMasterCount && mae <= predictionMasterMae) return 'mastered'
    if (count >= predictionCompleteCount) return 'completed'
    return 'not-started'
  }

  const rec = records[drill.id]
  if (!rec) return 'not-started'
  if (rec.originalPassedClean && (!drill.mirrorable || rec.mirrorPassedClean)) return 'mastered'
  if (rec.originalPassedClean || rec.mirrorPassedClean) return 'completed'
  return 'not-started'
}

export function trackProgressSummary(
  track: TrackId,
  records: CurriculumProgressMap,
  attempts: Attempt[],
) {
  const trackDrills = drills.filter((d) => d.track === track)
  let completed = 0
  let mastered = 0
  for (const drill of trackDrills) {
    const status = drillStatus(drill, records, attempts)
    if (status === 'mastered') {
      mastered++
      completed++
    } else if (status === 'completed') {
      completed++
    }
  }
  return { total: trackDrills.length, completed, mastered }
}

export function recommendedNextDrill(records: CurriculumProgressMap, attempts: Attempt[]): DrillId {
  for (const drill of drills) {
    if (drillStatus(drill, records, attempts) !== 'mastered') return drill.id
  }
  return defaultDrillId
}
