import { L, W, defaults, type Model } from './model'

export type TableSizeId = '9ft' | '8ft' | '7ft'
export type TablePresetId = '9ft-tournament' | '9ft-club' | '8ft-club' | '7ft-bar'

export type TablePreset = {
  id: TablePresetId
  size: TableSizeId
  tableWidth: number
  tableLength: number
  slide: number
  rolling: number
  railBounce: number
  railGrip: number
  cornerMouth: number
  sideMouth: number
}

/** Standard 1:2 playing-surface teaching presets (non-fitted). */
export const tablePresets: Record<TablePresetId, TablePreset> = {
  '9ft-tournament': {
    id: '9ft-tournament',
    size: '9ft',
    tableWidth: W,
    tableLength: L,
    slide: 0.16,
    rolling: 0.011,
    railBounce: 0.84,
    railGrip: 0.16,
    cornerMouth: defaults.cornerMouth,
    sideMouth: defaults.sideMouth,
  },
  '9ft-club': {
    id: '9ft-club',
    size: '9ft',
    tableWidth: W,
    tableLength: L,
    slide: defaults.slide,
    rolling: defaults.rolling,
    railBounce: defaults.railBounce,
    railGrip: defaults.railGrip,
    cornerMouth: defaults.cornerMouth,
    sideMouth: defaults.sideMouth,
  },
  '8ft-club': {
    id: '8ft-club',
    size: '8ft',
    tableWidth: 1.1176,
    tableLength: 2.2352,
    slide: defaults.slide,
    rolling: defaults.rolling,
    railBounce: defaults.railBounce,
    railGrip: defaults.railGrip,
    cornerMouth: defaults.cornerMouth,
    sideMouth: defaults.sideMouth,
  },
  '7ft-bar': {
    id: '7ft-bar',
    size: '7ft',
    tableWidth: 0.9906,
    tableLength: 1.9812,
    slide: 0.25,
    rolling: 0.018,
    railBounce: 0.78,
    railGrip: 0.2,
    cornerMouth: defaults.cornerMouth,
    sideMouth: defaults.sideMouth,
  },
}

export const tablePresetIds = [
  '9ft-tournament',
  '9ft-club',
  '8ft-club',
  '7ft-bar',
] as const satisfies readonly TablePresetId[]

export const defaultTablePreset: TablePresetId = '9ft-club'

export function isTablePresetId(value: unknown): value is TablePresetId {
  return typeof value === 'string' && value in tablePresets
}

export function modelForPreset(id: TablePresetId, overrides: Partial<Model> = {}): Model {
  const { tableWidth, tableLength, slide, rolling, railBounce, railGrip, cornerMouth, sideMouth } =
    tablePresets[id]
  return {
    ...defaults,
    tableWidth,
    tableLength,
    slide,
    rolling,
    railBounce,
    railGrip,
    cornerMouth,
    sideMouth,
    ...overrides,
  }
}
