import { expect, it } from 'vitest'
import { readInputs, record } from '@/domain/inputs'
import { freeStart } from '@/domain/practice'
import { zoneFor } from '@/domain/zone'

it('accepts valid free inputs with and without a legal target zone', () => {
  expect(record({})).toBe(true)
  expect(record([])).toBe(false)
  expect(record(null)).toBe(false)

  const setup = freeStart()
  expect(readInputs({ drill: 'cut', setup })).toEqual({ drill: 'cut', setup })

  const zone = zoneFor('cut')
  expect(readInputs({ drill: 'cut', setup, zone })).toEqual({ drill: 'cut', setup, zone })
})

it('rejects out-of-range setup fields, unknown drills, and out-of-bounds zones', () => {
  const setup = freeStart()
  expect(readInputs({ drill: 'far', setup })).toBeUndefined()
  expect(readInputs({ drill: 'cut', setup: { ...setup, speed: 6 } })).toBeUndefined()
  expect(readInputs({ drill: 'cut', setup: { ...setup, slide: 0.5 } })).toBeUndefined()
  expect(readInputs({ drill: 'cut', setup: { ...setup, angle: 4 } })).toBeUndefined()
  expect(
    readInputs({ drill: 'cut', setup, zone: { center: { x: 0, y: 0 }, radius: 0.16 } }),
  ).toBeUndefined()
  expect(
    readInputs({ drill: 'cut', setup, zone: { center: { x: 0.5, y: 1.0 }, radius: 0.5 } }),
  ).toBeUndefined()
})
