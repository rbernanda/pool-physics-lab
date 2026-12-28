import { L, W, add, defaults, scale, sub, vec, type Point } from '../physics/model'

export type Projection = {
  toWorld: (image: Point) => Point | undefined
  toImage: (world: Point) => Point | undefined
}

const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x
const finite = (p: Point) => Number.isFinite(p?.x) && Number.isFinite(p?.y)
// Twice a triangle's area, in fractions of the full image area.
const minTurn = 1e-6
const horizonTolerance = 1e-10

/** Allow numerical roundoff at the cushion lines. Observations are never clamped. */
export function onTable(world: Point): boolean {
  const eps = defaults.epsilon
  return (
    finite(world) && world.x >= -eps && world.x <= W + eps && world.y >= -eps && world.y <= L + eps
  )
}

/** Near-left, near-right, far-right, far-left in normalized image coordinates
 * (+y down). The table plane in meters has its origin at near-left, +y away.
 * The camera may be rotated. A mirrored or folded selection is invalid. */
export function calibrate(corners: readonly Point[]): Projection | undefined {
  if (!Array.isArray(corners) || corners.length !== 4) return
  for (const p of corners) if (!finite(p) || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return

  const edges = corners.map((p, i) => sub(corners[(i + 1) % 4], p))
  if (edges.some((edge, i) => cross(edge, edges[(i + 1) % 4]) >= -minTurn)) return

  const [a, b, c, d] = corners
  const origin = vec(a.x, a.y)
  // Map normalized table coordinates (u,v) to a + (u X + v Y)/(1 + g u + h v).
  // The far-right corner supplies the two perspective coefficients. In the
  // parallelogram case the residual vanishes and this reduces to an affine map.
  const bc = sub(b, c),
    dc = sub(d, c)
  const residual = sub(sub(c, d), sub(b, a))
  const det = cross(bc, dc)
  const g = cross(residual, dc) / det
  const h = cross(bc, residual) / det
  const X = scale(sub(b, a), 1 + g)
  const Y = scale(sub(d, a), 1 + h)
  const basis = cross(X, Y)

  return {
    toImage(world) {
      if (!finite(world)) return
      const u = world.x / W,
        v = world.y / L
      const w = 1 + g * u + h * v
      if (!Number.isFinite(w) || w <= horizonTolerance) return
      const image = add(add(origin, X, u / w), Y, v / w)
      if (finite(image)) return image
    },
    toWorld(image) {
      if (!finite(image)) return
      // Resolve image displacement in the X,Y basis before undoing perspective.
      const delta = sub(image, origin)
      const i = cross(delta, Y) / basis,
        j = cross(X, delta) / basis
      const w = 1 - g * i - h * j
      if (!Number.isFinite(w) || w <= horizonTolerance) return
      const world = vec((W * i) / w, (L * j) / w)
      if (finite(world)) return world
    },
  }
}
