import { W, L, R, vec, type Point } from '@/physics/model'
import type { Theme } from '@/shared/theme'
export const scale = 1000 / W,
  rim = 88,
  top = 150,
  width = 1000 + 2 * rim
export const height = (full: boolean) => top + (full ? 2000 + rim : 1040)
export const radius = R * scale
export const project = (p: Point) => vec(rim + p.x * scale, top + (L - p.y) * scale)
export const unproject = (x: number, y: number) => vec((x - rim) / scale, L - (y - top) / scale)
export const lime = '#c0fa59',
  gold = '#ffc852',
  ice = '#64eaff',
  white = '#fff'
export function surface(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}
type C = CanvasRenderingContext2D
type Paint = string | CanvasGradient
function stops(g: CanvasGradient, colors: string[]) {
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
function rect(c: C, x: number, y: number, w: number, h: number, r: number, color: Paint) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
export function circle(c: C, p: Point, r: number, color: Paint, stroke = 0) {
  c.beginPath()
  c.arc(p.x, p.y, r, 0, Math.PI * 2)
  if (stroke) {
    c.strokeStyle = color
    c.lineWidth = stroke
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function rail(c: C, start: number, end: number, side: boolean) {
  const sheen = stops(c.createLinearGradient(0, -rim, 0, 0), [
    '#171921',
    '#4d4b49',
    '#323034',
    '#242329',
    '#141d21',
    '#060a0f',
  ])
  rect(c, start, -rim, end - start, rim, 3, sheen)
  // Inlaid sights and a fine brass edge.
  rect(c, start, -79, end - start, 1, 0, '#f0ca7566')
  rect(c, start, -41, end - start, 2, 0, '#131318')
  rect(c, start, -39, end - start, 1, 0, '#e6ba5c88')
  for (let x = start + 250; x < end; x += 250) {
    c.save()
    c.translate(x, -59)
    c.scale(1, 1.35)
    c.rotate(Math.PI / 4)
    rect(c, -5.5, -5.5, 11, 11, 1, '#e3ded0')
    c.restore()
  }
  const a = start + (side && start ? 37 : 53),
    b = end - (side && end === 1000 ? 37 : 53)
  c.beginPath()
  c.moveTo(a - 17, -35)
  c.lineTo(b + 17, -35)
  c.lineTo(b, 0)
  c.lineTo(a, 0)
  c.closePath()
  c.shadowBlur = 17
  c.shadowColor = '#041914cc'
  c.shadowOffsetY = 7
  c.fillStyle = stops(c.createLinearGradient(0, -35, 0, 0), [
    '#073b31',
    '#127459',
    '#218d6f',
    '#258f70',
    '#319678',
    '#074838',
  ])
  c.fill()
  c.shadowBlur = 0
  c.shadowOffsetY = 0
}
function pocket(c: C, x: number, y: number, corner: boolean) {
  const p = vec(x, y),
    r = corner ? 50 : 46
  circle(
    c,
    p,
    r + 7,
    stops(c.createLinearGradient(x - r, y - r, x + r, y + r), [
      '#0e1517',
      '#515259',
      '#191919',
      '#0e1413',
    ]),
  )
  circle(
    c,
    p,
    r,
    stops(c.createRadialGradient(x, y, 0, x, y, r), [
      '#030609',
      '#020506',
      '#050607',
      '#0c1213',
      '#24252a',
    ]),
  )
  circle(c, p, r, '#0009', 3)
}
const cachedTables: Partial<Record<Theme, HTMLCanvasElement>> = {}
export function tableArt(theme: Theme = 'dark') {
  const existing = cachedTables[theme]
  if (existing) return existing
  const canvas = surface(width, height(true)),
    c = canvas.getContext('2d')!
  c.translate(rim, top)
  rect(
    c,
    -rim,
    -rim,
    1000 + 2 * rim,
    2000 + 2 * rim,
    77,
    stops(c.createLinearGradient(-rim, -rim, 1020, 2200), [
      '#686868',
      '#27292c',
      '#101419',
      '#707174',
    ]),
  )
  rect(c, -rim + 4, -rim + 4, 1000 + 2 * rim - 8, 2000 + 2 * rim - 8, 74, '#191b20')
  const felt = stops(c.createRadialGradient(480, 560, 5, 500, 950, 1300), [
    '#11896f',
    '#0b8067',
    '#07795f',
    '#00664f',
    '#014737',
  ])
  rect(c, -20, -20, 1040, 2040, 22, felt)
  // Seeded monochrome fibre grain. Draw once per table.
  const data = c.getImageData(rim - 18, top - 18, 1036, 2036)
  let seed = 73
  for (let i = 0; i < data.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    const grain = (seed / 4294967296 - 0.5) * 22
    for (let j = 0; j < 3; j++) data.data[i + j] += grain
  }
  c.putImageData(data, rim - 18, top - 18)
  for (const [x, y, angle, side] of [
    [0, 0, 0, 0],
    [1000, 0, 1, 1],
    [1000, 2000, 2, 0],
    [0, 2000, 3, 1],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate((angle * Math.PI) / 2)
    rail(c, 0, 1000, !!side)
    if (side) rail(c, 1000, 2000, true)
    c.restore()
  }
  for (const x of [0, 1000]) {
    for (const y of [0, 2000]) {
      c.save()
      c.translate(x, y)
      c.scale(x ? -1 : 1, y ? -1 : 1)
      c.beginPath()
      c.moveTo(-86, 58)
      c.lineTo(-86, -11)
      c.arcTo(-86, -86, -11, -86, 75)
      c.lineTo(58, -86)
      c.lineTo(58, -36)
      c.lineTo(-36, 58)
      c.closePath()
      c.fillStyle = stops(c.createLinearGradient(-75, -60, 12, 30), [
        '#8d9291',
        '#343c41',
        '#141b22',
        '#242a30',
      ])
      c.fill()
      pocket(c, -9, -9, true)
      c.restore()
    }
    pocket(c, x ? 1018 : -18, 1000, false)
  }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold 41px "Manrope Variable", Manrope, sans-serif'
  c.fillStyle = theme === 'light' ? '#232b27' : '#d8ddd8'
  for (let i = 0; i <= 4; i++) c.fillText(String(i), i * 250, -119)
  cachedTables[theme] = canvas
  return canvas
}
let cachedCueBall: HTMLCanvasElement | undefined
let cachedObjectBall: HTMLCanvasElement | undefined
export function ballArt(numbered: boolean) {
  if (numbered && cachedObjectBall) return cachedObjectBall
  if (!numbered && cachedCueBall) return cachedCueBall
  const canvas = surface(128, 128),
    c = canvas.getContext('2d')!
  const p = vec(64, 64)
  c.shadowBlur = 10
  c.shadowColor = '#00110bce'
  c.shadowOffsetY = 9
  circle(
    c,
    p,
    45,
    stops(
      c.createRadialGradient(48, 42, 1, 64, 64, 46),
      numbered
        ? ['#fffbc0', '#ffdf45', '#ffbf07', '#efa006', '#ae5f00', '#ffc641']
        : ['#fff', '#fff', '#f6f7f4', '#d6dedb', '#9da6a3', '#deeadf'],
    ),
  )
  c.shadowBlur = 0
  c.shadowOffsetY = 0
  if (numbered) {
    circle(c, p, 27, '#fffbf0')
    c.font = '900 47px Arial'
    c.fillStyle = '#191714'
    c.textAlign = 'center'
    c.fillText('1', 64, 81)
  }
  c.beginPath()
  c.ellipse(48, 34, 13, 6, -0.36, 0, 2 * Math.PI)
  c.fillStyle = '#ffffffa8'
  c.fill()
  if (numbered) cachedObjectBall = canvas
  else cachedCueBall = canvas
  return canvas
}
