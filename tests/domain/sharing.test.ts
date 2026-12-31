import { expect, it } from 'vitest'
import { modelVersion, vec } from '@/physics/model'
import { multiModelVersion } from '@/physics/multi-model'
import { freeStart, practice, straight } from '@/domain/practice'
import { runMultiShot } from '@/domain/multi-shot'
import type { MultiShotInput, TableSetup } from '@/domain/multi-setup'
import { initial, guided } from '@/domain/scenarios'
import { readShotLink, shotLink, type SharedShot } from '@/domain/sharing'
import { zoneFor } from '@/domain/zone'

const base = 'https://example.com/pool/'
const prefix = '#shot=1~' + modelVersion + '~'
const invalid = { ok: false, error: 'invalid' }

function roundTrip(input: SharedShot) {
  const url = new URL(shotLink(base, input))
  const result = readShotLink(url.hash)
  if (!result?.ok) throw Error('Unexpected invalid link')
  expect(result.shot).toEqual(input)
  expect(shotLink(base, result.shot)).toBe(url.href)
  return result.shot
}

it('encodes all selectable guided layouts with no guess, grade, progress or personal information', () => {
  for (const railCount of [2, 3] as const)
    for (const index of [0, 1, 2, 3, 4, 5])
      for (const mirror of [false, true])
        for (const side of ['left', 'right'] as const) {
          if (index === 5 && (mirror || railCount === 3)) continue
          const layout = { railCount, index, mirror, side }
          const shot = roundTrip({ kind: 'guided', layout })
          if (shot.kind !== 'guided') throw Error('Expected a guided shot')
          expect(guided(shot.layout).events).toEqual(guided(layout).events)
        }
  const larger = {
    kind: 'guided' as const,
    layout: { ...initial, guess: 3.2 },
    attempts: [{ name: 'Private' }],
    grade: 0.5,
  }
  expect(shotLink('https://user:pass@example.com/pool/?token=123#secret', larger)).toBe(
    base + prefix + 'guided~2~0~0~right',
  )
})

it.each(['cut', 'draw', 'stop', 'follow'] as const)(
  'reproduces %s event snapshots with and without a target',
  (drill) => {
    const original = drill === 'cut' ? freeStart() : straight(drill)
    const setup = { ...original, angle: original.angle + 1e-10, slide: 0.21 }
    for (const zone of [undefined, zoneFor(drill)]) {
      const shot = roundTrip({ kind: 'free', drill, setup, zone })
      if (shot.kind !== 'free') throw Error('Expected a free shot')
      expect(practice(shot.setup).events).toEqual(practice(setup).events)
    }
  },
)

it('preserves exact numerical inputs, including edge values and negative zero', () => {
  roundTrip({
    kind: 'free',
    drill: 'cut',
    setup: {
      ...freeStart(),
      tip: vec(-0, Number.MIN_VALUE),
      angle: Math.PI,
      speed: 5,
      slide: 0.35,
    },
  })
  roundTrip({
    kind: 'free',
    drill: 'stop',
    setup: { ...straight('stop'), tip: vec(-0.5, 0), angle: -Math.PI, speed: 0.2, slide: 0.1 },
  })
})

it('includes only allowed inputs even if given a saved shot and extra runtime fields', () => {
  const shot = {
    kind: 'free' as const,
    drill: 'cut' as const,
    setup: freeStart(),
    zone: zoneFor('cut'),
  }
  const larger = {
    ...shot,
    id: 'secret',
    name: 'private',
    modelVersion: 'obsolete',
    history: [shot],
    setup: { ...shot.setup, cue: { ...shot.setup.cue, owner: 'name' }, score: 42 },
    zone: { ...shot.zone, center: { ...shot.zone.center, contact: 'secret' } },
  }
  expect(shotLink(base + '?user=secret#shot=old', larger)).toBe(shotLink(base, shot))
  expect(() => shotLink('javascript:alert(1)', shot)).toThrow(RangeError)
  expect(() => shotLink(base, { ...shot, setup: { ...shot.setup, angle: NaN } })).toThrow(
    RangeError,
  )
  expect(() =>
    shotLink(base, { kind: 'guided', layout: { ...initial, index: 5, railCount: 3 } }),
  ).toThrow(RangeError)
})

it('distinguishes unrelated fragments, invalid data, unsupported schema and incompatible model', () => {
  for (const hash of ['', '#about', '#shots=gallery']) expect(readShotLink(hash)).toBeUndefined()
  for (const hash of [
    '#shot',
    '#shot=',
    '#shot=bad',
    '#shot=1',
    '#shot=%',
    '#shot=' + '0'.repeat(600),
  ])
    expect(readShotLink(hash)).toEqual(invalid)
  expect(readShotLink('#shot=3~' + modelVersion + '~guided~2~0~0~right')).toEqual({
    ok: false,
    error: 'version',
  })
  expect(readShotLink('#shot=1~old~guided~2~0~0~right')).toEqual({ ok: false, error: 'model' })
  expect(readShotLink('#shot=2~' + modelVersion + '~multi~9ft-club~-~0~2~0~0~-~c:0.5:0.5')).toEqual(
    {
      ok: false,
      error: 'model',
    },
  )
})

