import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { vec } from '@/physics/model'
import { clock } from '@/domain/playback'
import {
  advanceCurriculumStep,
  closeDebug,
  editCurriculumShot,
  finish,
  openCurriculumDrill,
  openDebug,
  openDrillInStudio,
  play,
  restartCurriculumDrill,
  retryCurriculumStep,
  revealCurriculumHint,
  seekFrame,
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
})
