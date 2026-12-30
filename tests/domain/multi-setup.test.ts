import { describe, expect, it } from 'vitest'
import { R, vec } from '@/physics/model'
import { modelForPreset, tablePresetIds } from '@/physics/presets'
import {
  classifyPocket,
  fromDiamonds,
  legalMultiSetup,
  playableOn,
  pocketCenter,
  speedBand,
  tipOffsetInTips,
  toDiamonds,
  type TableSetup,
} from '@/domain/multi-setup'

describe('multi-ball setup and coordinates', () => {
  it('validates playable bounds across 7ft, 8ft, and 9ft tables', () => {
    for (const preset of tablePresetIds) {
      const m = modelForPreset(preset)
      expect(playableOn(vec(m.tableWidth / 2, m.tableLength / 2), m)).toBe(true)
      // Inside rail margin
      expect(playableOn(vec(R - 0.001, m.tableLength / 2), m)).toBe(false)
      // Inside corner pocket jaw
      expect(playableOn(vec(R + 0.001, R + 0.001), m)).toBe(false)
      // Inside side pocket jaw
      expect(playableOn(vec(R + 0.001, m.tableLength / 2), m)).toBe(false)
      // Outside 7ft bounds even if inside 9ft bounds
      if (preset === '7ft-bar') {
        expect(playableOn(vec(1.1, 2.2), m)).toBe(false)
      }
    }
  })

  it('rejects overlapping balls, missing/duplicate cue balls, and invalid strike inputs', () => {
    const valid: TableSetup = {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.5, 0.7) },
        { id: '1', role: 'target', number: 1, p: vec(0.5, 1.4) },
        { id: 'b1', role: 'blocker', p: vec(0.8, 1.4) },
      ],
    }
    const shot = { angle: 0, speed: 2.0, tip: vec(0.1, -0.1) }
    expect(legalMultiSetup(valid, shot)).toBe(true)

    // Overlapping pair
    expect(
      legalMultiSetup({
        ...valid,
        balls: [valid.balls[0], { id: '1', role: 'target', p: vec(0.5, 0.7 + 1.5 * R) }],
      }),
    ).toBe(false)

    // Missing cue when launching
    expect(legalMultiSetup({ ...valid, balls: [valid.balls[1]] }, shot)).toBe(false)
    // Valid cue-less setup when not launching (e.g. after a scratch)
    expect(legalMultiSetup({ ...valid, balls: [valid.balls[1]] })).toBe(true)

    // Tip outside miscue cap
    expect(legalMultiSetup(valid, { angle: 0, speed: 2.0, tip: vec(0.45, 0.45) })).toBe(false)
    // Non-positive speed
    expect(legalMultiSetup(valid, { angle: 0, speed: 0, tip: vec() })).toBe(false)
  })

  it('round-trips diamond coordinates and classifies all six pockets across table presets', () => {
    for (const preset of tablePresetIds) {
      const m = modelForPreset(preset)
      const pt = fromDiamonds(2.5, 6.25, m)
      const d = toDiamonds(pt, m)
      expect(d.x).toBeCloseTo(2.5, 10)
      expect(d.y).toBeCloseTo(6.25, 10)

      expect(pocketCenter('near-left', m)).toEqual(vec(0, 0))
      expect(pocketCenter('far-right', m)).toEqual(vec(m.tableWidth, m.tableLength))
      expect(classifyPocket(vec(0.05, R), 'near', m)).toBe('near-left')
      expect(classifyPocket(vec(m.tableWidth - 0.05, R), 'near', m)).toBe('near-right')
      expect(classifyPocket(vec(R, m.tableLength / 2), 'left', m)).toBe('side-left')
      expect(classifyPocket(vec(m.tableWidth - R, m.tableLength / 2), 'right', m)).toBe(
        'side-right',
      )
      expect(classifyPocket(vec(0.05, m.tableLength - R), 'far', m)).toBe('far-left')
      expect(classifyPocket(vec(m.tableWidth - 0.05, m.tableLength - R), 'far', m)).toBe(
        'far-right',
      )
      expect(classifyPocket(vec(R, m.tableLength - 0.04), 'left', m)).toBe('far-left')
      expect(classifyPocket(vec(m.tableWidth - R, 0.04), 'right', m)).toBe('near-right')
    }
  })

  it('maps speed bands and tip offsets to pool-hall cues cleanly', () => {
    expect(speedBand(1.0)).toBe('soft')
    expect(speedBand(1.9)).toBe('pocket')
    expect(speedBand(2.8)).toBe('medium')
    expect(speedBand(3.8)).toBe('firm')

    expect(tipOffsetInTips(vec(0, 0))).toEqual({ horizontalTips: 0, verticalTips: 0 })
    expect(tipOffsetInTips(vec(0.25, -0.5))).toEqual({ horizontalTips: 1, verticalTips: -2 })
    expect(tipOffsetInTips(vec(-0.125, 0.375))).toEqual({ horizontalTips: -0.5, verticalTips: 1.5 })
  })
})
