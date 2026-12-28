import { expect, it } from 'vitest'
import { L, W, norm, sub, vec, type Point } from '../src/physics/model'
import { calibrate, onTable } from '../src/video/projection'

const table = [vec(0, 0), vec(W, 0), vec(W, L), vec(0, L)]
const square = [vec(0, 1), vec(1, 1), vec(1, 0), vec(0, 0)]
const trapezoid = [vec(0, 1), vec(1, 1), vec(0.75, 0), vec(0.25, 0)]

function close(actual: Point | undefined, expected: Point) {
  expect(actual?.x).toBeCloseTo(expected.x, 11)
  expect(actual?.y).toBeCloseTo(expected.y, 11)
}

it('maps the rail intersections, flips image y and preserves SI distances', () => {
  const p = calibrate(square)!
  for (const [i, point] of table.entries()) {
    close(p.toWorld(square[i]), point)
    close(p.toImage(point), square[i])
  }
  close(p.toWorld(vec(0.25, 0.75)), vec(0.3175, 0.635))
  close(p.toImage(vec(0.635, 1.27)), vec(0.5, 0.5))
})

it('recovers a known diamond and table midpoint in a perspective view', () => {
  const p = calibrate(trapezoid)!
  // Far rail spans half the image width. Diagonals intersect one third of
  // the way from the top. One diamond at mid-table spans 1/6 of image width.
  const center = p.toWorld(vec(0.5, 1 / 3))!
  const adjacent = p.toWorld(vec(2 / 3, 1 / 3))!
  close(center, vec(W / 2, L / 2))
  expect(norm(sub(center, adjacent)) * 100).toBeCloseTo(31.75, 10)
  close(p.toImage(vec((3 * W) / 4, L / 2)), vec(2 / 3, 1 / 3))
  close(p.toWorld(vec(0.5, 0.5)), vec(W / 2, L / 3))
})

it('preserves physical axes and a known length after a quarter turn of the camera', () => {
  const p = calibrate(trapezoid.map(({ x, y }) => vec(1 - y, x)))!
  const a = p.toWorld(vec(2 / 3, 1 / 3))!
  const b = p.toWorld(vec(2 / 3, 2 / 3))!
  close(a, vec(W / 4, L / 2))
  expect(norm(sub(b, a))).toBeCloseTo(0.635, 11)
  close(p.toImage(vec((3 * W) / 4, L / 2)), vec(2 / 3, 2 / 3))
})

it('inverts an independent camera with perspective along both axes', () => {
  function camera(p: Point) {
    const u = p.x / W,
      v = p.y / L
    const z = 1 + 0.1 * u + 0.35 * v
    return vec((0.16 + 0.65 * u + 0.3 * v) / z, (0.91 + 0.04 * u - 0.72 * v) / z)
  }
  const p = calibrate(table.map(camera))!
  for (let x = 0; x <= 8; x++)
    for (let y = 0; y <= 16; y++) {
      const position = vec((x * W) / 8, (y * L) / 16)
      const image = camera(position)
      close(p.toWorld(image), position)
      close(p.toImage(position), image)
      expect(onTable(p.toWorld(image)!)).toBe(true)
    }
})

it('takes a snapshot of the calibration and never snaps off-table marks to an edge', () => {
  const corners = structuredClone(square)
  const p = calibrate(corners)!
  corners[0].x = 0.1
  const off = p.toWorld(vec(-0.1, 0.25))!
  close(off, vec(-W / 10, L * 0.75))
  expect(onTable(off)).toBe(false)
  close(p.toImage(off), vec(-0.1, 0.25))
  expect(onTable(vec(W + 1e-12, -1e-12))).toBe(true)
  expect(onTable(vec(0, L + 1e-5))).toBe(false)
  const side = calibrate(trapezoid)!.toWorld(vec(0.05, 0.1))!
  expect(side.x).toBeLessThan(0)
  expect(onTable(side)).toBe(false)
})

it('rejects incomplete, duplicate, reversed, crossed, concave and nearly collinear clicks', () => {
  const [a, b, c, d] = square
  for (const corners of [
    [],
    [a, b, c],
    [...square, d],
    [a, b, c, c],
    [a, b, a, d],
    [a, d, c, b],
    [a, c, b, d],
    [a, b, vec(0.2, 0.8), d],
    [a, b, vec(0.5, 0.5), d],
    [a, b, vec(0.5, 0.5 - 1e-10), d],
    [a, b, vec(1, 1 - 1e-9), d],
    [a, b, vec(NaN, 0), d],
    [a, b, vec(1, Infinity), d],
    [a, b, vec(1.01, 0), d],
    [a, b, c, vec(0, -0.01)],
  ])
    expect(calibrate(corners)).toBeUndefined()
})

it('guards the projection horizon and non-finite inputs in either direction', () => {
  const p = calibrate(trapezoid)!
  expect(p.toWorld(vec(0.5, -1))).toBeUndefined()
  expect(p.toImage(vec(0, -L))).toBeUndefined()
  for (const bad of [vec(Infinity, 0), vec(0, -Infinity), vec(NaN, 0)]) {
    expect(p.toWorld(bad)).toBeUndefined()
    expect(p.toImage(bad)).toBeUndefined()
    expect(onTable(bad)).toBe(false)
  }
})
