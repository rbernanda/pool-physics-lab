import { describe, expect, it } from 'vitest'
import { R, add, sub, unit, vec } from '@/physics/model'
import { modelForPreset } from '@/physics/presets'
import { pocketCenter } from '@/domain/multi-setup'
import { evaluateNextBallShape, evaluateZone } from '@/domain/shape'

describe('zone and next-ball shape evaluation', () => {
  const m = modelForPreset('9ft-club')

  it('evaluates circular target zones in meters and diamonds across table sizes', () => {
    const bar = modelForPreset('7ft-bar')
    const hit = evaluateZone(vec(0.5, 1.0), vec(0.5, 1.08), 0.08, m)
    expect(hit.inside).toBe(true)
    expect(hit.distanceMeters).toBeCloseTo(0.08, 10)
    expect(hit.distanceDiamonds).toBeCloseTo((0.08 * 4) / m.tableWidth, 10)

    const miss = evaluateZone(vec(0.5, 1.0), vec(0.5, 1.2), 0.08, bar)
    expect(miss.inside).toBe(false)
    expect(miss.distanceDiamonds).toBeCloseTo((0.2 * 4) / bar.tableWidth, 10)
  })

  it('identifies cut angle, left/right/straight side of shot line, and mirror symmetry', () => {
    const target = vec(0.635, 1.9)
    // Shoot toward far-right corner vs symmetric far-left corner
    const farRight = pocketCenter('far-right', m)
    const shotDir = unit(sub(farRight, target))
    const ghost = add(target, shotDir, -2 * R)

    // Dead straight behind ghost ball
    const cueStraight = add(ghost, shotDir, -0.5)
    const straightShape = evaluateNextBallShape(cueStraight, target, 'far-right', [], m, {
      allowedSides: ['straight'],
      maxCutDeg: 5,
    })
    expect(straightShape.passed).toBe(true)
    expect(straightShape.side).toBe('straight')
    expect(straightShape.cutDeg).toBeCloseTo(0, 8)

    // Place cue clearly to the left of a vertical target-to-far-left line vs mirrored right
    const leftTarget = vec(0.3, 2.0)
    const rightTarget = vec(m.tableWidth - 0.3, 2.0)
    const cueLeft = vec(0.15, 1.5)
    const cueRight = vec(m.tableWidth - 0.15, 1.5)

    const a = evaluateNextBallShape(cueLeft, leftTarget, 'far-left', [], m)
    const b = evaluateNextBallShape(cueRight, rightTarget, 'far-right', [], m)

    expect(a.playableCut).toBe(true)
    expect(b.playableCut).toBe(true)
    expect(a.cutDeg).toBeCloseTo(b.cutDeg, 8)
    expect(a.signedCutDeg).toBeCloseTo(-b.signedCutDeg, 8)
    expect(a.side).not.toBe(b.side)
  })

  it('detects cue-path and object-path blocker occlusion', () => {
    const target = vec(0.635, 1.9)
    const farRight = pocketCenter('far-right', m)
    const shotDir = unit(sub(farRight, target))
    const ghost = add(target, shotDir, -2 * R)
    const cue = add(ghost, shotDir, -0.6)

    const cueMid = add(cue, sub(ghost, cue), 0.5)
    const blockedCue = evaluateNextBallShape(cue, target, 'far-right', [cueMid], m)
    expect(blockedCue.cueBlocked).toBe(true)
    expect(blockedCue.objectBlocked).toBe(false)
    expect(blockedCue.passed).toBe(false)
    expect(blockedCue.reasons).toContain('blocked-cue')

    const objectMid = add(target, sub(farRight, target), 0.5)
    const blockedObj = evaluateNextBallShape(cue, target, 'far-right', [objectMid], m)
    expect(blockedObj.cueBlocked).toBe(false)
    expect(blockedObj.objectBlocked).toBe(true)
    expect(blockedObj.passed).toBe(false)
    expect(blockedObj.reasons).toContain('blocked-object')

    // Blocker safely clear of both corridors
    const clear = evaluateNextBallShape(cue, target, 'far-right', [vec(0.2, 1.0)], m)
    expect(clear.passed).toBe(true)
    expect(clear.reasons).toEqual([])
  })

  it('enforces side, cut-angle, distance, rail-clearance, and impossible-cut rules', () => {
    const target = vec(0.635, 1.9)

    // Cue frozen to left rail, far away, wrong side, thin cut
    const bad = evaluateNextBallShape(vec(R + 0.005, 0.4), target, 'far-left', [], m, {
      allowedSides: ['right'],
      minCutDeg: 10,
      maxCutDeg: 35,
      minCueToTarget: 0.25,
      maxCueToTarget: 1.0,
      minRailClearance: 0.04,
    })
    expect(bad.passed).toBe(false)
    expect(bad.side).toBe('left')
    expect(bad.reasons).toContain('wrong-side')
    expect(bad.reasons).toContain('too-far')
    expect(bad.reasons).toContain('rail-frozen')

    // Cue past the 90-degree plane (between target and far-left pocket)
    const pastPlane = evaluateNextBallShape(vec(0.3, 2.3), target, 'far-left', [], m, {
      allowedSides: ['right'],
      maxCutDeg: 35,
    })
    expect(pastPlane.playableCut).toBe(false)
    expect(pastPlane.passed).toBe(false)
    expect(pastPlane.reasons).toEqual(['impossible-cut'])
  })
})
