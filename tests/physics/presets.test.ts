import { describe, expect, it } from 'vitest'
import { L, W, defaults } from '@/physics/model'
import {
  defaultTablePreset,
  isTablePresetId,
  modelForPreset,
  tablePresetIds,
  tablePresets,
} from '@/physics/presets'

describe('table presets', () => {
  it('ships all four standard 1:2 presets with uniform pocket mouths', () => {
    expect(tablePresetIds).toEqual(['9ft-tournament', '9ft-club', '8ft-club', '7ft-bar'])
    expect(defaultTablePreset).toBe('9ft-club')

    for (const id of tablePresetIds) {
      const p = tablePresets[id]
      expect(isTablePresetId(id)).toBe(true)
      expect(p.tableLength / p.tableWidth).toBeCloseTo(2, 10)
      expect(p.cornerMouth).toBe(defaults.cornerMouth)
      expect(p.sideMouth).toBe(defaults.sideMouth)
      expect(p.slide).toBeGreaterThan(0)
      expect(p.rolling).toBeGreaterThan(0)
      expect(p.railBounce).toBeGreaterThan(0)
      expect(p.railBounce).toBeLessThanOrEqual(1)
    }

    expect(isTablePresetId('unknown')).toBe(false)
    expect(isTablePresetId(null)).toBe(false)
  })

  it('matches planar-1 defaults exactly on 9ft-club and applies overrides cleanly', () => {
    const club = modelForPreset('9ft-club')
    expect(club).toEqual(defaults)
    expect(club.tableWidth).toBe(W)
    expect(club.tableLength).toBe(L)

    const fast = modelForPreset('9ft-tournament')
    expect(fast.slide).toBeLessThan(club.slide)
    expect(fast.rolling).toBeLessThan(club.rolling)
    expect(fast.railBounce).toBeGreaterThan(club.railBounce)

    const bar = modelForPreset('7ft-bar')
    expect(bar.tableWidth).toBeLessThan(club.tableWidth)
    expect(bar.slide).toBeGreaterThan(club.slide)

    const custom = modelForPreset('8ft-club', { slide: 0.22 })
    expect(custom.tableWidth).toBe(tablePresets['8ft-club'].tableWidth)
    expect(custom.slide).toBe(0.22)
  })
})
