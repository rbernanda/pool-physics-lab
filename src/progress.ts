export type Attempt = {
  schemaVersion: 1
  /** One ID per submitted challenge, retained through replay and comparison. */
  id: string
  scenarioId: string
  modelVersion: string
  spin: 'left' | 'right'
  guess: number
  result: number
  /** Unix time in milliseconds. */
  timestamp: number
}

const storageKey = 'pool-physics-lab:attempts:v1'

function isDiamond(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 4
}

function isAttempt(value: unknown): value is Attempt {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<Attempt>
  return (
    row.schemaVersion === 1 &&
    [row.id, row.scenarioId, row.modelVersion].every(
      (field) => typeof field === 'string' && field.trim().length > 0,
    ) &&
    (row.spin === 'left' || row.spin === 'right') &&
    isDiamond(row.guess) &&
    isDiamond(row.result) &&
    typeof row.timestamp === 'number' &&
    Number.isFinite(row.timestamp) &&
    row.timestamp >= 0
  )
}

export function loadAttempts(): Attempt[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(rows)) return []
    const seen = new Set<string>()
    return rows.filter((row): row is Attempt => {
      if (!isAttempt(row) || seen.has(row.id)) return false
      seen.add(row.id)
      return true
    })
  } catch {
    return []
  }
}

export function recordAttempt(attempts: Attempt[], attempt: Attempt): Attempt[] {
  if (!isAttempt(attempt) || attempts.some((row) => row.id === attempt.id)) return attempts
  const updated = [...attempts, attempt]
  try {
    localStorage.setItem(storageKey, JSON.stringify(updated))
  } catch {
    // Keep session statistics even if storage is disabled or the quota is full.
  }
  return updated
}

/** Positive bias means the ball arrived to the right of the guesses. */
export function summarize(attempts: Attempt[]) {
  const count = attempts.length
  if (!count) return { count, mae: 0, bias: 0 }
  let absolute = 0
  let signed = 0
  for (const { result, guess } of attempts) {
    const error = result - guess
    absolute += Math.abs(error)
    signed += error
  }
  return { count, mae: absolute / count, bias: signed / count }
}
