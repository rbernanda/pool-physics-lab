import { describe, expect, it } from 'vitest'
import { vec } from '@/physics/model'
import { freeStart } from '@/domain/practice'
import { legalMultiSetup, setupModel, toDiamonds } from '@/domain/multi-setup'
import { runMultiShot } from '@/domain/multi-shot'
import {
  MAX_STUDIO_BALLS,
  addStudioBall,
  compareStudioRoutes,
  moveStudioBall,
  practiceFromTableSetup,
  removeStudioBall,
  rescaleSetupForPreset,
  tableSetupFromPractice,
} from '@/domain/studio'

describe('multi-ball practice studio domain helpers', () => {
  it('round-trips 2-ball 9ft-club setups between planar-1 and planar-2 losslessly', () => {
    const start = freeStart()
    const { tableSetup, shotInput } = tableSetupFromPractice(start)
    expect(tableSetup.preset).toBe('9ft-club')
    expect(tableSetup.balls).toHaveLength(2)

    const back = practiceFromTableSetup(tableSetup, shotInput)
    expect(back).toBeDefined()
    expect(back!.cue).toEqual(start.cue)
    expect(back!.object).toEqual(start.object)
    expect(back!.speed).toBe(start.speed)

    // Non-9ft-club or >2 balls stays in planar-2
    const bar = rescaleSetupForPreset(tableSetup, '7ft-bar')
    expect(practiceFromTableSetup(bar, shotInput)).toBeUndefined()
    const three = addStudioBall(tableSetup, 'target')!
    expect(practiceFromTableSetup(three.setup, shotInput)).toBeUndefined()
  })

  it('adds targets and blockers up to MAX_STUDIO_BALLS, prevents removing cue, and validates moves', () => {
    let { tableSetup } = tableSetupFromPractice(freeStart())
    expect(tableSetup.balls).toHaveLength(2)

    const add2 = addStudioBall(tableSetup, 'target')!
    expect(add2.addedId).toBe('2')
    tableSetup = add2.setup

    const addBlocker = addStudioBall(tableSetup, 'blocker')!
    expect(addBlocker.addedId).toBe('b1')
    expect(addBlocker.setup.balls.find((b) => b.id === 'b1')?.role).toBe('blocker')
    tableSetup = addBlocker.setup

    while (tableSetup.balls.length < MAX_STUDIO_BALLS) {
      const next = addStudioBall(tableSetup, 'target')
      expect(next).toBeDefined()
      tableSetup = next!.setup
    }
    expect(tableSetup.balls).toHaveLength(MAX_STUDIO_BALLS)
    expect(addStudioBall(tableSetup, 'blocker')).toBeUndefined()

    // Cannot remove cue ball; removing blocker succeeds
    expect(removeStudioBall(tableSetup, 'cue')).toBeUndefined()
    const afterRemove = removeStudioBall(tableSetup, 'b1')!
    expect(afterRemove.balls).toHaveLength(MAX_STUDIO_BALLS - 1)
    expect(legalMultiSetup(afterRemove)).toBe(true)

    // Moving ball onto cue ball fails overlap check; legal cloth spot succeeds
    const cue = afterRemove.balls.find((b) => b.id === 'cue')!
    expect(moveStudioBall(afterRemove, '2', cue.p)).toBeUndefined()
    expect(moveStudioBall(afterRemove, '2', vec(0.25, 0.45))).toBeDefined()
  })

  it('preserves diamond-coordinate geometry when rescaling across 9ft, 8ft, and 7ft presets', () => {
    const { tableSetup } = tableSetupFromPractice(freeStart())
    const withThird = addStudioBall(tableSetup, 'blocker')!.setup
    const origModel = setupModel(withThird)
    const origDiamonds = withThird.balls.map((b) => toDiamonds(b.p, origModel))

    for (const preset of ['7ft-bar', '8ft-club', '9ft-tournament'] as const) {
      const scaled = rescaleSetupForPreset(withThird, preset)
      expect(legalMultiSetup(scaled)).toBe(true)
      const nextModel = setupModel(scaled)
      scaled.balls.forEach((b, idx) => {
        const d = toDiamonds(b.p, nextModel)
        expect(d.x).toBeCloseTo(origDiamonds[idx].x, 1)
        expect(d.y).toBeCloseTo(origDiamonds[idx].y, 1)
      })
    }
  })

  it('compares Route A vs Route B outcomes including stop separation, zone gap, and next-ball cut', () => {
    const base = tableSetupFromPractice(freeStart())
    const setup = addStudioBall(base.tableSetup, 'target')!.setup
    const routeA = runMultiShot(setup, { ...base.shotInput, tip: vec(0, -0.3) })
    const routeB = runMultiShot(setup, { ...base.shotInput, tip: vec(0.3, 0.25) })
    const zone = { center: vec(0.5, 1.5), radius: 0.16 }
    const cmp = compareStudioRoutes(setup, routeA, routeB, zone)

    expect(cmp.cueGapMeters).toBeGreaterThan(0.05)
    expect(cmp.cueGapDiamonds).toBeGreaterThan(0.1)
    expect(cmp.zoneDistA).toBeDefined()
    expect(cmp.zoneDistB).toBeDefined()
    expect(cmp.nextBallId).toBe('2')
  })
})
