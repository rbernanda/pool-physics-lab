import type { Locale } from '../i18n'
import { add, ball, sub, unit, perp, vec, type Point, type Result, type Id } from '../physics/model'
import { positions, contacts } from '../scenarios'
import { useLab } from '../store'
import { sample } from '../playback'
import { format } from '../scoring'
import { project, circle, gold, white, radius, rim, top, lime, ice } from './art'

type C = CanvasRenderingContext2D
type State = ReturnType<typeof useLab.getState>
function line(c: C, points: Point[], color: string, w = 4, dash: number[] = []) {
  c.beginPath()
  for (const p of points) c.lineTo(p.x, p.y)
  c.lineWidth = w
  c.strokeStyle = color
  c.setLineDash(dash)
  c.stroke()
  c.setLineDash([])
}
function arrow(c: C, a: Point, b: Point, color: string) {
  const d = unit(sub(b, a)),
    t = perp(d),
    base = add(b, d, -21)
  line(c, [a, base], color)
  c.beginPath()
  for (const p of [add(base, t, -9), b, add(base, t, 9)]) c.lineTo(p.x, p.y)
  c.fillStyle = color
  c.fill()
}
function stick(c: C, p: Point, angle: number) {
  c.save()
  c.translate(p.x, p.y)
  c.rotate(angle)
  c.translate(0, radius + 14)
  const g = c.createLinearGradient(-10, 0, 10, 0)
  ;['#78502c', '#d7a463', '#ffe1ae', '#bd8d55', '#604228'].forEach((v, i) =>
    g.addColorStop(i / 4, v),
  )
  c.shadowBlur = 8
  c.shadowOffsetX = 6
  c.shadowColor = '#00170ecc'
  c.beginPath()
  c.moveTo(-6, 1)
  c.lineTo(6, 1)
  c.lineTo(14, 660)
  c.lineTo(-14, 660)
  c.fillStyle = g
  c.fill()
  c.shadowBlur = 0
  c.shadowOffsetX = 0
  c.fillStyle = '#e7dfd3'
  c.fillRect(-6, 1, 12, 26)
  c.fillStyle = '#197ca3'
  c.fillRect(-6, 0, 12, 7)
  c.restore()
}
function path(c: C, r: Result, time: number, id: Id, base = false, full = false) {
  const end = full || id === 'object' ? r.duration : (contacts(r)[1]?.after.time ?? r.duration)
  const t = Math.min(time, end)
  const points: Point[] = []
  for (const f of r.frames) {
    if (f.time > t || f[id].gone) break
    points.push(project(f[id].p))
  }
  points.push(project(sample(r, t)[id].p))
  line(
    c,
    points,
    base ? (id === 'cue' ? ice : '#ff9bcb') : id === 'object' ? gold : white,
    base ? 6 : 4,
    base ? [7, 11] : [],
  )
}
function marker(c: C, p: Point, value: number, locale: Locale) {
  line(c, [p, vec(p.x, top - 15)], lime, 4)
  circle(c, p, 11, '#173b28')
  circle(c, p, 9, lime, 5)
  c.beginPath()
  c.roundRect(p.x - 48, top - 78, 96, 55, 18)
  c.shadowColor = '#071a10aa'
  c.shadowBlur = 14
  c.fillStyle = lime
  c.fill()
  c.shadowBlur = 0
  c.beginPath()
  c.moveTo(p.x - 12, top - 25)
  c.lineTo(p.x, top - 11)
  c.lineTo(p.x + 12, top - 25)
  c.fill()
  c.fillStyle = '#182213'
  c.textAlign = 'center'
  c.font = 'bold 39px Arial'
  c.fillText(format(value, 1, locale), p.x, top - 37)
}
export function draw(c: C, s: State, time: number, locale: Locale) {
  const { shot, guess, phase, layout, baseline } = s
  const ready = phase === 'ready'
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  if (s.setup) {
    if (baseline) {
      path(c, baseline, baseline.duration, 'cue', true, true)
      path(c, baseline, baseline.duration, 'object', true, true)
    }
    if (!ready) {
      path(c, shot, time, 'cue', false, true)
      path(c, shot, time, 'object', false, true)
      return sample(shot, time)
    }
    const { cue, object, angle } = s.setup
    const p = project(cue)
    stick(c, p, angle)
    c.save()
    c.beginPath()
    c.rect(rim, top, 1000, 2000)
    c.clip()
    const aim = vec(Math.sin(angle), -Math.cos(angle))
    line(c, [p, add(p, aim, 2400)], '#ffffffa0', 3, [12, 10])
    c.restore()
    for (const center of [cue, object]) circle(c, project(center), 36, '#ffffff88', 2)
    return { time: 0, cue: ball(cue), object: ball(object) }
  }
  const f = { ...sample(shot, time) }
  const [first, second] = contacts(shot)
  const { cue, object, impact, target } = positions(layout)
  const corner = project(target)
  corner.x += layout.mirror ? 9 : -9
  corner.y -= 9
  c.shadowColor = gold
  c.shadowBlur = 15
  circle(c, corner, 48, gold, 5)
  c.shadowBlur = 0
  circle(c, corner, 61, gold + '88', 2)
  if (ready && first) {
    const ghost = project(impact),
      start = project(cue),
      end = project(first.before.cue.p)
    stick(c, start, 0)
    const aim = project(object)
    arrow(c, aim, add(corner, unit(sub(aim, corner)), 68), gold)
    line(c, [start, ghost, end], white)
    circle(c, ghost, radius, '#ffffff32')
    circle(c, ghost, radius, white, 3)
    circle(c, end, 11, '#10463b')
    circle(c, end, 10, white, 4)
    const d = unit(sub(end, ghost))
    const a = add(ghost, d, 30),
      b = add(ghost, perp(d), -30)
    line(c, [a, add(a, perp(d), -30), b], '#ffffff88', 2)
  }
  if (first && layout.index !== 5) {
    const guessPoint = vec(rim + 250 * guess, top + radius)
    line(c, [project(first.before.cue.p), guessPoint], lime, 5, [17, 14])
    marker(c, guessPoint, guess, locale)
  }
  if (!ready) {
    if (baseline) path(c, baseline, baseline.duration, 'cue', true)
    path(c, shot, time, 'cue')
    path(c, shot, time, 'object')
    if (second && time >= second.after.time) {
      f.cue = second.after.cue
      const p = project(f.cue.p)
      circle(c, p, 32, white, 4)
    }
  }
  return f
}
