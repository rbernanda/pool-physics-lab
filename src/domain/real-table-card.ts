import { defaults, type Point } from '@/physics/model'
import { defaultTablePreset, type TablePresetId } from '@/physics/presets'
import {
  setupModel,
  speedBand,
  tipOffsetInTips,
  toDiamonds,
  type BallRole,
  type MultiShotInput,
  type SpeedBand,
  type TableSetup,
  type TipCue,
} from './multi-setup'
import type { Setup } from './practice'
import { positions, type Layout } from './scenarios'

export type RealTableBall = {
  id: string
  role: BallRole
  number?: number
  p: Point
  diamonds: Point
  xCm: number
  yCm: number
}

export type RealTableStroke = {
  speedMs: number
  speedBand: SpeedBand
  tip: Point
  tipCue: TipCue
  aimDeg?: number
  slide: number
  spinSide?: 'left' | 'right'
}

export type RealTableCardData = {
  preset: TablePresetId
  tableWidth: number
  tableLength: number
  balls: RealTableBall[]
  stroke?: RealTableStroke
}

function buildBall(
  id: string,
  role: BallRole,
  p: Point,
  tableWidth: number,
  tableLength: number,
  number?: number,
): RealTableBall {
  return {
    id,
    role,
    number,
    p,
    diamonds: toDiamonds(p, { tableWidth, tableLength }),
    xCm: p.x * 100,
    yCm: p.y * 100,
  }
}

export function realTableFromMulti(setup: TableSetup, shot?: MultiShotInput): RealTableCardData {
  const m = setupModel(setup)
  return {
    preset: setup.preset,
    tableWidth: m.tableWidth,
    tableLength: m.tableLength,
    balls: setup.balls.map((b) =>
      buildBall(b.id, b.role, b.p, m.tableWidth, m.tableLength, b.number),
    ),
    stroke: shot
      ? {
          speedMs: shot.speed,
          speedBand: speedBand(shot.speed),
          tip: shot.tip,
          tipCue: tipOffsetInTips(shot.tip),
          aimDeg: (shot.angle * 180) / Math.PI,
          slide: m.slide,
        }
      : undefined,
  }
}

export function realTableFromPractice(setup: Setup): RealTableCardData {
  const m = defaults
  return {
    preset: defaultTablePreset,
    tableWidth: m.tableWidth,
    tableLength: m.tableLength,
    balls: [
      buildBall('cue', 'cue', setup.cue, m.tableWidth, m.tableLength),
      buildBall('1', 'target', setup.object, m.tableWidth, m.tableLength, 1),
    ],
    stroke: {
      speedMs: setup.speed,
      speedBand: speedBand(setup.speed),
      tip: setup.tip,
      tipCue: tipOffsetInTips(setup.tip),
      aimDeg: (setup.angle * 180) / Math.PI,
      slide: setup.slide,
    },
  }
}

export function realTableFromGuided(layout: Layout): RealTableCardData {
  const m = defaults
  const { cue, object } = positions(layout)
  const speed = layout.railCount === 3 ? 4.5 : 3.3
  const tipX = layout.side === 'right' ? 0.25 : -0.25
  const tip = { x: tipX, y: 0 }
  return {
    preset: defaultTablePreset,
    tableWidth: m.tableWidth,
    tableLength: m.tableLength,
    balls: [
      buildBall('cue', 'cue', cue, m.tableWidth, m.tableLength),
      buildBall('1', 'target', object, m.tableWidth, m.tableLength, 1),
    ],
    stroke: {
      speedMs: speed,
      speedBand: speedBand(speed),
      tip,
      tipCue: tipOffsetInTips(tip),
      slide: m.slide,
      spinSide: layout.side,
    },
  }
}