it('rejects unknown and non-selectable layouts or extra fields', () => {
  for (const fields of [
    'practice~2~0~0~right',
    'guided~2~0~0',
    'guided~2~0~0~right~1.3',
    'guided~3~5~0~left',
    'guided~2~5~1~left',
    'guided~2~6~0~left',
    'guided~2~-1~0~left',
    'guided~2~0.5~0~left',
    'guided~2~0~true~right',
    'guided~1~0~0~left',
    'guided~2~0~0~up',
    'guided~2~0~0~right&foo=1',
  ])
    expect(readShotLink(prefix + fields)).toEqual(invalid)
})

it('rejects malformed, partial, overlapping and out-of-range editable shots without snapping', () => {
  const fields = 'free~cut~0.5~0.5~0.5~1.5~0~2~0.4~0.3~0.2~0.5~1~0.16'.split('~')
  expect(readShotLink(prefix + fields.join('~'))?.ok).toBe(true)
  for (const [index, value] of [
    [1, 'far'],
    [2, '0.01'],
    [5, '0.5'],
    [5, '2.6'],
    [6, '3.15'],
    [6, 'NaN'],
    [6, ''],
    [6, ' 0'],
    [6, '0x0'],
    [7, '0.19'],
    [7, '5.1'],
    [7, '1e500'],
    [8, '0.41'],
    [9, 'Infinity'],
    [10, '0.099'],
    [10, '0.36'],
    [11, '0'],
    [12, '3'],
    [13, '0.079'],
    [13, '0.25'],
  ] as const) {
    const damaged = fields.with(index, value)
    expect(readShotLink(prefix + damaged.join('~'))).toEqual(invalid)
  }
  const corner = fields.with(2, '0.05').with(3, '0.05')
  expect(readShotLink(prefix + corner.join('~'))).toEqual(invalid)
  for (const count of [1, 10, 12, 13])
    expect(readShotLink(prefix + fields.slice(0, count).join('~'))).toEqual(invalid)
  expect(readShotLink(prefix + fields.join('~') + '~secret')).toEqual(invalid)
})

it('round-trips #shot=2 multi-ball layouts across presets, blockers, slide overrides, and zones with exact replay', () => {
  const setup: TableSetup = {
    preset: '7ft-bar',
    overrides: { slide: 0.22 },
    balls: [
      { id: 'cue', role: 'cue', p: vec(0.52, 0.72) },
      { id: '1', role: 'target', number: 1, p: vec(0.72, 1.42) },
      { id: '2', role: 'target', number: 2, p: vec(0.28, 1.54) },
      { id: 'b1', role: 'blocker', p: vec(0.5, 1.18) },
    ],
  }
  const shot: MultiShotInput = { angle: 0.24, speed: 2.4, tip: vec(-0.25, 0.15) }
  const zone = { center: vec(0.45, 1.1), radius: 0.16 }

  const decoded = roundTrip({ kind: 'multi', setup, shot, zone })
  if (decoded.kind !== 'multi') throw Error('Expected multi shot')
  expect(runMultiShot(decoded.setup, decoded.shot).result.events).toEqual(
    runMultiShot(setup, shot).result.events,
  )

  // Also works without zone or slide override (e.g. 9ft-tournament)
  const simple: TableSetup = {
    preset: '9ft-tournament',
    balls: [
      { id: 'cue', role: 'cue', p: vec(0.45, 0.55) },
      { id: '1', role: 'target', number: 1, p: vec(0.9, 1.8) },
    ],
  }
  roundTrip({ kind: 'multi', setup: simple, shot: { angle: 0.3, speed: 1.9, tip: vec(0, -0.2) } })

  // Extra runtime fields do not leak into #shot=2 URLs
  const leaky = {
    kind: 'multi' as const,
    setup: { ...setup, routeA: 'secret' },
    shot,
    zone,
    history: ['private'],
  }
  expect(shotLink(base + '?token=abc', leaky)).toBe(
    shotLink(base, { kind: 'multi', setup, shot, zone }),
  )
})

it('rejects malformed, overlapping, out-of-range, or oversized #shot=2 links', () => {
  const v2Prefix = `#shot=2~${multiModelVersion}~multi~`
  for (const bad of [
    `#shot=2~${multiModelVersion}~free~cut`,
    v2Prefix + 'unknown-preset~-~0~2~0~0~-~c:0.5:0.5',
    v2Prefix + '9ft-club~0.5~0~2~0~0~-~c:0.5:0.5',
    v2Prefix + '9ft-club~-~0~2~0~0~-~c:0.5:0.5,t:1:0.5:0.5',
    v2Prefix + '9ft-club~-~0~2~0~0~0.5:1:0.4~c:0.5:0.5,t:1:0.8:1.5',
    v2Prefix + '9ft-club~-~0~2~0~0~-~t:1:0.8:1.5',
    v2Prefix + '9ft-club~-~0~2~0~0~-~c:0.5:0.5,x:1:0.8:1.5',
    v2Prefix + '9ft-club~-~0~2~0~0~-~' + 'c:0.5:0.5,'.repeat(9).slice(0, -1),
    v2Prefix + '9ft-club~-~0~2~0~0~-~c:0.5:0.5~extra',
    '#shot=2~' + 'a'.repeat(1250),
  ]) {
    expect(readShotLink(bad), bad).toEqual(invalid)
  }
})
