import { describe, expect, it } from 'vitest'
import { vec } from '@/physics/model'
import {
  defaultDrillId,
  drillById,
  drills,
  evaluateDrillStep,
  initialShotForStep,
  isMultiDrill,
  mirrorDrill,
  modules,
  trackIds,
} from '@/domain/curriculum'
import { legalMultiSetup } from '@/domain/multi-setup'
import { runMultiShot } from '@/domain/multi-shot'

describe('curriculum catalog and drill solvability', () => {
  it('registers all three tracks with valid active and coming-soon modules', () => {
    expect(trackIds).toEqual(['track-1', 'track-2', 'track-3'])
    expect(drillById(defaultDrillId)).toBeDefined()
    for (const mod of modules) {
      if (mod.status === 'active') {
        expect(mod.drillIds.length).toBeGreaterThan(0)
        for (const id of mod.drillIds) {
          const drill = drillById(id)
          expect(drill).toBeDefined()
          expect(drill?.track).toBe(mod.track)
          expect(drill?.moduleId).toBe(mod.id)
        }
      } else {
        expect(mod.drillIds).toEqual([])
      }
    }
    for (const drill of drills) {
      if (isMultiDrill(drill)) {
        expect(legalMultiSetup(drill.setup)).toBe(true)
        expect(legalMultiSetup(mirrorDrill(drill).setup)).toBe(true)
      }
    }
  })

  it('proves Track 1 stun-stop-intro fails on default follow and passes on low stop (both sides)', () => {
    const base = drillById('stun-stop-intro')!
    expect(isMultiDrill(base)).toBe(true)
    if (!isMultiDrill(base)) return

    for (const drill of [base, mirrorDrill(base)]) {
      const step = drill.steps[0]
      const initial = initialShotForStep(step, drill.setup)
      const defaultEval = evaluateDrillStep(step, drill.setup, runMultiShot(drill.setup, initial))
      expect(defaultEval.passed).toBe(false)
      expect(['scratch', 'outside-zone']).toContain(defaultEval.failureCode)

      const solved = runMultiShot(drill.setup, { ...initial, tip: vec(0, -0.25) })
      const evalSolved = evaluateDrillStep(step, drill.setup, solved)
      expect(evalSolved.passed).toBe(true)
      expect(evalSolved.zone?.inside).toBe(true)
    }
  })

  it('proves Track 2 shape-right-side passes cleanly on both original and mirrored sides', () => {
    const base = drillById('shape-right-side')!
    expect(isMultiDrill(base)).toBe(true)
    if (!isMultiDrill(base)) return

    for (const drill of [base, mirrorDrill(base)]) {
      const step = drill.steps[0]
      const initial = initialShotForStep(step, drill.setup)
      // Default high follow runs past the shape window
      const defaultEval = evaluateDrillStep(step, drill.setup, runMultiShot(drill.setup, initial))
      expect(defaultEval.passed).toBe(false)

      // Controlled 1-tip low stun-draw lands cleanly on the allowed side (about 20.6 deg)
      const solved = runMultiShot(drill.setup, { ...initial, speed: 2.2, tip: vec(0, -0.25) })
      const evalSolved = evaluateDrillStep(step, drill.setup, solved)
      expect(evalSolved.passed).toBe(true)
      expect(evalSolved.shape?.passed).toBe(true)

      // Over-drawing pulls across the shot line onto the wrong side
      const overdraw = runMultiShot(drill.setup, { ...initial, speed: 2.2, tip: vec(0, -0.45) })
      const evalOverdraw = evaluateDrillStep(step, drill.setup, overdraw)
      expect(evalOverdraw.passed).toBe(false)
      expect(evalOverdraw.shape?.reasons).toContain('wrong-side')
    }
  })

  it('proves Track 3 two-ball-runout completes cleanly in 2 consecutive shots on both sides', () => {
    const base = drillById('two-ball-runout')!
    expect(isMultiDrill(base)).toBe(true)
    if (!isMultiDrill(base)) return

    for (const drill of [base, mirrorDrill(base)]) {
      const step1 = drill.steps[0]
      const shot1Base = initialShotForStep(step1, drill.setup)
      const outcome1 = runMultiShot(drill.setup, { ...shot1Base, speed: 2.1, tip: vec(0, -0.3) })
      const eval1 = evaluateDrillStep(step1, drill.setup, outcome1)
      expect(eval1.passed).toBe(true)

      const step2 = drill.steps[1]
      const shot2 = initialShotForStep(step2, outcome1.nextSetup)
      const outcome2 = runMultiShot(outcome1.nextSetup, shot2)
      const eval2 = evaluateDrillStep(step2, outcome1.nextSetup, outcome2)
      expect(eval2.passed).toBe(true)
    }
  })
})
