import { expect, it } from 'vitest'
import {
  contacts,
  guided,
  initial,
  pairs,
  positions,
  rangeFor,
  targetSide,
  threeRailPairs,
  validate,
} from '@/domain/scenarios'
import { W } from '@/physics/model'

it('mirrors positions horizontally and computes target sides and diamond ranges', () => {
  const left = positions({ index: 0, mirror: false, side: 'right' })
  const right = positions({ index: 0, mirror: true, side: 'left' })
  expect(left.cue.x + right.cue.x).toBeCloseTo(W, 10)
  expect(left.object.y).toBeCloseTo(right.object.y, 10)
  expect(rangeFor({ ...initial, railCount: 2 })).toBe(4)
  expect(rangeFor({ ...initial, railCount: 3 })).toBe(8)
  expect(targetSide({ ...initial, mirror: false })).toBe('left')
  expect(targetSide({ ...initial, mirror: true })).toBe('right')
})

it('validates every built-in 2-rail, far-first, and 3-rail guided scenario', () => {
  for (let index = 0; index < pairs.length; index++) {
    for (const mirror of index === 5 ? [false] : [false, true]) {
      for (const side of ['left', 'right'] as const) {
        const layout = { index, mirror, side, railCount: 2 as const }
        const shot = guided(layout)
        expect(validate(shot, layout)).toBeUndefined()
        expect(contacts(shot).length).toBeGreaterThanOrEqual(2)
      }
    }
  }
  for (let index = 0; index < threeRailPairs.length; index++) {
    for (const mirror of [false, true]) {
      for (const side of ['left', 'right'] as const) {
        const layout = { index, mirror, side, railCount: 3 as const }
        const shot = guided(layout)
        expect(validate(shot, layout)).toBeUndefined()
        expect(contacts(shot).length).toBeGreaterThanOrEqual(3)
      }
    }
  }
})
