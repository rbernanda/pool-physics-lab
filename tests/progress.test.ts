import { afterEach, expect, it, vi } from 'vitest'
import { loadAttempts, recordAttempt, summarize, type Attempt } from '../src/progress'

const shot: Attempt = {
  id: 'challenge-1',
  schemaVersion: 1,
  scenarioId: 'cut-1',
  modelVersion: '0.1',
  spin: 'right',
  guess: 2.1,
  result: 1.64593,
  timestamp: 1770000000000,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('preserves precision across reloads and counts a replay or spin comparison only once', () => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  })
  expect(loadAttempts()).toEqual([])
  const saved = recordAttempt([], shot)
  expect(recordAttempt(saved, shot)).toBe(saved)
  expect(recordAttempt(loadAttempts(), { ...shot, spin: 'left', result: 2.8 })).toEqual([shot])
  expect(loadAttempts()).toEqual([shot])
  const fresh = { ...shot, id: 'challenge-2' }
  recordAttempt(saved, fresh)
  expect(loadAttempts()).toEqual([shot, fresh])
})

it('salvages valid attempts and ignores unknown versions, corrupt rows and duplicate IDs', () => {
  const rows = [
    null,
    { ...shot, schemaVersion: 2 },
    { ...shot, result: '2' },
    { ...shot, guess: -0.1 },
    { ...shot, spin: 'center' },
    shot,
    { ...shot, result: 1 },
  ]
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(rows) })
  expect(loadAttempts()).toEqual([shot])
  vi.stubGlobal('localStorage', { getItem: () => '{' })
  expect(loadAttempts()).toEqual([])
})

it('retains session progress without storage and skips invalid grades', () => {
  const denied = () => {
    throw new Error('Access denied')
  }
  vi.stubGlobal('localStorage', { getItem: denied, setItem: denied })
  const session = recordAttempt(loadAttempts(), shot)
  expect(session).toEqual([shot])
  expect(recordAttempt(session, { ...shot, id: 'miss', result: NaN })).toBe(session)
})

it('reports signed bias and absolute error for all attempts or each spin separately', () => {
  expect(summarize([])).toEqual({ count: 0, mae: 0, bias: 0 })
  const attempts: Attempt[] = [
    { ...shot, guess: 2, result: 1.75 },
    { ...shot, id: 'challenge-2', spin: 'left', guess: 1, result: 2 },
  ]
  expect(summarize(attempts)).toEqual({ count: 2, mae: 0.625, bias: 0.375 })
  expect(summarize(attempts.filter((row) => row.spin === 'right'))).toEqual({
    count: 1,
    mae: 0.25,
    bias: -0.25,
  })
})
