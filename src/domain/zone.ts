import { L, R, W, norm, sub, vec, type Point, type Result } from '@/physics/model'

/** World-space target. Both the center coordinates and radius are in meters. */
export type Zone = { center: Point; radius: number }

export type ZoneResult = {
  status: 'incomplete' | 'scratch' | 'miss' | 'noPot' | 'outside' | 'success'
  distance?: number
}

// Fixed targets stay put as the player experiments with aim, power and spin.
const targets = {
  cut: vec(0.78, 2.17),
  draw: vec(0.255, 1.525),
  stop: vec(0.675, 1.945),
  follow: vec(0.97, 2.24),
}

export function zoneFor(kind: keyof typeof targets): Zone {
  return { center: { ...targets[kind] }, radius: 0.16 }
}

export function moveZone(zone: Zone, center: Point, radius = zone.radius): Zone {
  if ([center.x, center.y, radius].some(Number.isNaN)) return zone
  const size = Math.max(0.08, Math.min(0.24, radius))
  // Keep even the rim inside the playing rectangle for ball centers.
  const margin = R + size
  const clamp = (value: number, length: number) =>
    Math.max(margin, Math.min(length - margin, value))
  return { center: vec(clamp(center.x, W), clamp(center.y, L)), radius: size }
}

/** Score only a completed shot. Distance is from center to center, even on misses. */
export function evaluateZone(shot: Result, zone: Zone): ZoneResult {
  const last = shot.frames.at(-1)
  if (shot.status !== 'rest' || !last) return { status: 'incomplete' }
  if (last.cue.gone) return { status: 'scratch' }

  const distance = norm(sub(last.cue.p, zone.center))
  if (!shot.events.some((e) => e.kind === 'ball')) return { status: 'miss', distance }
  if (!last.object.gone) return { status: 'noPot', distance }

  // Subtracting coordinates at table scale introduces roundoff on an exact rim hit.
  const onTarget = distance <= zone.radius + Number.EPSILON * L
  return { status: onTarget ? 'success' : 'outside', distance }
}
