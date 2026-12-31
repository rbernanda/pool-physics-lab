import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { vec } from '@/physics/model'
import { clock } from '@/domain/playback'
import { runMultiShot } from '@/domain/multi-shot'
import {
  advanceCurriculumStep,
  closeDebug,
  dropCurriculumPrediction,
  editCurriculumShot,
  finish,
  nudgeCurriculumCue,
  nudgeCurriculumPrediction,
  openCurriculumDrill,
  openDebug,
  openDrillInStudio,
  placeCurriculumCue,
  play,
  restartCurriculumDrill,
  retryCurriculumStep,
  revealCurriculumHint,
  seekFrame,
  setCurriculumBihMode,
  setCurriculumPrediction,
  setDebugEnabled,
  setWorkspace,
  toggleCurriculumMirror,
  useLab,
} from '@/state/lab-store'

const state = useLab.getState

describe('curriculum and workspace store transitions', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    })
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    useLab.setState({ curriculumRecords: {}, attempts: [] })
    openCurriculumDrill('stun-stop-intro', false)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('runs Track 1 drill cleanly, mirrors, earns Mastered, and hands off 2-ball drill to Studio', () => {
    expect(state().workspace).toBe('curriculum')
    expect(state().curriculumSession?.drillId).toBe('stun-stop-intro')
    expect(state().curriculumSession?.hintRevealed).toBe(true)

    // Vertical tip mode clamps horizontal spin to 0
    expect(editCurriculumShot({ tip: vec(0.3, -0.25) })).toBe(true)
    expect(state().curriculumSession?.shotInput.tip).toEqual(vec(0, -0.25))

    play()
    finish()
    expect(state().curriculumSession?.runPassed).toBe(true)
    expect(state().curriculumSession?.runClean).toBe(true)
    expect(state().curriculumRecords['stun-stop-intro']?.originalPassedClean).toBe(true)

    // Mirror side and pass cleanly -> both sides mastered
    toggleCurriculumMirror()
    expect(state().curriculumSession?.mirrored).toBe(true)
    editCurriculumShot({ tip: vec(0, -0.25) })
    play()
    finish()
    expect(state().curriculumRecords['stun-stop-intro']?.mirrorPassedClean).toBe(true)

    // 2-ball drill hands off into Practice Studio
    expect(openDrillInStudio()).toBe(true)
    expect(state().workspace).toBe('studio')
    expect(state().setup).toBeDefined()
    expect(state().curriculumSession).toBeUndefined()
  })

  it('handles multi-shot advance, retry-from-lie, hint penalty, and planar-2 debug stepping', () => {
    openCurriculumDrill('two-ball-runout', false)
    expect(state().curriculumSession?.hintRevealed).toBe(false)
    revealCurriculumHint()
    expect(state().curriculumSession?.usedHintInRun).toBe(true)

    // Fail Shot 1 on default follow, then retry from same lie
    play()
    finish()
    expect(state().curriculumSession?.lastEval?.passed).toBe(false)
    retryCurriculumStep()
    expect(state().curriculumSession?.retriedInRun).toBe(true)

    // Restart clean run, pass Shot 1 -> advance to Shot 2 -> pass Shot 2 cleanly
    restartCurriculumDrill()
    expect(state().curriculumSession?.usedHintInRun).toBe(false)
    expect(state().curriculumSession?.retriedInRun).toBe(false)

    editCurriculumShot({ speed: 2.1, tip: vec(0, -0.3) })
    play()
    finish()
    expect(state().curriculumSession?.lastEval?.passed).toBe(true)
    expect(state().curriculumSession?.runFinished).toBe(false)

    // Open planar-2 Physics Debug on Shot 1
    setDebugEnabled(true)
    expect(state().debugEnabled).toBe(true)
    openDebug()
    expect(state().debug).toBeDefined()
    seekFrame(0)
    expect(clock.time).toBe(0)
    closeDebug()
    expect(state().debug).toBeUndefined()

    expect(advanceCurriculumStep()).toBe(true)
    expect(state().curriculumSession?.stepIndex).toBe(1)
    play()
    finish()
    expect(state().curriculumSession?.runPassed).toBe(true)
    expect(state().curriculumSession?.runClean).toBe(true)

    // Switching to Physics Lab and back preserves active drill
    setWorkspace('lab')
    expect(state().workspace).toBe('lab')
    setWorkspace('curriculum')
    expect(state().workspace).toBe('curriculum')
    expect(state().activeDrillId).toBe('two-ball-runout')
  })

  it('guards predict-cloth drills until a marker is placed and tracks clean mirror mastery', () => {
    openCurriculumDrill('follow-30-predict', false)
    expect(state().curriculumSession?.predictedPoint).toBeUndefined()

    // Play is blocked until a cloth prediction marker exists
    play()
    expect(state().phase).toBe('ready')

    // Keyboard drop + nudge places and moves the reticle inside bounds
    dropCurriculumPrediction()
    const dropped = state().curriculumSession!.predictedPoint!
    expect(dropped).toBeDefined()
    nudgeCurriculumPrediction(vec(0.05, -0.05))
    expect(state().curriculumSession!.predictedPoint!.x).toBeCloseTo(dropped.x + 0.05, 5)
    expect(state().curriculumSession!.predictedPoint!.y).toBeCloseTo(dropped.y - 0.05, 5)

    // Hint marks the run assisted without placing the answer
    revealCurriculumHint()
    expect(state().curriculumSession?.usedHintInRun).toBe(true)

    // Clean restart, place reticle at actual rest point on both sides -> Mastered
    restartCurriculumDrill()
    expect(state().curriculumSession?.predictedPoint).toBeUndefined()
    expect(state().curriculumSession?.usedHintInRun).toBe(false)

    const origSession = state().curriculumSession!
    const origRest = runMultiShot(
      origSession.currentSetup,
      origSession.shotInput,
    ).nextSetup.balls.find((b) => b.role === 'cue')!.p
    setCurriculumPrediction(origRest)
    play()
    finish()
    expect(state().curriculumSession?.runPassed).toBe(true)
    expect(state().curriculumSession?.runClean).toBe(true)
    expect(state().curriculumRecords['follow-30-predict']?.originalPassedClean).toBe(true)

    toggleCurriculumMirror()
    const mirSession = state().curriculumSession!
    const mirRest = runMultiShot(
      mirSession.currentSetup,
      mirSession.shotInput,
    ).nextSetup.balls.find((b) => b.role === 'cue')!.p
    setCurriculumPrediction(mirRest)
    play()
    finish()
    expect(state().curriculumRecords['follow-30-predict']?.mirrorPassedClean).toBe(true)
  })

  it('supports free Ball-in-Hand placement on Step 1 without losing clean-run mastery', () => {
    openCurriculumDrill('runout-bih-two-ball', false)
    expect(state().curriculumSession?.bihMode).toBe('place')

    // Place cue ball freely and nudge it without any hint/retry penalty
    expect(placeCurriculumCue(vec(0.8, 1.46))).toBe(true)
    expect(nudgeCurriculumCue(vec(0.04, 0))).toBe(true)
    expect(state().curriculumSession?.currentSetup.balls[0].p.x).toBeCloseTo(0.84, 5)
    expect(state().curriculumSession?.retriedInRun).toBe(false)
    expect(state().curriculumSession?.usedHintInRun).toBe(false)

    setCurriculumBihMode('aim')
    expect(state().curriculumSession?.bihMode).toBe('aim')

    editCurriculumShot({ speed: 2.0, tip: vec(0, -0.35) })
    play()
    finish()
    expect(state().curriculumSession?.lastEval?.passed).toBe(true)

    expect(advanceCurriculumStep()).toBe(true)
    expect(state().curriculumSession?.bihMode).toBe('aim')
    play()
    finish()
    expect(state().curriculumSession?.runPassed).toBe(true)
    expect(state().curriculumSession?.runClean).toBe(true)

    // Restart clean returns to Step 1 in Ball-in-Hand place mode
    restartCurriculumDrill()
    expect(state().curriculumSession?.stepIndex).toBe(0)
    expect(state().curriculumSession?.bihMode).toBe('place')
  })
})
