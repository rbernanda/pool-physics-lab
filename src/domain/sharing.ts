import { modelVersion, vec } from '@/physics/model'
import { multiModelVersion } from '@/physics/multi-model'
import { isTablePresetId, tablePresets, type TablePresetId } from '@/physics/presets'
import { readInputs, type FreeInputs } from './inputs'
import {
  legalMultiSetup,
  setupModel,
  type BallSpec,
  type MultiShotInput,
  type TableSetup,
} from './multi-setup'
import { pairs, threeRailPairs, type Layout } from './scenarios'
import { MAX_STUDIO_BALLS } from './studio'
import type { Zone } from './zone'

export type SharedShot =
  | ({ kind: 'free' } & FreeInputs)
  | { kind: 'guided'; layout: Layout }
  | { kind: 'multi'; setup: TableSetup; shot: MultiShotInput; zone?: Zone }

type LinkResult =
  { ok: true; shot: SharedShot } | { ok: false; error: 'invalid' | 'version' | 'model' }

const prefix = '#shot='
const version1 = '1'
const version2 = '2'
const maxHashV1 = 512
const maxHashV2 = 1200
const invalid = { ok: false, error: 'invalid' } as const

// The far-first example is selectable with either spin, only in its original orientation.
function guidedShot(
  railCount: number,
  index: number,
  mirror: boolean,
  side: string,
): SharedShot | undefined {
  if (railCount !== 2 && railCount !== 3) return
  const layouts = railCount === 2 ? pairs : threeRailPairs
  if (!Number.isInteger(index) || index < 0 || index >= layouts.length) return
  if (typeof mirror !== 'boolean' || (index === 5 && mirror)) return
  if (side !== 'left' && side !== 'right') return
  return { kind: 'guided', layout: { railCount, index, mirror, side } }
}

// Keep even a signed zero and subnormal tip offsets for exact replay.
const decimal = (n: number) => (Object.is(n, -0) ? '-0' : String(n))
function numberField(raw: string) {
  const n = Number(raw)
  return decimal(n) === raw ? n : NaN
}

function encodeBall(b: BallSpec): string {
  if (b.role === 'cue') return ['c', decimal(b.p.x), decimal(b.p.y)].join(':')
  if (b.role === 'target') {
    const num = b.number ?? Number(b.id)
    if (!Number.isInteger(num) || num < 1 || num > 15) throw new RangeError('Invalid target ball')
    return ['t', String(num), decimal(b.p.x), decimal(b.p.y)].join(':')
  }
  const match = /^b([1-8])$/.exec(b.id)
  if (!match) throw new RangeError('Invalid blocker ball')
  return ['b', match[1], decimal(b.p.x), decimal(b.p.y)].join(':')
}

function decodeBall(raw: string): BallSpec | undefined {
  const parts = raw.split(':')
  if (parts[0] === 'c' && parts.length === 3) {
    const x = numberField(parts[1])
    const y = numberField(parts[2])
    if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined
    return { id: 'cue', role: 'cue', p: vec(x, y) }
  }
  if (parts[0] === 't' && parts.length === 4) {
    const num = numberField(parts[1])
    const x = numberField(parts[2])
    const y = numberField(parts[3])
    if (!Number.isInteger(num) || num < 1 || num > 15) return undefined
    if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined
    return { id: String(num), role: 'target', number: num, p: vec(x, y) }
  }
  if (parts[0] === 'b' && parts.length === 4) {
    const idx = numberField(parts[1])
    const x = numberField(parts[2])
    const y = numberField(parts[3])
    if (!Number.isInteger(idx) || idx < 1 || idx > 8) return undefined
    if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined
    return { id: `b${idx}`, role: 'blocker', p: vec(x, y) }
  }
  return undefined
}

function validMultiZone(zone: Zone, setup: TableSetup): boolean {
  const m = setupModel(setup)
  if (
    !Number.isFinite(zone.center.x) ||
    !Number.isFinite(zone.center.y) ||
    !Number.isFinite(zone.radius)
  ) {
    return false
  }
  return (
    zone.radius >= 0.08 - 1e-9 &&
    zone.radius <= 0.24 + 1e-9 &&
    zone.center.x >= 0 &&
    zone.center.x <= m.tableWidth &&
    zone.center.y >= 0 &&
    zone.center.y <= m.tableLength
  )
}

