import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Attempt } from '@/domain/progress'
import { drillById, drills } from '@/domain/curriculum'
import {
  drillStatus,
  loadCurriculumProgress,
  recommendedNextDrill,
  recordDrillOutcome,
  trackProgressSummary,
} from '@/domain/curriculum-progress'

function makeAttempt(id: string, railCount: 2 | 3, delta: number): Attempt {
  return {
    schemaVersion: 1,
    id,
    scenarioId: '0-L',
    modelVersion: 'planar-1',
    railCount,
    spin: 'right',
    guess: 2,
    result: 2 + delta,
    timestamp: Date.now(),
  }
}

describe('curriculum progress and mastery rules', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('tracks mirror-aware clean mastery while ignoring hint-assisted passes for Mastery', () => {
    const drill = drillById('stun-stop-intro')!
    let map = loadCurriculumProgress()
    expect(drillStatus(drill, map, [])).toBe('not-started')

    // Hint-assisted pass records practice but does not complete or master cleanly
    map = recordDrillOutcome(map, {
      drillId: drill.id,
      mirrored: false,
      passed: true,
      clean: false,
    })
    expect(drillStatus(drill, map, [])).toBe('not-started')
    expect(map[drill.id].originalPracticed).toBe(true)

    // Clean pass on original side -> completed
    map = recordDrillOutcome(map, {
      drillId: drill.id,
      mirrored: false,
      passed: true,
      clean: true,
    })
    expect(drillStatus(drill, map, [])).toBe('completed')

    // Clean pass on mirror side -> mastered and persists across reload
    map = recordDrillOutcome(map, {
      drillId: drill.id,
      mirrored: true,
      passed: true,
      clean: true,
    })
    expect(drillStatus(drill, map, [])).toBe('mastered')
    expect(drillStatus(drill, loadCurriculumProgress(), [])).toBe('mastered')
  })

  it('derives Track 2 sidespin completion and mastery directly from attempts:v1', () => {
    const twoRail = drillById('sidespin-2rail')!
    const threeRail = drillById('sidespin-3rail')!

    const two = [makeAttempt('1', 2, 0.2), makeAttempt('2', 2, -0.3)]
    expect(drillStatus(twoRail, {}, two)).toBe('not-started')

    const threeHighErr = [...two, makeAttempt('3', 2, 0.8)]
    expect(drillStatus(twoRail, {}, threeHighErr)).toBe('completed')

    const fiveHighErr = [...threeHighErr, makeAttempt('4', 2, 0.7), makeAttempt('5', 2, 0.6)]
    expect(drillStatus(twoRail, {}, fiveHighErr)).toBe('completed')

    const fiveAccurate = [
      makeAttempt('a', 3, 0.2),
      makeAttempt('b', 3, -0.3),
      makeAttempt('c', 3, 0.4),
      makeAttempt('d', 3, -0.1),
      makeAttempt('e', 3, 0.2),
    ]
    expect(drillStatus(threeRail, {}, fiveAccurate)).toBe('mastered')
  })

  it('summarizes track progress and recommends the first unmastered active drill', () => {
    let map = loadCurriculumProgress()
    expect(recommendedNextDrill(map, [])).toBe('aim-half-ball-intro')

    map = recordDrillOutcome(map, {
      drillId: 'aim-half-ball-intro',
      mirrored: false,
      passed: true,
      clean: true,
    })
    map = recordDrillOutcome(map, {
      drillId: 'aim-half-ball-intro',
      mirrored: true,
      passed: true,
      clean: true,
    })
    expect(trackProgressSummary('track-1', map, [])).toEqual({
      total: 10,
      completed: 1,
      mastered: 1,
    })
    expect(recommendedNextDrill(map, [])).toBe('aim-quarter-cut')

    for (const d of drills.filter((x) => x.track === 'track-1')) {
      map = recordDrillOutcome(map, { drillId: d.id, mirrored: false, passed: true, clean: true })
      map = recordDrillOutcome(map, { drillId: d.id, mirrored: true, passed: true, clean: true })
    }
    expect(trackProgressSummary('track-1', map, [])).toEqual({
      total: 10,
      completed: 10,
      mastered: 10,
    })
    expect(trackProgressSummary('track-2', map, []).total).toBe(11)
    expect(recommendedNextDrill(map, [])).toBe('shape-right-side')
  })
})
