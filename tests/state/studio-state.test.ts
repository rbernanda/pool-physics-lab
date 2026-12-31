import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { vec } from '@/physics/model'
import { clock } from '@/domain/playback'
import { shotLink } from '@/domain/sharing'
import {
  addStudioBallAction,
  clearStudioRouteA,
  closeDebug,
  editMultiStudio,
  finish,
  loadShotLink,
  openCurriculumDrill,
  openDebug,
  openDrillInStudio,
  play,
  prepare,
  removeStudioBallAction,
  seekFrame,
  selectDrill,
  setDebugEnabled,
  setStudioMode,
  setStudioPreset,
  toggleDiamondLines,
  toggleGuide,
  toggleZone,
  undo,
  useLab,
} from '@/state/lab-store'

const state = useLab.getState

describe('unified multi-ball practice studio store', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    })
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    selectDrill('cut')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('promotes planar-1 to multiStudio when adding balls or changing presets and demotes cleanly back to planar-1', () => {
    expect(state().workspace).toBe('studio')
    expect(state().setup).toBeDefined()
    expect(state().multiStudio).toBeUndefined()

    // Adding a blocker promotes into multiStudio in Move mode
    expect(addStudioBallAction('blocker')).toBe(true)
    expect(state().setup).toBeUndefined()
    expect(state().multiStudio?.setup.balls).toHaveLength(3)
    expect(state().studioMode).toBe('move')
    expect(state().selectedBallId).toBe('b1')

    // Removing the blocker on 9ft-club seamlessly returns to classic planar-1
    expect(removeStudioBallAction('b1')).toBe(true)
    expect(state().multiStudio).toBeUndefined()
    expect(state().setup).toBeDefined()

    // Switching to 7ft-bar promotes into multiStudio; switching back to 9ft-club demotes back
    expect(setStudioPreset('7ft-bar')).toBe(true)
    expect(state().multiStudio?.setup.preset).toBe('7ft-bar')
    expect(setStudioPreset('9ft-club')).toBe(true)
    expect(state().multiStudio).toBeUndefined()
    expect(state().setup).toBeDefined()
  })

  it('supports Pin Route A / Compare Route B, moving-ball auto-clear, undo, Ghost Ball, and planar-2 Debug', () => {
    expect(addStudioBallAction('target')).toBe(true)
    expect(state().multiStudio?.setup.balls).toHaveLength(3)

    toggleGuide()
    expect(state().multiStudio?.guide).toBe(true)
    expect(state().multiStudio?.guideData?.contact).toBeDefined()

    toggleZone()
    expect(state().multiStudio?.zone).toBeDefined()
    expect(state().studioMode).toBe('target')

    setStudioMode('aim')
    play()
    finish()
    expect(state().multiStudio?.outcome).toBeDefined()

    // Pin Route A -> tweak tip -> shoot Route B
    prepare(true)
    expect(state().phase).toBe('ready')
    expect(state().multiStudio?.routeA).toBeDefined()
    expect(editMultiStudio({ shot: { tip: vec(0.25, 0.25) } })).toBe(true)
    expect(state().multiStudio?.routeA).toBeDefined()
    play()
    finish()
    expect(state().multiStudio?.routeA).toBeDefined()
    expect(state().multiStudio?.outcome).toBeDefined()

    // Open planar-2 Physics Debug on multiStudio shot
    setDebugEnabled(true)
    openDebug()
    expect(state().debug).toBeDefined()
    seekFrame(0)
    expect(clock.time).toBe(0)
    closeDebug()
    expect(state().debug).toBeUndefined()

    // Edit -> moving a ball clears Route A; undo restores position
    prepare()
    const origPos = state().multiStudio!.setup.balls.find((b) => b.id === '2')!.p
    expect(editMultiStudio({ move: { id: '2', p: vec(0.25, 0.65) } })).toBe(true)
    expect(state().multiStudio?.routeA).toBeUndefined()
    undo()
    expect(state().multiStudio!.setup.balls.find((b) => b.id === '2')!.p).toEqual(origPos)

    clearStudioRouteA()
    expect(state().multiStudio?.routeA).toBeUndefined()
  })

  it('hands off 3-ball and blocker Curriculum drills directly into Multi-Ball Studio with Ghost Ball on', () => {
    openCurriculumDrill('traffic-rail-escape', false)
    expect(openDrillInStudio()).toBe(true)
    expect(state().workspace).toBe('studio')
    expect(state().multiStudio).toBeDefined()
    expect(state().multiStudio?.setup.balls).toHaveLength(4)
    expect(state().multiStudio?.setup.balls.some((b) => b.role === 'blocker')).toBe(true)
    expect(state().multiStudio?.guide).toBe(true)
  })

  it('toggles Studio diamond sight-lines and loads #shot=2 multi-ball links cleanly', () => {
    expect(state().diamondLines).toBe(false)
    toggleDiamondLines()
    expect(state().diamondLines).toBe(true)
    toggleDiamondLines()
    expect(state().diamondLines).toBe(false)

    // Load a 7ft-bar 3-ball + blocker #shot=2 link directly into Multi-Ball Studio
    const url = new URL(
      shotLink('https://example.com/pool/', {
        kind: 'multi',
        setup: {
          preset: '7ft-bar',
          balls: [
            { id: 'cue', role: 'cue', p: vec(0.5, 0.72) },
            { id: '1', role: 'target', number: 1, p: vec(0.7, 1.4) },
            { id: 'b1', role: 'blocker', p: vec(0.5, 1.1) },
          ],
        },
        shot: { angle: 0.25, speed: 2.3, tip: vec(-0.2, 0.1) },
        zone: { center: vec(0.45, 1.1), radius: 0.16 },
      }),
    )
    expect(loadShotLink(url.hash)).toBe(true)
    expect(state().workspace).toBe('studio')
    expect(state().linkNotice).toBe('loaded')
    expect(state().multiStudio?.setup.preset).toBe('7ft-bar')
    expect(state().multiStudio?.setup.balls).toHaveLength(3)
    expect(state().multiStudio?.zone?.radius).toBeCloseTo(0.16, 6)
  })
})
