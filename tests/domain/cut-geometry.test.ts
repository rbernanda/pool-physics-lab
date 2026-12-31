import { describe, expect, it } from 'vitest'
import { vec } from '@/physics/model'
import {
  cutFractionId,
  cutOverlapFraction,
  multiGhostContact,
  naturalFollowDeflectionDeg,
  predictCueContactState,
  slideToRollPoints,
} from '@/domain/cut-geometry'
import { drillById, initialShotForStep, isMultiDrill, mirrorDrill } from '@/domain/curriculum'
import { setupModel } from '@/domain/multi-setup'
import { runMultiShot } from '@/domain/multi-shot'

describe('cut geometry and pre-shot contact readout', () => {
  it('computes exact apparent overlap fraction and standard pool cut labels', () => {
    expect(cutOverlapFraction(0)).toBeCloseTo(1, 6)
    expect(cutOverlapFraction(30)).toBeCloseTo(0.5, 6)
    expect(cutOverlapFraction(48.5903779)).toBeCloseTo(0.25, 4)
    expect(cutOverlapFraction(90)).toBeCloseTo(0, 6)

    expect(cutFractionId(0)).toBe('full')
    expect(cutFractionId(15)).toBe('three-quarter')
    expect(cutFractionId(30)).toBe('half')
    expect(cutFractionId(48)).toBe('quarter')
    expect(cutFractionId(61)).toBe('eighth')
    expect(cutFractionId(78)).toBe('thin')
  })

  it('matches the exact Dr. Dave 30-degree natural follow deflection curve', () => {
    expect(naturalFollowDeflectionDeg(0)).toBeCloseTo(0, 6)
    expect(naturalFollowDeflectionDeg(30)).toBeCloseTo(33.67, 1)
    expect(naturalFollowDeflectionDeg(45)).toBeCloseTo(29.05, 1)
    expect(naturalFollowDeflectionDeg(90)).toBeCloseTo(0, 6)
  })

  it('classifies pre-shot arrival state (draw, stun, follow, short, miss) and flips overlap on mirror', () => {
    const stopDrill = drillById('stun-stop-intro')!
    if (!isMultiDrill(stopDrill)) throw new Error('expected multi drill')
    const stopStep = stopDrill.steps[0]
    const stopInit = initialShotForStep(stopStep, stopDrill.setup)

    const followHit = predictCueContactState(stopDrill.setup, stopInit, stopStep.targetBall)
    expect(followHit.hitsTarget).toBe(true)
    expect(followHit.reachesTarget).toBe(true)
    expect(followHit.fraction).toBe('full')
    expect(followHit.arrivalRoll).toBe('follow')

    const stunHit = predictCueContactState(
      stopDrill.setup,
      { ...stopInit, tip: vec(0, -0.2) },
      stopStep.targetBall,
    )
    expect(stunHit.arrivalRoll).toBe('stun')

    const drawHit = predictCueContactState(
      stopDrill.setup,
      { ...stopInit, tip: vec(0, -0.45) },
      stopStep.targetBall,
    )
    expect(drawHit.arrivalRoll).toBe('draw')

    const shortShot = predictCueContactState(
      stopDrill.setup,
      { ...stopInit, speed: 0.15 },
      stopStep.targetBall,
    )
    expect(shortShot.hitsTarget).toBe(true)
    expect(shortShot.reachesTarget).toBe(false)

    const missShot = predictCueContactState(
      stopDrill.setup,
      { ...stopInit, angle: stopInit.angle + 0.6 },
      stopStep.targetBall,
    )
    expect(missShot.hitsTarget).toBe(false)

    // Half-ball cut mirrors signedOverlapOffset cleanly across X
    const halfDrill = drillById('aim-half-ball-intro')!
    if (!isMultiDrill(halfDrill)) throw new Error('expected multi drill')
    const origStep = { ...halfDrill.steps[0], aimMode: 'prealigned' as const, aimOffsetRad: 0 }
    const origGhost = initialShotForStep(origStep, halfDrill.setup)
    const origPreview = predictCueContactState(halfDrill.setup, origGhost, origStep.targetBall)
    expect(origPreview.cutDeg).toBeCloseTo(30, 0)
    expect(origPreview.fraction).toBe('half')

    const mirrored = mirrorDrill(halfDrill)
    const mirStep = { ...mirrored.steps[0], aimMode: 'prealigned' as const, aimOffsetRad: 0 }
    const mirGhost = initialShotForStep(mirStep, mirrored.setup)
    const mirPreview = predictCueContactState(mirrored.setup, mirGhost, mirStep.targetBall)
    expect(mirPreview.cutDeg).toBeCloseTo(30, 0)
    expect(mirPreview.signedOverlapOffset).toBeCloseTo(-(origPreview.signedOverlapOffset ?? 0), 4)

    // Single-ball lag returns no target hit
    const lagDrill = drillById('lag-far-rail')!
    if (!isMultiDrill(lagDrill)) throw new Error('expected multi drill')
    expect(
      predictCueContactState(
        lagDrill.setup,
        initialShotForStep(lagDrill.steps[0], lagDrill.setup),
        lagDrill.steps[0].targetBall,
      ).hitsTarget,
    ).toBe(false)
  })

  it('locates post-shot slide-to-roll transition markers on sliding cue paths', () => {
    const drill = drillById('follow-or-draw-scratch')!
    if (!isMultiDrill(drill)) throw new Error('expected multi drill')
    const step = drill.steps[0]
    const init = initialShotForStep(step, drill.setup)
    const outcome = runMultiShot(drill.setup, { ...init, tip: vec(0, 0.3) })
    const transitions = slideToRollPoints(outcome.result, setupModel(drill.setup))
    expect(transitions.length).toBeGreaterThan(0)
  })

  it('measures CIT, gearing outside-English cancellation, and SIT via multiGhostContact', () => {
    const gearing = drillById('gearing-outside-english')!
    if (!isMultiDrill(gearing)) throw new Error('expected multi drill')
    const init = initialShotForStep(gearing.steps[0], gearing.setup)

    const centerHit = multiGhostContact(gearing.setup, init).contact!
    expect(centerHit).toBeDefined()
    expect(Math.abs(centerHit.throwDeg)).toBeGreaterThan(1.5)

    const outsideHit = multiGhostContact(gearing.setup, { ...init, tip: vec(-0.2, 0) }).contact!
    expect(Math.abs(outsideHit.throwDeg)).toBeLessThan(1.0)
    expect(Math.abs(outsideHit.throwDeg)).toBeLessThan(Math.abs(centerHit.throwDeg))

    const sit = drillById('sit-throw-pocket')!
    if (!isMultiDrill(sit)) throw new Error('expected multi drill')
    const sitInit = initialShotForStep(sit.steps[0], sit.setup)
    const sitCenter = multiGhostContact(sit.setup, sitInit).contact!
    const sitSpin = multiGhostContact(sit.setup, { ...sitInit, tip: vec(-0.4, 0) }).contact!
    expect(Math.abs(sitCenter.throwDeg)).toBeLessThan(0.1)
    expect(Math.abs(sitSpin.throwDeg)).toBeGreaterThan(1.5)
  })
})
