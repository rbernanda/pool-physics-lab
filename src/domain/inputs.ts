import type { Point } from '@/physics/model'
import { legal, type FreeDrill, type Setup } from './practice'
import { moveZone, type Zone } from './zone'

export type FreeInputs = {
  drill: FreeDrill
  setup: Setup
  zone?: Zone
}

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function point(value: unknown): Point | undefined {
  if (record(value) && finite(value.x) && finite(value.y)) return { x: value.x, y: value.y }
}

// Validate against the practice controls without snapping aim or tip to slider steps.
function readSetup(value: unknown): Setup | undefined {
  if (!record(value)) return
  const { angle, speed, slide } = value
  const cue = point(value.cue)
  const object = point(value.object)
  const tip = point(value.tip)
  if (!cue || !object || !tip) return
  if (!finite(angle) || Math.abs(angle) > Math.PI) return
  if (!finite(speed) || speed < 0.2 || speed > 5) return
  if (!finite(slide) || slide < 0.1 || slide > 0.35) return
  const setup = { cue, object, tip, angle, speed, slide }
  if (legal(setup)) return setup
}

function readZone(value: unknown): Zone | undefined {
  if (!record(value) || !finite(value.radius)) return
  const center = point(value.center)
  if (!center) return
  const zone = moveZone({ center, radius: value.radius }, center)
  if (zone.radius === value.radius && zone.center.x === center.x && zone.center.y === center.y)
    return zone
}

// Rebuild only the editable fields shared by library entries and links.
export function readInputs(value: unknown): FreeInputs | undefined {
  if (!record(value)) return
  const drill = value.drill
  if (drill !== 'cut' && drill !== 'draw' && drill !== 'stop' && drill !== 'follow') return
  const setup = readSetup(value.setup)
  if (!setup) return
  if (value.zone === undefined) return { drill, setup }
  const zone = readZone(value.zone)
  if (zone) return { drill, setup, zone }
}
