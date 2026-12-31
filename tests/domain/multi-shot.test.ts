import { describe, expect, it } from 'vitest'
import { R, add, sub, unit, vec } from '@/physics/model'
import { modelForPreset } from '@/physics/presets'
import { pocketCenter, type TableSetup } from '@/domain/multi-setup'
import { runMultiShot, runShotSequence } from '@/domain/multi-shot'

function aimAt(from: { x: number; y: number }, to: { x: number; y: number }) {
  const d = sub(to, from)
  return Math.atan2(d.x, d.y)
}

describe('multi-shot runner and sequencing', () => {
  it('runs a 2-ball mini-runout consecutively from Shot 1 resting state', () => {
    const m = modelForPreset('9ft-club')
    const farRight = pocketCenter('far-right', m)
    const farLeft = pocketCenter('far-left', m)

    const b1 = vec(m.tableWidth - 0.35, m.tableLength - 0.35)
    const dir1 = unit(sub(farRight, b1))
    const cueStart = add(b1, dir1, -0.45)

    const b2 = vec(0.35, m.tableLength - 0.35)
    const setup: TableSetup = {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: cueStart },
        { id: '1', role: 'target', number: 1, p: b1 },
        { id: '2', role: 'target', number: 2, p: b2 },
      ],
    }

    // Shot 1: straight stop shot potting the 1-ball into far-right corner
    const shot1 = runMultiShot(setup, {
      angle: aimAt(cueStart, b1),
      speed: 2.0,
      tip: vec(0, -0.18),
    })

    expect(shot1.status).toBe('rest')
    expect(shot1.scratched).toBe(false)
    expect(shot1.firstHit).toBe('1')
    expect(shot1.potted.map((p) => [p.id, p.pocket])).toEqual([['1', 'far-right']])
    expect(shot1.nextSetup.balls.map((b) => b.id)).toEqual(['cue', '2'])

    // Compute exact ghost aim for Shot 2 from where cue actually came to rest
    const cueAfter1 = shot1.nextSetup.balls.find((b) => b.id === 'cue')!.p
    const ghost2 = add(b2, unit(sub(farLeft, b2)), -2 * R)
    const seq = runShotSequence(setup, [
      { angle: aimAt(cueStart, b1), speed: 2.0, tip: vec(0, -0.18) },
      { angle: aimAt(cueAfter1, ghost2), speed: 2.2, tip: vec(0, 0) },
    ])

    expect(seq.completed).toBe(true)
    expect(seq.stoppedAt).toBeNull()
    expect(seq.scratched).toBe(false)
    expect(seq.shots).toHaveLength(2)
    expect(seq.shots[1].firstHit).toBe('2')
    expect(seq.shots[1].potted.map((p) => [p.id, p.pocket])).toEqual([['2', 'far-left']])
    expect(seq.finalSetup.balls.map((b) => b.id)).toEqual(['cue'])
  })

  it('tracks cue rails before first ball hit on a 1-rail kick around a blocker', () => {
    const setup: TableSetup = {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.4, 0.8) },
        { id: 'blocker', role: 'blocker', p: vec(0.4, 1.2) },
        { id: '1', role: 'target', number: 1, p: vec(0.4, 1.6) },
      ],
    }

    // Mirror target across the left cushion plane (x = R)
    const bounceY = 1.2
    const aimPoint = vec(R, bounceY)
    const outcome = runMultiShot(setup, {
      angle: aimAt(setup.balls[0].p, aimPoint),
      speed: 2.6,
      tip: vec(0, 0),
    })

    expect(outcome.status).toBe('rest')
    expect(outcome.cueRailsBeforeHit).toEqual(['left'])
    expect(outcome.firstHit).toBe('1')
    expect(outcome.blockerContacts).toEqual([])
  })

  it('records blocker contacts and halts a shot sequence on scratch', () => {
    const m = modelForPreset('9ft-club')
    const setup: TableSetup = {
      preset: '9ft-club',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.4, 1.27) },
        { id: 'blocker', role: 'blocker', p: vec(0.6, 1.6) },
      ],
    }

    // Direct hit into blocker
    const hitBlocker = runMultiShot(setup, {
      angle: aimAt(setup.balls[0].p, setup.balls[1].p),
      speed: 1.8,
      tip: vec(0, 0),
    })
    expect(hitBlocker.firstHit).toBe('blocker')
    expect(hitBlocker.blockerContacts).toEqual(['blocker'])

    // Scratch directly into side-left pocket terminates sequence before shot 2
    const sideLeft = pocketCenter('side-left', m)
    const seq = runShotSequence(setup, [
      { angle: aimAt(setup.balls[0].p, sideLeft), speed: 2.0, tip: vec(0, 0) },
      { angle: 0, speed: 1.5, tip: vec(0, 0) },
    ])

    expect(seq.completed).toBe(false)
    expect(seq.scratched).toBe(true)
    expect(seq.stoppedAt).toBe(0)
    expect(seq.shots).toHaveLength(1)
    expect(seq.finalSetup.balls.find((b) => b.id === 'cue')).toBeUndefined()
  })

  it('records object-ball rail contacts before pocketing on a 1-rail bank shot', () => {
    const setup: TableSetup = {
      preset: '7ft-bar',
      balls: [
        { id: 'cue', role: 'cue', p: vec(0.62, 1.16) },
        { id: '1', role: 'target', number: 1, p: vec(0.32, 1.32) },
      ],
    }

    const banked = runMultiShot(setup, {
      angle: (-60.4 * Math.PI) / 180,
      speed: 2.7,
      tip: vec(0, 0),
    })
    expect(banked.status).toBe('rest')
    expect(banked.scratched).toBe(false)
    expect(banked.potted.map((p) => [p.id, p.pocket])).toEqual([['1', 'far-right']])
    expect(banked.objectRailsBeforePot['1']).toEqual(['left'])
  })
})