/** Only an allowlist of model inputs can enter the URL, even when called with a larger state object. */
export function shotLink(url: string, shot: SharedShot): string {
  const base = new URL(url)
  if (base.protocol !== 'https:' && base.protocol !== 'http:')
    throw new RangeError('Expected an HTTP(S) URL')

  if (shot.kind === 'multi') {
    const { setup, shot: input, zone } = shot
    if (
      !isTablePresetId(setup.preset) ||
      setup.balls.length === 0 ||
      setup.balls.length > MAX_STUDIO_BALLS ||
      !legalMultiSetup(setup, input)
    ) {
      throw new RangeError('Invalid multi-ball shot setup')
    }
    if (zone && !validMultiZone(zone, setup)) {
      throw new RangeError('Invalid multi-ball target zone')
    }
    const presetSlide = tablePresets[setup.preset].slide
    const slideOverride =
      setup.overrides?.slide !== undefined && Math.abs(setup.overrides.slide - presetSlide) > 1e-9
        ? setup.overrides.slide
        : undefined
    if (slideOverride !== undefined && (slideOverride < 0.1 || slideOverride > 0.35)) {
      throw new RangeError('Invalid slide override')
    }
    const zoneToken = zone
      ? [decimal(zone.center.x), decimal(zone.center.y), decimal(zone.radius)].join(':')
      : '-'
    const ballsToken = setup.balls.map(encodeBall).join(',')
    const start = base.origin + base.pathname + prefix + version2 + '~' + multiModelVersion + '~'
    return (
      start +
      [
        'multi',
        setup.preset,
        slideOverride === undefined ? '-' : decimal(slideOverride),
        decimal(input.angle),
        decimal(input.speed),
        decimal(input.tip.x),
        decimal(input.tip.y),
        zoneToken,
        ballsToken,
      ].join('~')
    )
  }

  const start = base.origin + base.pathname + prefix + version1 + '~' + modelVersion + '~'
  if (shot.kind === 'guided') {
    const { railCount = 2, index, mirror, side } = shot.layout
    if (!guidedShot(railCount, index, mirror, side)) throw new RangeError('Invalid layout')
    return start + ['guided', railCount, index, Number(mirror), side].join('~')
  }
  const inputs = shot.kind === 'free' && readInputs(shot)
  if (!inputs) throw new RangeError('Invalid shot setup')
  const { drill, setup, zone } = inputs
  const { cue, object, angle, speed, tip, slide } = setup
  const numbers = [cue.x, cue.y, object.x, object.y, angle, speed, tip.x, tip.y, slide]
  if (zone) numbers.push(zone.center.x, zone.center.y, zone.radius)
  return start + ['free', drill, ...numbers.map(decimal)].join('~')
}

function readMultiShotFields(fields: string[]): LinkResult {
  if (fields.length !== 8) return invalid
  const [presetRaw, slideRaw, angleRaw, speedRaw, txRaw, tyRaw, zoneRaw, ballsRaw] = fields
  if (!isTablePresetId(presetRaw)) return invalid
  const preset: TablePresetId = presetRaw

  let overrides: TableSetup['overrides']
  if (slideRaw !== '-') {
    const slide = numberField(slideRaw)
    if (!Number.isFinite(slide) || slide < 0.1 || slide > 0.35) return invalid
    overrides = { slide }
  }

  const angle = numberField(angleRaw)
  const speed = numberField(speedRaw)
  const tx = numberField(txRaw)
  const ty = numberField(tyRaw)
  if (
    !Number.isFinite(angle) ||
    !Number.isFinite(speed) ||
    !Number.isFinite(tx) ||
    !Number.isFinite(ty)
  ) {
    return invalid
  }

  if (!ballsRaw) return invalid
  const rawBalls = ballsRaw.split(',')
  if (rawBalls.length === 0 || rawBalls.length > MAX_STUDIO_BALLS) return invalid
  const balls: BallSpec[] = []
  for (const token of rawBalls) {
    const decoded = decodeBall(token)
    if (!decoded) return invalid
    balls.push(decoded)
  }

  const setup: TableSetup = overrides ? { preset, balls, overrides } : { preset, balls }
  const shot: MultiShotInput = { angle, speed, tip: vec(tx, ty) }
  if (!legalMultiSetup(setup, shot)) return invalid

  let zone: Zone | undefined
  if (zoneRaw !== '-') {
    const zParts = zoneRaw.split(':')
    if (zParts.length !== 3) return invalid
    const [zx, zy, zr] = zParts.map(numberField)
    zone = { center: vec(zx, zy), radius: zr }
    if (!validMultiZone(zone, setup)) return invalid
  }

  return { ok: true, shot: { kind: 'multi', setup, shot, zone } }
}

/** Accept the entire fragment only. Never use a partial payload with default values. */
export function readShotLink(hash: string): LinkResult | undefined {
  if (hash === '#shot') return invalid
  if (!hash.startsWith(prefix)) return
  if (hash.length > maxHashV2) return invalid
  const [schema, model, kind, ...fields] = hash.slice(prefix.length).split('~')
  if (!/^\d{1,4}$/.test(schema)) return invalid
  if (schema === version1) {
    if (hash.length > maxHashV1) return invalid
    if (!model) return invalid
    if (model !== modelVersion) return { ok: false, error: 'model' }
    if (kind === 'guided' && fields.length === 4) {
      const [count, index, mirror, side] = fields
      if (mirror !== '0' && mirror !== '1') return invalid
      const shot = guidedShot(numberField(count), numberField(index), mirror === '1', side)
      return shot ? { ok: true, shot } : invalid
    }
    if (kind !== 'free' || (fields.length !== 10 && fields.length !== 13)) return invalid
    const [cx, cy, ox, oy, angle, speed, tx, ty, slide, zx, zy, radius] = fields
      .slice(1)
      .map(numberField)
    const setup = {
      cue: { x: cx, y: cy },
      object: { x: ox, y: oy },
      angle,
      speed,
      tip: { x: tx, y: ty },
      slide,
    }
    const zone = fields.length === 13 ? { center: { x: zx, y: zy }, radius } : undefined
    const inputs = readInputs({ drill: fields[0], setup, zone })
    return inputs ? { ok: true, shot: { kind: 'free', ...inputs } } : invalid
  }
  if (schema === version2) {
    if (hash.length > maxHashV2) return invalid
    if (!model) return invalid
    if (model !== multiModelVersion) return { ok: false, error: 'model' }
    if (kind !== 'multi') return invalid
    return readMultiShotFields(fields)
  }
  return { ok: false, error: 'version' }
}
