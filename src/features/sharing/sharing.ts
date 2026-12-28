import { readInputs, type FreeInputs } from '@/domain/inputs'
import { modelVersion } from '@/physics/model'
import { pairs, threeRailPairs, type Layout } from '@/domain/scenarios'

export type SharedShot = ({ kind: 'free' } & FreeInputs) | { kind: 'guided'; layout: Layout }
type LinkResult =
  { ok: true; shot: SharedShot } | { ok: false; error: 'invalid' | 'version' | 'model' }

const prefix = '#shot='
const version = '1'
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

/** Only an allowlist of model inputs can enter the URL, even when called with a larger state object. */
export function shotLink(url: string, shot: SharedShot): string {
  const base = new URL(url)
  if (base.protocol !== 'https:' && base.protocol !== 'http:')
    throw new RangeError('Expected an HTTP(S) URL')
  const start = base.origin + base.pathname + prefix + version + '~' + modelVersion + '~'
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

/** Accept the entire fragment only. Never use a partial payload with default values. */
export function readShotLink(hash: string): LinkResult | undefined {
  if (hash === '#shot') return invalid
  if (!hash.startsWith(prefix)) return
  if (hash.length > 512) return invalid
  const [schema, model, kind, ...fields] = hash.slice(prefix.length).split('~')
  if (!/^\d+$/.test(schema)) return invalid
  if (schema !== version) return { ok: false, error: 'version' }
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
