import { expect, it } from 'vitest'
import { modelVersion } from '@/physics/model'
import { freeStart } from '@/domain/practice'
import {
  newContact,
  newDraft,
  parseDraft,
  repeatDraft,
  started,
  trialSetup,
  type Draft,
} from '@/features/validation/draft'
import { protocolSetup } from '@/features/validation/protocols'
import { protocols } from '@/features/validation/types'

function draft(): Draft {
  return {
    ...newDraft('custom', freeStart()),
    equipment: ' House cue ',
    surface: ' New cloth ',
    uncertainty: '0,5',
    sample: 'holdout',
  }
}

const parse = (d: Draft) => parseDraft(d, 'trial-7', 12345)
const ball = { ...newContact(1), key: 'ball' } as const
const rail = { ...newContact(3), key: 'cue:rail:far' } as const

it('accepts comma and point decimals, converting only center coordinates from cm to m', () => {
  const d = draft()
  d.speed = ' 2,3 '
  d.tip = { x: '-0,2', y: '+0.15' }
  d.cueRest = { pocket: false, x: '55,5', y: '81.5' }
  d.objectRest.pocket = true
  d.contacts = [
    {
      ...ball,
      x: '75',
      y: '185,5',
      entrySpeed: '1,9',
      entryAngle: '40.5',
      spinZ: '-112,75',
      exitAngle: '-0,42',
    },
  ]
  expect(parse(d)).toStrictEqual({
    id: 'trial-7',
    dateMs: 12345,
    modelVersion,
    protocol: 'custom',
    sample: 'holdout',
    equipment: 'House cue',
    surface: 'New cloth',
    uncertaintyCm: 0.5,
    setup: { ...freeStart(), speed: 2.3, tip: { x: -0.2, y: 0.15 } },
    cueRest: { x: 0.555, y: 0.815 },
    objectRest: 'pocket',
    contacts: [
      {
        key: 'ball',
        order: 1,
        position: { x: 0.75, y: 1.855 },
        entrySpeed: 1.9,
        entryAngle: 40.5,
        spinZ: -112.75,
        exitAngle: -0.42,
      },
    ],
  })
})

it('preserves measured zeros and leaves unmeasured values absent', () => {
  const d = draft()
  expect(started(d)).toBe(false)
  expect(parse(d)).toBe('empty')
  d.contacts = [
    { ...ball, entryAngle: '  ', spinZ: '0', exitAngle: '0,0' },
    { ...rail, x: '0', y: '0', entrySpeed: '0' },
  ]
  expect(started(d)).toBe(true)
  const result = parse(d)
  if (typeof result === 'string') throw Error(result)
  expect(result).not.toHaveProperty('cueRest')
  expect(result).not.toHaveProperty('objectRest')
  expect(result.contacts).toStrictEqual([
    { order: 1, key: 'ball', spinZ: 0, exitAngle: 0 },
    { order: 3, key: 'cue:rail:far', position: { x: 0, y: 0 }, entrySpeed: 0 },
  ])
  d.contacts = []
  d.cueRest.pocket = true
  expect(started(d)).toBe(true)
  expect(parse(d)).toMatchObject({ cueRest: 'pocket' })
})

it('requires complete in-bounds pairs at rest and at contact', () => {
  for (const [x, y] of [
    ['', '15'],
    ['0', ''],
    ['1', '-1'],
    ['127,1', '1'],
    ['0', '254.01'],
    ['1,2.3', '2'],
    ['NaN', '20'],
  ]) {
    const d = draft()
    d.objectRest = { x, y, pocket: false }
    expect(started(d)).toBe(true)
    expect(parse(d)).toBe('coordinates')
    d.objectRest = { x: '', y: '', pocket: false }
    d.contacts = [{ ...ball, x, y }]
    expect(parse(d)).toBe('coordinates')
  }
  expect(parse({ ...draft(), cueRest: { x: '127', y: '254', pocket: false } })).toMatchObject({
    cueRest: { x: 1.27, y: 2.54 },
  })
})

it('requires both equipment and cloth plus positive, bounded uncertainty', () => {
  const d = draft()
  d.objectRest.pocket = true
  expect(parse({ ...d, equipment: '  ' })).toBe('conditions')
  expect(parse({ ...d, surface: '' })).toBe('conditions')
  for (const uncertainty of ['', '0', '-1', '100.1', '0,5,1', '1e2'])
    expect(parse({ ...d, uncertainty })).toBe('precision')
})

