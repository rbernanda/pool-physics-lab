import { R, maxTip, norm, sub, vec, type Model, type Point, type Rail } from '@/physics/model'
import { isTablePresetId, modelForPreset, type TablePresetId } from '@/physics/presets'
import type { BallId } from '@/physics/multi-model'

export type BallRole = 'cue' | 'target' | 'blocker'

export type BallSpec = {
  id: BallId
  p: Point
  role: BallRole
  number?: number
}

export type TableSetup = {
  preset: TablePresetId
  balls: BallSpec[]
  overrides?: Partial<Model>
}

export type MultiShotInput = {
  /** Clockwise radians from the positive y axis. */
  angle: number
  speed: number
  /** Front-view tip offset in ball radii, x right and y above center. */
  tip: Point
}

export type PocketId =
  'near-left' | 'near-right' | 'side-left' | 'side-right' | 'far-left' | 'far-right'

export type SpeedBand = 'soft' | 'pocket' | 'medium' | 'firm'
export type TipCue = { horizontalTips: number; verticalTips: number }

export function setupModel(setup: Pick<TableSetup, 'preset' | 'overrides'>): Model {
  return modelForPreset(setup.preset, setup.overrides)
}

/** Keep ball centers inside the cushion planes and outside pocket jaws. */
export function playableOn(p: Point, m: Model): boolean {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false
  const dx = Math.min(p.x, m.tableWidth - p.x)
  const dy = Math.min(p.y, m.tableLength - p.y)
  return (
    dx >= R &&
    dy >= R &&
    (dx > m.cornerMouth || dy > m.cornerMouth) &&
    (dx > m.sideMouth || Math.abs(p.y - m.tableLength / 2) > m.sideMouth)
  )
}

export function legalMultiSetup(setup: TableSetup, shot?: MultiShotInput): boolean {
  if (!isTablePresetId(setup.preset)) return false
  const m = setupModel(setup)
  if (
    !Number.isFinite(m.tableWidth) ||
    !Number.isFinite(m.tableLength) ||
    m.tableWidth <= 2 * R ||
    m.tableLength <= 2 * R ||
    !Number.isFinite(m.slide) ||
    m.slide <= 0 ||
    m.slide > 1 ||
    !Number.isFinite(m.rolling) ||
    m.rolling < 0
  ) {
    return false
  }

  if (setup.balls.length === 0) return false
  const seen = new Set<string>()
  let cueCount = 0

  for (const b of setup.balls) {
    if (!b.id || seen.has(b.id)) return false
    seen.add(b.id)
    if (b.role === 'cue') {
      if (b.id !== 'cue') return false
      cueCount++
    }
    if (!playableOn(b.p, m)) return false
  }

  if (shot && cueCount !== 1) return false
  if (cueCount > 1) return false

  for (let i = 0; i < setup.balls.length - 1; i++) {
    for (let j = i + 1; j < setup.balls.length; j++) {
      if (norm(sub(setup.balls[i].p, setup.balls[j].p)) < 2 * R - m.epsilon) return false
    }
  }

  if (shot) {
    if (
      !Number.isFinite(shot.angle) ||
      !Number.isFinite(shot.speed) ||
      shot.speed <= 0 ||
      !Number.isFinite(shot.tip.x) ||
      !Number.isFinite(shot.tip.y) ||
      norm(shot.tip) > maxTip + m.epsilon
    ) {
      return false
    }
  }

  return true
}

export function pocketCenter(
  pocket: PocketId,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
): Point {
  switch (pocket) {
    case 'near-left':
      return vec(0, 0)
    case 'near-right':
      return vec(m.tableWidth, 0)
    case 'side-left':
      return vec(0, m.tableLength / 2)
    case 'side-right':
      return vec(m.tableWidth, m.tableLength / 2)
    case 'far-left':
      return vec(0, m.tableLength)
    case 'far-right':
      return vec(m.tableWidth, m.tableLength)
  }
}

export function classifyPocket(
  p: Point,
  rail: Rail,
  m: Pick<Model, 'tableWidth' | 'tableLength' | 'sideMouth'>,
): PocketId {
  if (rail === 'near') return p.x <= m.tableWidth / 2 ? 'near-left' : 'near-right'
  if (rail === 'far') return p.x <= m.tableWidth / 2 ? 'far-left' : 'far-right'
  const side = rail === 'left' ? 'left' : 'right'
  if (Math.abs(p.y - m.tableLength / 2) <= m.sideMouth) return `side-${side}`
  return p.y <= m.tableLength / 2 ? `near-${side}` : `far-${side}`
}

/** Map table meters (near-left origin) to 4x8 diamond coordinates on any 1:2 table size. */
export function toDiamonds(p: Point, m: Pick<Model, 'tableWidth' | 'tableLength'>): Point {
  return vec((p.x * 4) / m.tableWidth, (p.y * 8) / m.tableLength)
}

/** Map 4x8 diamond coordinates (near-left origin) back to meters for a table size. */
export function fromDiamonds(
  dx: number,
  dy: number,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
): Point {
  return vec((dx * m.tableWidth) / 4, (dy * m.tableLength) / 8)
}

/** Qualitative pool-hall speed band for real-table setup cards. */
export function speedBand(speed: number): SpeedBand {
  if (speed < 1.4) return 'soft'
  if (speed < 2.3) return 'pocket'
  if (speed < 3.3) return 'medium'
  return 'firm'
}

/** Convert ball-radius tip offsets to pool-hall "tips" (1 tip = 0.25R, max 2 tips = 0.5R),
 * rounded to quarter-tip increments. */
export function tipOffsetInTips(tip: Point): TipCue {
  const quantize = (value: number) => {
    const rounded = Math.round(value * 4 * 4) / 4
    return Object.is(rounded, -0) ? 0 : rounded
  }
  return {
    horizontalTips: quantize(tip.x),
    verticalTips: quantize(tip.y),
  }
}
