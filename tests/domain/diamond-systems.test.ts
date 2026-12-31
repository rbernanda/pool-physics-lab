import { describe, expect, it } from 'vitest'
import { R, defaults, sub, vec } from '@/physics/model'
import { modelForPreset } from '@/physics/presets'
import {
  diamondRailLabels,
  geometricRailChain,
  liveStudioReflection,
  oneRailBankMirror,
  oneRailMirrorKick,
  reflectAcrossRail,
} from '@/domain/diamond-systems'
import type { TableSetup } from '@/domain/multi-setup'

describe('diamond sight-line geometry', () => {
  it('computes exact 1-rail mirror and midpoint kick coordinates across all rails', () => {
    const m = modelForPreset('9ft-club')
    const cue = vec(0.54, 0.42)
    const target = vec(0.54, 1.32)

    const reflected = reflectAcrossRail(target, 'left', m)
    expect(reflected.x).toBeCloseTo(2 * R - 0.54, 6)
    expect(reflected.y).toBeCloseTo(1.32, 6)

    const guide = oneRailMirrorKick(cue, target, 'left', m)
    expect(guide.cushionPoint.x).toBeCloseTo(R, 6)
    expect(guide.cushionPoint.y).toBeCloseTo(0.87, 6)
    expect(guide.midpointOnRail.y).toBeCloseTo(0.87, 6)
    expect(guide.cushionDiamond).toBeCloseTo((0.87 * 8) / m.tableLength, 5)
  })

  it('computes 1-rail mirror-pocket bank contact point and geometric ghost ball', () => {
    const m = modelForPreset('7ft-bar')
    const target = vec(0.32, 1.32)
    const bank = oneRailBankMirror(target, 'far-right', 'left', m)

    expect(bank.cushionPoint.x).toBeCloseTo(R, 6)
    expect(bank.cushionPoint.y).toBeGreaterThan(target.y)
    expect(bank.cushionPoint.y).toBeLessThan(m.tableLength)
    const dGhost = sub(target, bank.ghost)
    expect(Math.hypot(dGhost.x, dGhost.y)).toBeCloseTo(2 * R, 6)
  })

  it('generates standard, Corner-5, and Plus diamond rail labels for both orientations', () => {
    const m = defaults
    const std = diamondRailLabels('standard', m)
    expect(std.filter((l) => l.rail === 'left')).toHaveLength(7)
    expect(std.filter((l) => l.rail === 'far')).toHaveLength(3)

    const c5Orig = diamondRailLabels('corner5', m, false)
    const c5Mir = diamondRailLabels('corner5', m, true)
    expect(c5Orig.some((l) => l.rail === 'left' && l.text === '50')).toBe(true)
    expect(c5Mir.some((l) => l.rail === 'right' && l.text === '50')).toBe(true)
    expect(c5Orig.some((l) => l.rail === 'right' && l.text === '30')).toBe(true)

    const plusOrig = diamondRailLabels('plus', m, false)
    expect(plusOrig.some((l) => l.rail === 'left' && l.text === '4')).toBe(true)
    expect(plusOrig.some((l) => l.rail === 'far' && l.text === '2')).toBe(true)
  })

  it('traces live Practice Studio 1-rail kick reflections and 1-rail bank reflections', () => {
    const m = defaults
    const setup: TableSetup = {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.55, 0.5) },
        { id: '1', role: 'target', number: 1, p: vec(0.95, 1.56) },
      ],
    }

    // Aiming at left cushion (missing ball 1) produces a geometric 1-rail kick reflection
    const kickRefl = liveStudioReflection(
      setup,
      { angle: (-45 * Math.PI) / 180, speed: 2.2, tip: vec(0, 0) },
      m,
    )
    expect(kickRefl?.kind).toBe('kick')
    if (kickRefl?.kind === 'kick') {
      expect(kickRefl.rail).toBe('left')
      expect(kickRefl.cushionPoint.x).toBeCloseTo(R, 6)
      expect(kickRefl.bounceEnd.x).toBeGreaterThan(kickRefl.cushionPoint.x)
    }

    // Aiming directly at target ball 1 toward the right cushion produces a 1-rail bank reflection
    const aimTo1 = Math.atan2(0.95 - 0.55, 1.56 - 0.5)
    const bankRefl = liveStudioReflection(setup, { angle: aimTo1, speed: 2.2, tip: vec(0, 0) }, m)
    expect(bankRefl?.kind).toBe('bank')
    if (bankRefl?.kind === 'bank') {
      expect(bankRefl.rail).toBe('right')
      expect(bankRefl.cushionPoint.x).toBeCloseTo(m.tableWidth - R, 6)
      expect(bankRefl.bounceEnd.x).toBeLessThan(bankRefl.cushionPoint.x)
    }
  })

  it('builds a geometric multi-rail bounce chain of the requested length', () => {
    const chain = geometricRailChain(vec(0.22, 0.32), (38 * Math.PI) / 180, 3, defaults)
    // Start + 3 cushion hits + final segment end = 5 points
    expect(chain).toHaveLength(5)
    expect(chain[1].x).toBeCloseTo(defaults.tableWidth - R, 5)
    expect(chain[2].y).toBeCloseTo(defaults.tableLength - R, 5)
    expect(chain[3].x).toBeCloseTo(R, 5)
  })
})
