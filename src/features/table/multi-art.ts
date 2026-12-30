import { R, W, vec, type Model, type Point } from '@/physics/model'
import type { BallSpec } from '@/domain/multi-setup'
import { ballArt, circle, rim, surface, top } from './art'

export const scaleFor = (m: Pick<Model, 'tableWidth'>) => 1000 / m.tableWidth
export const radiusFor = (m: Pick<Model, 'tableWidth'>) => R * scaleFor(m)

export function projectFor(p: Point, m: Pick<Model, 'tableWidth' | 'tableLength'>): Point {
  const s = scaleFor(m)
  return vec(rim + p.x * s, top + (m.tableLength - p.y) * s)
}

export function unprojectFor(
  x: number,
  y: number,
  m: Pick<Model, 'tableWidth' | 'tableLength'>,
): Point {
  const s = scaleFor(m)
  return vec((x - rim) / s, m.tableLength - (y - top) / s)
}

export function ballDisplaySizeFor(m: Pick<Model, 'tableWidth'>): number {
  return (64 * W) / m.tableWidth
}

const targetPalettes: Record<number, string[]> = {
  1: ['#fffbc0', '#ffdf45', '#ffbf07', '#efa006', '#ae5f00', '#ffc641'],
  2: ['#cbe4ff', '#4b9bff', '#1c6de0', '#124fb0', '#0b3275', '#3c83eb'],
  3: ['#ffd2cc', '#ff6454', '#e02f22', '#b01e14', '#751009', '#eb4b3d'],
  4: ['#ead4ff', '#9c62eb', '#6e34c4', '#4e2094', '#311163', '#844bd6'],
  5: ['#ffe2c4', '#ff9b42', '#eb6b12', '#bd4e07', '#803103', '#f58129'],
  6: ['#cbf5dc', '#3ec47c', '#189655', '#0f6e3c', '#094526', '#2aa866'],
  7: ['#f5ccd2', '#bd4859', '#8c2333', '#661420', '#420b14', '#a33243'],
  8: ['#7c848c', '#43494f', '#24292e', '#14171a', '#0a0c0e', '#32383e'],
  9: ['#fffbc0', '#ffdf45', '#ffbf07', '#efa006', '#ae5f00', '#ffc641'],
}

const blockerPalette = ['#687075', '#4b5257', '#353b3f', '#252a2d', '#181c1e', '#3f464a']

const spriteCache = new Map<string, HTMLCanvasElement>()

function stops(g: CanvasGradient, colors: string[]) {
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}

export function multiBallArt(spec: Pick<BallSpec, 'role' | 'number'>): HTMLCanvasElement {
  if (spec.role === 'cue') return ballArt(false)
  const key = spec.role === 'blocker' ? 'blocker' : `target-${spec.number ?? 1}`
  const existing = spriteCache.get(key)
  if (existing) return existing

  const canvas = surface(128, 128)
  const c = canvas.getContext('2d')!
  const p = vec(64, 64)

  c.shadowBlur = 10
  c.shadowColor = '#00110bce'
  c.shadowOffsetY = 9

  if (spec.role === 'blocker') {
    circle(c, p, 45, stops(c.createRadialGradient(48, 42, 1, 64, 64, 46), blockerPalette))
    c.shadowBlur = 0
    c.shadowOffsetY = 0
    circle(c, p, 24, '#ffffff22', 3)
    c.strokeStyle = '#ffffff40'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(54, 54)
    c.lineTo(74, 74)
    c.moveTo(74, 54)
    c.lineTo(54, 74)
    c.stroke()
  } else {
    const num = spec.number ?? 1
    const palette = targetPalettes[num] ?? targetPalettes[1]
    const striped = num >= 9
    if (striped) {
      circle(
        c,
        p,
        45,
        stops(c.createRadialGradient(48, 42, 1, 64, 64, 46), [
          '#fff',
          '#f8f7f2',
          '#e3e2db',
          '#b5b8b4',
        ]),
      )
      c.save()
      c.beginPath()
      c.arc(p.x, p.y, 45, 0, Math.PI * 2)
      c.clip()
      c.fillStyle = stops(c.createLinearGradient(19, 36, 109, 92), palette)
      c.fillRect(18, 36, 92, 56)
      c.restore()
    } else {
      circle(c, p, 45, stops(c.createRadialGradient(48, 42, 1, 64, 64, 46), palette))
    }
    c.shadowBlur = 0
    c.shadowOffsetY = 0
    circle(c, p, 25, '#fffbf0')
    c.font = '900 42px Arial'
    c.fillStyle = '#191714'
    c.textAlign = 'center'
    c.fillText(String(num), 64, 79)
  }

  c.beginPath()
  c.ellipse(48, 34, 13, 6, -0.36, 0, 2 * Math.PI)
  c.fillStyle = '#ffffff96'
  c.fill()

  spriteCache.set(key, canvas)
  return canvas
}
