import { describe, expect, it } from 'vitest'
import { vec } from '@/physics/model'
import {
  aimWindowForStep,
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
import { predictCueContactState } from '@/domain/cut-geometry'
import { legalMultiSetup } from '@/domain/multi-setup'
import { runMultiShot } from '@/domain/multi-shot'

describe('curriculum catalog and drill solvability', () => {
  it('registers all three tracks with all 4 Track 1 modules active (10 drills) and valid setups', () => {
    expect(trackIds).toEqual(['track-1', 'track-2', 'track-3'])
    expect(defaultDrillId).toBe('aim-half-ball-intro')
    expect(drillById(defaultDrillId)).toBeDefined()

    const track1Modules = modules.filter((m) => m.track === 'track-1')
    expect(track1Modules.every((m) => m.status === 'active')).toBe(true)
    expect(drills.filter((d) => d.track === 'track-1')).toHaveLength(10)

    const track2Modules = modules.filter((m) => m.track === 'track-2')
    expect(track2Modules.every((m) => m.status === 'active')).toBe(true)
    expect(drills.filter((d) => d.track === 'track-2')).toHaveLength(11)

    for (const drill of drills) {
      if (isMultiDrill(drill)) {
        expect(drill.studioHandoff).toBe(true)
      }
    }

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

  it('proves Track 1 Module 1 manual aiming drills fail on default offset, pass on ghost line, and use ±25° window (both sides)', () => {
    for (const id of ['aim-half-ball-intro', 'aim-quarter-cut', 'aim-long-cut'] as const) {
      const base = drillById(id)!
      if (!isMultiDrill(base)) throw new Error('expected multi drill')

      for (const drill of [base, mirrorDrill(base)]) {
        const step = drill.steps[0]
        const win = aimWindowForStep(step, drill.setup)
        expect(win.maxDeg - win.minDeg).toBeCloseTo(50, 5)

        const initial = initialShotForStep(step, drill.setup)
        const defaultEval = evaluateDrillStep(step, drill.setup, runMultiShot(drill.setup, initial))
        expect(defaultEval.passed).toBe(false)
        expect(defaultEval.failureCode).toBe('missed-pot')

        const ghostShot = initialShotForStep(
          { ...step, aimMode: 'prealigned', aimOffsetRad: 0 },
          drill.setup,
        )
        const solvedEval = evaluateDrillStep(
          step,
          drill.setup,
          runMultiShot(drill.setup, ghostShot),
        )
        expect(solvedEval.passed).toBe(true)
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

  it('proves Track 1 predict-cloth drills (tangent stun vs 30° follow) arrive in distinct states and grade reticle error (both sides)', () => {
    const tangent = drillById('tangent-cut-predict')!
    const follow = drillById('follow-30-predict')!
    if (!isMultiDrill(tangent) || !isMultiDrill(follow)) throw new Error('expected multi drills')

    const tangentOrigOutcome = runMultiShot(
      tangent.setup,
      initialShotForStep(tangent.steps[0], tangent.setup),
    )
    const followOrigOutcome = runMultiShot(
      follow.setup,
      initialShotForStep(follow.steps[0], follow.setup),
    )
    const stunEnd = tangentOrigOutcome.nextSetup.balls.find((b) => b.role === 'cue')!.p
    const followEnd = followOrigOutcome.nextSetup.balls.find((b) => b.role === 'cue')!.p
    // Rolling follow must bend meaningfully further up-table than pure stun
    expect(followEnd.y - stunEnd.y).toBeGreaterThan(0.18)

    for (const [base, expectedArrival] of [
      [tangent, 'stun'],
      [follow, 'follow'],
    ] as const) {
      for (const drill of [base, mirrorDrill(base)]) {
        const step = drill.steps[0]
        const shot = initialShotForStep(step, drill.setup)
        expect(predictCueContactState(drill.setup, shot, step.targetBall).arrivalRoll).toBe(
          expectedArrival,
        )

        const outcome = runMultiShot(drill.setup, shot)
        const cueEnd = outcome.nextSetup.balls.find((b) => b.role === 'cue')!.p

        const farEval = evaluateDrillStep(step, drill.setup, outcome, vec(0.6, 0.4))
        expect(farEval.passed).toBe(false)
        expect(farEval.failureCode).toBe('prediction-far')

        const exactEval = evaluateDrillStep(step, drill.setup, outcome, cueEnd)
        expect(exactEval.passed).toBe(true)
        expect(exactEval.prediction?.inside).toBe(true)
      }
    }
  })

  it('proves Track 1 draw pullback and scratch-trap drills fail on default and pass cleanly (both sides)', () => {
    const drawBase = drillById('draw-pullback-zone')!
    const scratchBase = drillById('follow-or-draw-scratch')!
    if (!isMultiDrill(drawBase) || !isMultiDrill(scratchBase)) {
      throw new Error('expected multi drills')
    }

    for (const drill of [drawBase, mirrorDrill(drawBase)]) {
      const step = drill.steps[0]
      const initial = initialShotForStep(step, drill.setup)
      expect(evaluateDrillStep(step, drill.setup, runMultiShot(drill.setup, initial)).passed).toBe(
        false,
      )
      const solved = runMultiShot(drill.setup, { ...initial, tip: vec(0, -0.35) })
      expect(evaluateDrillStep(step, drill.setup, solved).passed).toBe(true)
    }

    for (const drill of [scratchBase, mirrorDrill(scratchBase)]) {
      const step = drill.steps[0]
      const initial = initialShotForStep(step, drill.setup)
      const defaultEval = evaluateDrillStep(step, drill.setup, runMultiShot(drill.setup, initial))
      expect(defaultEval.passed).toBe(false)
      expect(defaultEval.failureCode).toBe('scratch')

      const solved = runMultiShot(drill.setup, { ...initial, tip: vec(0, 0.3) })
      const evalSolved = evaluateDrillStep(step, drill.setup, solved)
      expect(evalSolved.passed).toBe(true)
      expect(evalSolved.zone?.inside).toBe(true)
    }
  })

  it('proves Track 1 Module 4 speed-control drills (single-ball lag and cut speed) fail on default and pass cleanly (both sides)', () => {
    const lagBase = drillById('lag-far-rail')!
    const cutBase = drillById('cut-speed-control')!
    if (!isMultiDrill(lagBase) || !isMultiDrill(cutBase)) throw new Error('expected multi drills')

    for (const drill of [lagBase, mirrorDrill(lagBase)]) {
      const step = drill.steps[0]
      const initial = initialShotForStep(step, drill.setup)
      const shortEval = evaluateDrillStep(
        step,
        drill.setup,
        runMultiShot(drill.setup, { ...initial, speed: 0.7 }),
      )
      expect(shortEval.passed).toBe(false)
      expect(shortEval.failureCode).toBe('wrong-rails')

      const defaultEval = evaluateDrillStep(step, drill.setup, runMultiShot(drill.setup, initial))
      expect(defaultEval.passed).toBe(false)
      expect(defaultEval.failureCode).toBe('outside-zone')

      const solved = runMultiShot(drill.setup, { ...initial, speed: 2.8 })
      const evalSolved = evaluateDrillStep(step, drill.setup, solved)
      expect(evalSolved.passed).toBe(true)
      expect(evalSolved.zone?.inside).toBe(true)
    }

    for (const drill of [cutBase, mirrorDrill(cutBase)]) {
      const step = drill.steps[0]
      const initial = initialShotForStep(step, drill.setup)
      const defaultEval = evaluateDrillStep(step, drill.setup, runMultiShot(drill.setup, initial))
      expect(defaultEval.passed).toBe(false)
      expect(defaultEval.failureCode).toBe('outside-zone')

      const solved = runMultiShot(drill.setup, { ...initial, speed: 1.9 })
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
      const defaultEval = evaluateDrillStep(step, drill.setup, runMultiShot(drill.setup, initial))
      expect(defaultEval.passed).toBe(false)

      const solved = runMultiShot(drill.setup, { ...initial, speed: 2.2, tip: vec(0, -0.25) })
      const evalSolved = evaluateDrillStep(step, drill.setup, solved)
      expect(evalSolved.passed).toBe(true)
      expect(evalSolved.shape?.passed).toBe(true)

      const overdraw = runMultiShot(drill.setup, { ...initial, speed: 2.2, tip: vec(0, -0.45) })
      const evalOverdraw = evaluateDrillStep(step, drill.setup, overdraw)
      expect(evalOverdraw.passed).toBe(false)
      expect(evalOverdraw.shape?.reasons).toContain('wrong-side')
    }
  })

  it('proves all 8 new Track 2 drills (shape, traffic blockers, CIT/gearing/SIT throw, rail sidespin) fail on default and pass cleanly on both sides', () => {
    const cases = [
      [
        'shape-angle-out',
        'wrong-rails',
        (init: ReturnType<typeof initialShotForStep>, mir: boolean) => ({
          ...init,
          speed: 2.5,
          tip: vec(mir ? 0.35 : -0.35, 0.25),
        }),
      ],
      [
        'shape-hold-cut',
        'bad-shape',
        (init: ReturnType<typeof initialShotForStep>) => ({
          ...init,
          speed: 1.9,
          tip: vec(0, -0.3),
        }),
      ],
      [
        'traffic-draw-around',
        'bad-shape',
        (init: ReturnType<typeof initialShotForStep>) => ({
          ...init,
          speed: 2.5,
          tip: vec(0, -0.4),
        }),
      ],
      [
        'traffic-rail-escape',
        'hit-blocker',
        (init: ReturnType<typeof initialShotForStep>, mir: boolean) => ({
          ...init,
          speed: 2.4,
          tip: vec(mir ? 0.25 : -0.25, 0.35),
        }),
      ],
      [
        'cit-overcut-compensation',
        'missed-pot',
        (init: ReturnType<typeof initialShotForStep>, mir: boolean) => ({
          ...init,
          angle: init.angle + ((mir ? 0.3 : -0.3) * Math.PI) / 180,
        }),
      ],
      [
        'gearing-outside-english',
        'missed-pot',
        (init: ReturnType<typeof initialShotForStep>, mir: boolean) => ({
          ...init,
          tip: vec(mir ? 0.3 : -0.3, 0),
        }),
      ],
      [
        'sit-throw-pocket',
        'missed-pot',
        (init: ReturnType<typeof initialShotForStep>, mir: boolean) => ({
          ...init,
          tip: vec(mir ? 0.4 : -0.4, 0),
        }),
      ],
      [
        'sidespin-running-vs-check',
        'wrong-rails',
        (init: ReturnType<typeof initialShotForStep>, mir: boolean) => ({
          ...init,
          speed: 2.5,
          tip: vec(mir ? 0.4 : -0.4, 0.25),
        }),
      ],
    ] as const

    for (const [id, expectedFailure, solve] of cases) {
      const base = drillById(id)!
      if (!isMultiDrill(base)) throw new Error(`expected multi drill ${id}`)
      for (const [mir, drill] of [
        [false, base],
        [true, mirrorDrill(base)],
      ] as const) {
        const step = drill.steps[0]
        const init = initialShotForStep(step, drill.setup)
        const defEval = evaluateDrillStep(step, drill.setup, runMultiShot(drill.setup, init))
        expect(defEval.passed).toBe(false)
        expect(defEval.failureCode).toBe(expectedFailure)

        const solvedEval = evaluateDrillStep(
          step,
          drill.setup,
          runMultiShot(drill.setup, solve(init, mir)),
        )
        expect(solvedEval.passed).toBe(true)
      }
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
