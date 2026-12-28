import { afterEach, expect, it, vi } from 'vitest'
import { attemptsFor, loadAttempts, recordAttempt, summarize, type Attempt } from '@/features/prediction/progress'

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

it('keeps legacy results in two-rail stats when saving and reloading both modes', () => {
  const legacy = { ...shot, guess: 1, result: 0.5 }
  const second: Attempt = { ...shot, id: 'second', railCount: 2, guess: 4, result: 3 }
  const third: Attempt = { ...shot, id: 'third', railCount: 3, guess: 6.75, result: 8 }
  const data = new Map([['pool-physics-lab:attempts:v1', JSON.stringify([legacy])]])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  })
  const saved = recordAttempt(recordAttempt(loadAttempts(), third), second)
  expect(recordAttempt(saved, { ...third, spin: 'left' })).toBe(saved)
  const rows = loadAttempts()
  expect(rows).toEqual([legacy, third, second])
  expect(summarize(attemptsFor(rows, 2))).toEqual({ count: 2, mae: 0.75, bias: -0.75 })
  expect(summarize(attemptsFor(rows, 3))).toEqual({ count: 1, mae: 1.25, bias: 1.25 })
})

it('checks both coordinates against the selected rail length and rejects unknown modes', () => {
  const invalid = [
    { result: 4.01 },
    { railCount: 2, guess: 4.01 },
    { railCount: 2, result: 4.01 },
    { railCount: 3, guess: 8.01 },
    { railCount: 3, result: 8.01 },
    { railCount: 3, result: -0.01 },
    { railCount: 4 },
    { railCount: '3' },
    { railCount: null },
  ].map((fields, index) => ({ ...shot, ...fields, id: String(index) }))
  const endpoint: Attempt = { ...shot, railCount: 3, guess: 8, result: 0 }
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify([...invalid, endpoint, endpoint]) })
  expect(loadAttempts()).toEqual([endpoint])
  expect(recordAttempt([], { ...shot, railCount: 3, guess: 8.1 })).toEqual([])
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
