import { describe, expect, it } from 'vitest'
import { vec } from '@/physics/model'
import { initial } from '@/domain/scenarios'
import { straight } from '@/domain/practice'
import {
  realTableFromGuided,
  realTableFromMulti,
  realTableFromPractice,
} from '@/domain/real-table-card'

describe('real-table setup card data', () => {
  it('builds diamond and cm coordinates plus pool-hall cues from planar-2 setups', () => {
    const data = realTableFromMulti(
      {
        preset: '7ft-bar',
        balls: [
          { id: 'cue', role: 'cue', p: vec(0.4953, 0.9906) },
          { id: '1', role: 'target', number: 1, p: vec(0.74295, 1.4859) },
        ],
      },
      { angle: Math.PI / 4, speed: 2.0, tip: vec(0.25, -0.25) },
    )

    expect(data.preset).toBe('7ft-bar')
    expect(data.balls[0].diamonds.x).toBeCloseTo(2, 6)
    expect(data.balls[0].diamonds.y).toBeCloseTo(4, 6)
    expect(data.balls[0].xCm).toBeCloseTo(49.53, 2)
    expect(data.stroke?.speedBand).toBe('pocket')
    expect(data.stroke?.tipCue).toEqual({ horizontalTips: 1, verticalTips: -1 })
    expect(data.stroke?.aimDeg).toBeCloseTo(45, 6)
  })

  it('supports planar-1 practice setups and guided prediction layouts', () => {
    const practiceData = realTableFromPractice(straight('stop'))
    expect(practiceData.preset).toBe('9ft-club')
    expect(practiceData.balls).toHaveLength(2)
    expect(practiceData.stroke?.speedBand).toBe('pocket')

    const guidedData = realTableFromGuided(initial)
    expect(guidedData.preset).toBe('9ft-club')
    expect(guidedData.stroke?.spinSide).toBe('right')
    expect(guidedData.stroke?.speedBand).toBe('firm')
  })
})
