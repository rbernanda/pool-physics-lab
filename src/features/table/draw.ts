import type { Locale } from '@/shared/i18n'
import {
  defaults,
  add,
  ball,
  sub,
  unit,
  perp,
  vec,
  type Point,
  type Result,
  type Id,
} from '@/physics/model'
import { positions, contacts, type RailCount } from '@/domain/scenarios'
import { useLab } from '@/state/lab-store'
import { frameAt, sample } from '@/domain/playback'
import { format } from '@/shared/format'
import { evaluateZone } from '@/domain/zone'
import type { GhostContact } from '@/domain/ghost'
import { naturalFollowDeflectionDeg } from '@/domain/cut-geometry'
import { diamondRailLabels, liveStudioReflection } from '@/domain/diamond-systems'
import { tableSetupFromPractice } from '@/domain/studio'
import { project, scale, circle, gold, white, radius, rim, top, lime, ice } from './art'

const mint = '#5ef2c0'
const coral = '#ff7a7a'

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
function path(c: C, r: Result, time: number, id: Id, base = false, stopAt?: RailCount) {
  const end = stopAt ? (contacts(r)[stopAt - 1]?.after.time ?? r.duration) : r.duration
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
function drawZone(c: C, s: State) {
  const { zone, phase, shot, placing } = s
  if (!zone) return
  const center = project(zone.center)
  const r = zone.radius * scale
  const result = phase === 'done' ? evaluateZone(shot, zone) : undefined
  const color = result && result.status !== 'success' ? gold : lime
  c.save()
  circle(c, center, r, color + '22')
  circle(c, center, r, '#002d25aa', 10)
  if (placing) c.setLineDash([18, 12])
  circle(c, center, r, color, 5)
  c.setLineDash([])
  circle(c, center, r * 0.5, color + '80', 2)
  for (const d of [vec(1, 0), vec(-1, 0), vec(0, -1), vec(0, 1)]) {
    line(c, [add(center, d, 10), add(center, d, 26)], color, 4)
  }
  circle(c, center, 5, color)
  if (result?.distance !== undefined) {
    const end = project(shot.frames.at(-1)!.cue.p)
    line(c, [center, end], color, 5, [10, 9])
    circle(c, end, radius + 8, color, 4)
  }
  c.restore()
}
/** Geometric references at contact, clipped to the cloth. The full-hit
 * tangent extends equally in both directions since neither is preferred. */
function drawGuide(c: C, hit: GhostContact, showThrow = false) {
  const { center, normal, tangent, full, cutDeg, event } = hit
  const at = (n: number, t: number) => project(add(add(center, normal, n), tangent, t))
  c.save()
  c.beginPath()
  c.rect(rim, top, 1000, 2000)
  c.clip()
  c.shadowColor = '#00261f'
  c.shadowBlur = 6
  const ghost = project(center)
  circle(c, ghost, radius, '#ffffff42')
  line(c, [at(-0.14, 0), at(0.52, 0)], gold, 5, [18, 10])
  line(c, [at(0, full ? -0.37 : -0.14), at(0, full ? 0.37 : 0.52)], ice, 6, [30, 11])
  if (!full && cutDeg > 2 && cutDeg < 85) {
    const approach = unit(event.before.cue.v)
    const deflRad = (naturalFollowDeflectionDeg(cutDeg) * Math.PI) / 180
    const perpApp = perp(approach)
    const signTowardTangent = perpApp.x * tangent.x + perpApp.y * tangent.y >= 0 ? 1 : -1
    const followDir = add(
      add(vec(), approach, Math.cos(deflRad)),
      perpApp,
      signTowardTangent * Math.sin(deflRad),
    )
    line(c, [ghost, project(add(center, followDir, 0.58))], mint, 5, [18, 10])
  }
  if (showThrow && Math.abs(hit.throwDeg) >= 0.05) {
    const objV = event.after.object.v
    if (objV.x || objV.y) {
      const thrownDir = unit(objV)
      const oPx = project(hit.object)
      const tPx = project(add(hit.object, thrownDir, 0.44))
      arrow(c, oPx, tPx, coral)
    }
  }
  circle(c, ghost, radius, white, 4)
  circle(c, ghost, 5, white)
  // Use a quadrant with space for the right-angle mark, even near a rail.
  for (const [n, t] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const a = at(n * 0.051, 0),
      b = at(n * 0.051, t * 0.051),
      d = at(0, t * 0.051)
    if (
      [a, b, d].every((p) => p.x >= rim && p.x <= rim + 1000 && p.y >= top && p.y <= top + 2000)
    ) {
      line(c, [a, b, d], white, 5)
      break
    }
  }
  c.restore()
}
function drawDebug(c: C, s: State, time: number) {
  const { shot, phase, debug } = s
  const index = phase === 'playing' ? frameAt(shot, time) : debug!.index
  const frame = shot.frames[index]
  if (s.zone) drawZone(c, s)
  path(c, shot, frame.time, 'cue')
  path(c, shot, frame.time, 'object')
  const event = shot.events.find((e) => e.before === frame || e.after === frame)
  if (event) {
    const { id, normal, before, after } = event
    const center = project(before[id].p)
    const offset = (v: Point, length: number) => add(center, unit(vec(v.x, -v.y)), length)
    line(c, [offset(normal, -128), offset(normal, 128)], white, 6, [12, 10])
    const a = before[id].v
    const b = after[id].v
    if (a.x || a.y) arrow(c, offset(a, -158), offset(a, -36), ice)
    if (b.x || b.y) arrow(c, offset(b, 36), offset(b, 158), lime)
    circle(c, center, radius + 6, frame === before ? ice : lime, 5)
  }
  return frame
}
function drawPracticeDiamondLines(c: C, s: State, ready: boolean) {
  if (!s.setup || !s.diamondLines) return
  const labels = diamondRailLabels('standard', defaults, false)
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '700 28px "Manrope Variable", Manrope, sans-serif'
  for (const label of labels) {
    const p = project(label.p)
    const atSidePocket =
      (label.rail === 'left' || label.rail === 'right') &&
      Math.abs(label.p.y - defaults.tableLength / 2) < 1e-3
    const sideOffset = atSidePocket ? 64 : 56
    const x =
      label.rail === 'left'
        ? rim - sideOffset
        : label.rail === 'right'
          ? rim + 1000 + sideOffset
          : p.x
    const y = label.rail === 'far' ? top - 56 : label.rail === 'near' ? top + 2056 : p.y
    c.fillStyle = '#10161add'
    c.strokeStyle = '#7a948c'
    c.lineWidth = 1.5
    c.beginPath()
    c.roundRect(x - 17, y - 17, 34, 34, 9)
    c.fill()
    c.stroke()
    c.fillStyle = '#e4ede9'
    c.fillText(label.text, x, y + 1)
  }
  c.restore()

  if (!ready) return
  const { tableSetup, shotInput } = tableSetupFromPractice(s.setup)
  const refl = liveStudioReflection(tableSetup, shotInput, defaults)
  if (!refl) return
  c.save()
  c.beginPath()
  c.rect(rim, top, 1000, 2000)
  c.clip()
  const color = refl.kind === 'kick' ? gold : ice
  const start = project(refl.kind === 'kick' ? refl.cueStart : refl.objectStart)
  const cush = project(refl.cushionPoint)
  const end = project(refl.bounceEnd)
  line(c, [start, cush, end], color, 4, [16, 10])
  c.save()
  c.translate(cush.x, cush.y)
  c.rotate(Math.PI / 4)
  c.fillStyle = color
  c.strokeStyle = '#07241e'
  c.lineWidth = 3
  c.beginPath()
  c.rect(-10, -10, 20, 20)
  c.fill()
  c.stroke()
  c.restore()
  c.restore()
}

export function draw(c: C, s: State, time: number, locale: Locale) {
  const { shot, guess, phase, layout, baseline } = s
  const ready = phase === 'ready'
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  if (s.debug) return drawDebug(c, s, time)
  if (s.setup) {
    const hit = s.guide?.contact
    drawPracticeDiamondLines(c, s, ready)
    drawZone(c, s)
    if (baseline) {
      path(c, baseline, baseline.duration, 'cue', true)
      path(c, baseline, baseline.duration, 'object', true)
    }
    if (!ready) {
      if (hit) drawGuide(c, hit, s.revealed)
      path(c, shot, time, 'cue')
      path(c, shot, time, 'object')
      return sample(shot, time)
    }
    const { cue, object, angle } = s.setup
    const p = project(cue)
    stick(c, p, angle)
    if (hit && s.guide) {
      // Only the approach is visible before the player strikes.
      path(c, s.guide.shot, hit.event.before.time, 'cue')
      drawGuide(c, hit, false)
    } else {
      c.save()
      c.beginPath()
      c.rect(rim, top, 1000, 2000)
      c.clip()
      const aim = vec(Math.sin(angle), -Math.cos(angle))
      line(c, [p, add(p, aim, 2400)], '#ffffffa0', 3, [12, 10])
      c.restore()
    }
    if (s.studioMode === 'move') {
      const sel = s.selectedBallId === '1' ? object : cue
      circle(c, project(cue), 36, '#ffffff66', 2)
      circle(c, project(object), 36, '#ffffff66', 2)
      circle(c, project(sel), 40, gold, 5)
    } else {
      for (const center of [cue, object]) circle(c, project(center), 36, '#ffffff44', 2)
    }
    return { time: 0, cue: ball(cue), object: ball(object) }
  }
  const f = { ...sample(shot, time) }
  const rails = contacts(shot)
  const count = layout.railCount ?? 2
  const first = rails[0],
    given = rails[count - 2],
    destination = rails[count - 1]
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
    // Stop at the last given bounce. Include the cloth-induced curve, not a straight chord.
    if (count === 3 && given) path(c, shot, given.after.time, 'cue')
    else line(c, [start, ghost, end], white)
    circle(c, ghost, radius, '#ffffff32')
    circle(c, ghost, radius, white, 3)
    circle(c, end, 11, '#10463b')
    circle(c, end, 10, white, 4)
    const d = unit(sub(end, ghost))
    const a = add(ghost, d, 30),
      b = add(ghost, perp(d), -30)
    line(c, [a, add(a, perp(d), -30), b], '#ffffff88', 2)
  }
  if (count === 3 && given) {
    if (ready) {
      circle(c, project(given.before.cue.p), 13, '#10463b')
      circle(c, project(given.before.cue.p), 12, white, 5)
    }
    const side = layout.mirror ? -1 : 1
    const guessPoint = vec((layout.mirror ? rim + 1000 : rim) + side * radius, top + 250 * guess)
    line(c, [project(given.before.cue.p), guessPoint], lime, 6, [18, 14])
    circle(c, guessPoint, 11, '#173b28')
    circle(c, guessPoint, 10, lime, 5)
    const badgeX = layout.mirror ? c.canvas.width - 51 : 51
    c.beginPath()
    c.roundRect(badgeX - 50, guessPoint.y - 34, 100, 68, 17)
    c.fillStyle = lime
    c.fill()
    c.fillStyle = '#182213'
    c.font = 'bold 43px Arial'
    c.textAlign = 'center'
    c.fillText(format(guess, 1, locale), badgeX, guessPoint.y + 15)
  } else if (first && layout.index !== 5) {
    const guessPoint = vec(rim + 250 * guess, top + radius)
    line(c, [project(first.before.cue.p), guessPoint], lime, 5, [17, 14])
    marker(c, guessPoint, guess, locale)
  }
  if (!ready) {
    if (baseline) path(c, baseline, baseline.duration, 'cue', true, count)
    path(c, shot, time, 'cue', false, count)
    path(c, shot, time, 'object')
    if (destination && time >= destination.after.time) {
      f.cue = destination.after.cue
      const p = project(f.cue.p)
      circle(c, p, 32, white, 4)
    }
  }
  return f
}