it('rejects speed outside the editable range and tip offsets outside half a radius', () => {
  const d = draft()
  d.contacts = [ball]
  for (const speed of ['', '0,19', '5.01', '1e0', 'Infinity'])
    expect(parse({ ...d, speed })).toBe('launch')
  for (const tip of [
    { x: '0.4', y: '0,4' },
    { x: '', y: '0' },
    { x: 'x', y: '0' },
  ])
    expect(parse({ ...d, tip })).toBe('launch')
  for (const speed of ['0,2', '5'])
    expect(parse({ ...d, speed, tip: { x: '-0,3', y: '0.4' } })).toMatchObject({
      setup: { tip: { x: -0.3, y: 0.4 } },
    })
})

it('retains the selected protocol and exact original inputs even when display values are rounded', () => {
  const prior = draft()
  prior.contacts = [ball]
  prior.speed = '3,2'
  for (const protocol of protocols) {
    const setup = protocolSetup(protocol)
    const next = newDraft(protocol, setup, prior)
    expect(started(next)).toBe(false)
    expect(trialSetup(next)).toStrictEqual(setup)
    expect(parse({ ...next, contacts: [ball] })).toMatchObject({
      protocol,
      setup,
      sample: 'holdout',
      uncertaintyCm: 0.5,
      equipment: 'House cue',
      surface: 'New cloth',
    })
  }
})

it('repeats the edited physical conditions and split without copying any observations', () => {
  const d = draft()
  d.tip = { x: '0.123456789', y: '0.08' }
  d.speed = '2.32000045'
  d.contacts = [ball]
  d.cueRest = { x: '0', y: '82', pocket: false }
  d.objectRest.pocket = true
  const saved = parse(d)
  if (typeof saved === 'string') throw Error(saved)
  const next = repeatDraft(saved)
  expect(started(next)).toBe(false)
  expect(parse(next)).toBe('empty')
  expect(trialSetup(next)).toEqual(saved.setup)
  const rerun = parseDraft({ ...next, contacts: [rail] }, 'trial-8', 54321)
  expect(rerun).toMatchObject({
    id: 'trial-8',
    dateMs: 54321,
    protocol: saved.protocol,
    setup: saved.setup,
    sample: 'holdout',
    equipment: saved.equipment,
    surface: saved.surface,
    uncertaintyCm: saved.uncertaintyCm,
    contacts: [{ key: rail.key, order: 3 }],
  })
  expect(rerun).not.toHaveProperty('cueRest')
  expect(rerun).not.toHaveProperty('objectRest')
})

it('requires a contact kind and increasing integer event numbers while allowing skipped events', () => {
  for (const contacts of [
    [newContact(1)],
    [rail, ball],
    [ball, ball],
    ...['0', '1.5', '257', 'bad', ''].map((order) => [{ ...ball, order }]),
  ])
    expect(parse({ ...draft(), contacts })).toBe('sequence')
  expect(parse({ ...draft(), contacts: [ball, { ...rail, order: '256' }] })).toMatchObject({
    contacts: [
      { order: 1, key: 'ball' },
      { order: 256, key: rail.key },
    ],
  })
})

it('flags contact and finish conflicts with a recorded pocket', () => {
  const d = draft()
  const pocket = { ...newContact(2), key: 'object:pocket:right' } as const
  d.contacts = [ball, pocket, rail]
  expect(parse(d)).toMatchObject({
    contacts: [{ key: 'ball' }, { key: pocket.key }, { key: rail.key }],
  })
  d.contacts.push({ ...ball, order: '4' })
  expect(parse(d)).toBe('pocketConflict')
  d.contacts.pop()
  d.objectRest = { x: '40', y: '100', pocket: false }
  expect(parse(d)).toBe('pocketConflict')
  d.objectRest = { x: '', y: '', pocket: true }
  expect(parse(d)).toMatchObject({ objectRest: 'pocket' })
})

it('rejects malformed optional readings and invalid rebound angles', () => {
  for (const row of [
    { ...ball, spinZ: 'oops' },
    { ...ball, entryAngle: '90,01' },
    { ...rail, exitAngle: '-1' },
    { ...rail, entrySpeed: '-0.01' },
  ])
    expect(parse({ ...draft(), contacts: [row] })).toBe('reading')
})
