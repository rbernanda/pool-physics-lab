import { R, add, dot, norm, perp, sub, unit, vec, type Model, type Point } from '@/physics/model'
import {
  ballById,
  multiBall,
  type BallId,
  type MultiFrame,
  type MultiResult,
} from '@/physics/multi-model'
import { multiFrameAt, sampleMulti } from '@/domain/multi-playback'
import { pocketCenter, setupModel, type PocketId } from '@/domain/multi-setup'
import { naturalFollowDeflectionDeg, slideToRollPoints } from '@/domain/cut-geometry'
import { activeStep, type CurriculumSession } from '@/state/curriculum-session'
import { useLab } from '@/state/lab-store'
import { circle, gold, ice, lime, rim, top, white } from './art'
import { projectFor, radiusFor, scaleFor } from './multi-art'

type C = CanvasRenderingContext2D
type State = ReturnType<typeof useLab.getState>
const mint = '#5ef2c0'

function line(c: C, points: Point[], color: string, w = 4, dash: number[] = []) {
  if (points.length < 2) return
  c.beginPath()
  c.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y)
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

function stick(c: C, p: Point, angle: number, r: number) {
  c.save()
  c.translate(p.x, p.y)
  c.rotate(angle)
  c.translate(0, r + 14)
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

function drawPocketHalo(c: C, pocket: PocketId, m: Model, color = gold) {
  const center = projectFor(pocketCenter(pocket, m), m)
  if (pocket === 'far-left' || pocket === 'near-left') center.x -= 9
  else if (pocket === 'far-right' || pocket === 'near-right') center.x += 9
  else if (pocket === 'side-left') center.x -= 18
  else if (pocket === 'side-right') center.x += 18
  if (pocket === 'far-left' || pocket === 'far-right') center.y -= 9
  else if (pocket === 'near-left' || pocket === 'near-right') center.y += 9

  c.save()
  c.shadowColor = color
  c.shadowBlur = 15
  circle(c, center, 48, color, 5)
  c.shadowBlur = 0
  circle(c, center, 61, color + '88', 2)
  c.restore()
}

function drawMultiPath(c: C, r: MultiResult, time: number, id: BallId, m: Model, color: string) {
  const t = Math.min(time, r.duration)
  const points: Point[] = []
  for (const f of r.frames) {
    const b = ballById(f, id)
    if (!b || f.time > t || b.gone) break
    points.push(projectFor(b.p, m))
  }
  const sampled = ballById(sampleMulti(r, t), id)
  if (sampled && !sampled.gone) points.push(projectFor(sampled.p, m))
  line(c, points, color, id === 'cue' ? 4 : 3.5)
}

function drawZoneCircle(
  c: C,
  centerMeters: Point,
  radiusMeters: number,
  m: Model,
  color: string,
  dashed: boolean,
  cueEnd?: Point,
) {
  const center = projectFor(centerMeters, m)
  const r = radiusMeters * scaleFor(m)
  c.save()
  circle(c, center, r, color + '22')
  circle(c, center, r, '#002d25aa', 10)
  if (dashed) c.setLineDash([18, 12])
  circle(c, center, r, color, 5)
  c.setLineDash([])
  circle(c, center, r * 0.5, color + '80', 2)
  for (const d of [vec(1, 0), vec(-1, 0), vec(0, -1), vec(0, 1)]) {
    line(c, [add(center, d, 10), add(center, d, 24)], color, 4)
  }
  circle(c, center, 5, color)
  if (cueEnd) {
    const end = projectFor(cueEnd, m)
    line(c, [center, end], color, 5, [10, 9])
    circle(c, end, radiusFor(m) + 8, color, 4)
  }
  c.restore()
}

function drawStepZone(c: C, session: CurriculumSession, m: Model, done: boolean, cueEnd?: Point) {
  const step = activeStep(session)
  if (!step.zone) return
  const passed = done ? session.lastEval?.zone?.inside : undefined
  const color = passed === false ? gold : lime
  drawZoneCircle(c, step.zone.center, step.zone.radius, m, color, false, done ? cueEnd : undefined)
}

function drawClothPrediction(
  c: C,
  session: CurriculumSession,
  m: Model,
  done: boolean,
  cueEnd?: Point,
) {
  const step = activeStep(session)
  if (!step.predictRadius || !session.predictedPoint) return
  const passed = done ? session.lastEval?.prediction?.inside : undefined
  const color = passed === false ? gold : lime
  drawZoneCircle(
    c,
    session.predictedPoint,
    step.predictRadius,
    m,
    color,
    !done,
    done ? cueEnd : undefined,
  )
}

function drawGhostAndGuides(
  c: C,
  cuePos: Point,
  targetPos: Point,
  pocket: PocketId,
  m: Model,
  includeFollow30: boolean,
  includeApproach: boolean,
) {
  const pocketPos = pocketCenter(pocket, m)
  const shotDir = unit(sub(pocketPos, targetPos))
  const ghost = add(targetPos, shotDir, -2 * R)
  const approach = unit(sub(ghost, cuePos))
  const tangent = perp(shotDir)
  const r = radiusFor(m)

  // Orient tangent along the cue ball's natural forward component
  const alongTangent = dot(approach, tangent)
  const tangentDir = alongTangent >= 0 ? tangent : vec(-tangent.x, -tangent.y)

  c.save()
  c.beginPath()
  c.rect(rim, top, 1000, 2000)
  c.clip()

  const gPx = projectFor(ghost, m)
  const cuePx = projectFor(cuePos, m)
  const pocketPx = projectFor(pocketPos, m)
  const tNeg = projectFor(add(ghost, tangentDir, -0.18), m)
  const tPos = projectFor(add(ghost, tangentDir, 0.65), m)

  if (includeApproach) line(c, [cuePx, gPx], '#ffffff90', 3, [12, 10])
  line(c, [gPx, pocketPx], gold, 4, [16, 10])
  line(c, [tNeg, tPos], ice, 5, [24, 10])

  if (includeFollow30) {
    const cutDeg =
      (Math.atan2(Math.abs(dot(approach, tangent)), Math.max(0, dot(approach, shotDir))) * 180) /
      Math.PI
    if (cutDeg > 2 && cutDeg < 85) {
      const deflRad = (naturalFollowDeflectionDeg(cutDeg) * Math.PI) / 180
      const perpApp = perp(approach)
      const signTowardTangent = dot(perpApp, tangentDir) >= 0 ? 1 : -1
      const followDir = add(
        add(vec(), approach, Math.cos(deflRad)),
        perpApp,
        signTowardTangent * Math.sin(deflRad),
      )
      const fEnd = projectFor(add(ghost, followDir, 0.7), m)
      line(c, [gPx, fEnd], mint, 5, [18, 10])
    }
  }

  circle(c, gPx, r, '#ffffff38')
  circle(c, gPx, r, white, 3.5)
  circle(c, gPx, 4.5, white)
  c.restore()
}

function drawSlideToRollMarkers(c: C, result: MultiResult, m: Model) {
  const transitions = slideToRollPoints(result, m)
  if (!transitions.length) return
  c.save()
  for (const pt of transitions) {
    const px = projectFor(pt, m)
    c.save()
    c.translate(px.x, px.y)
    c.rotate(Math.PI / 4)
    c.fillStyle = ice
    c.strokeStyle = '#07241e'
    c.lineWidth = 3
    c.beginPath()
    c.rect(-8, -8, 16, 16)
    c.fill()
    c.stroke()
    c.restore()
  }
  c.restore()
}

function drawShapeOverlay(
  c: C,
  session: CurriculumSession,
  m: Model,
  done: boolean,
  cueEnd?: Point,
) {
  const step = activeStep(session)
  if (!step.nextShape) return
  const nextBall = session.currentSetup.balls.find((b) => b.id === step.nextShape!.targetBall)
  if (!nextBall) return
  const pocketPos = pocketCenter(step.nextShape.pocket, m)
  const shotDir = unit(sub(pocketPos, nextBall.p))
  const ghost = add(nextBall.p, shotDir, -2 * R)
  const leftAxis = perp(shotDir)
  const criteria = step.nextShape.criteria
  const minCut = ((criteria.minCutDeg ?? 0) * Math.PI) / 180
  const maxCut = ((criteria.maxCutDeg ?? 55) * Math.PI) / 180
  const reach = Math.min(criteria.maxCueToTarget ?? 0.9, 0.95)
  const allowed = criteria.allowedSides ?? ['left', 'right', 'straight']

  c.save()
  c.beginPath()
  c.rect(rim, top, 1000, 2000)
  c.clip()

  const gPx = projectFor(ghost, m)
  const pPx = projectFor(pocketPos, m)
  const tailPx = projectFor(add(ghost, shotDir, -reach), m)

  const drawWedge = (sign: 1 | -1) => {
    const steps = 12
    c.beginPath()
    c.moveTo(gPx.x, gPx.y)
    for (let i = 0; i <= steps; i++) {
      const a = minCut + ((maxCut - minCut) * i) / steps
      const dir = add(add(vec(), shotDir, -Math.cos(a)), leftAxis, sign * Math.sin(a))
      const pt = projectFor(add(ghost, dir, reach), m)
      c.lineTo(pt.x, pt.y)
    }
    c.closePath()
    c.fillStyle = lime + '22'
    c.fill()
    c.strokeStyle = lime + '99'
    c.lineWidth = 3
    c.setLineDash([12, 10])
    c.stroke()
    c.setLineDash([])
  }

  if (allowed.includes('left')) drawWedge(1)
  if (allowed.includes('right')) drawWedge(-1)
  if (allowed.includes('straight') && !allowed.includes('left') && !allowed.includes('right')) {
    line(c, [gPx, tailPx], lime, 8)
  }

  line(c, [tailPx, pPx], ice + 'aa', 3, [14, 10])
  circle(c, gPx, radiusFor(m), '#64eaff30')
  circle(c, gPx, radiusFor(m), ice, 3)

  if (done && cueEnd) {
    const shapeEval = session.lastEval?.shape
    const ok = shapeEval?.passed
    const endPx = projectFor(cueEnd, m)
    line(c, [endPx, gPx], ok ? lime : gold, 5, [10, 8])
    circle(c, endPx, radiusFor(m) + 8, ok ? lime : gold, 4)
  }

  c.restore()
}

function drawMultiDebug(c: C, s: State, session: CurriculumSession, time: number, m: Model) {
  const result = session.lastOutcome!.result
  const index = s.phase === 'playing' ? multiFrameAt(result, time) : s.debug!.index
  const frame = result.frames[index]
  drawStepZone(c, session, m, false)
  for (const spec of session.currentSetup.balls) {
    const color = spec.role === 'cue' ? white : spec.role === 'blocker' ? '#9aa4a9' : gold
    drawMultiPath(c, result, frame.time, spec.id, m, color)
  }
  const event = result.events.find((e) => e.before === frame || e.after === frame)
  if (event) {
    const r = radiusFor(m)
    const ids = event.kind === 'ball' ? [event.a, event.b] : [event.id]
    const anchor = ballById(event.before, ids[0])
    if (anchor) {
      const center = projectFor(anchor.p, m)
      const offset = (v: Point, length: number) => add(center, unit(vec(v.x, -v.y)), length)
      line(c, [offset(event.normal, -128), offset(event.normal, 128)], white, 6, [12, 10])
    }
    for (const id of ids) {
      const bBefore = ballById(event.before, id)
      const bAfter = ballById(event.after, id)
      if (!bBefore || !bAfter) continue
      const center = projectFor(bBefore.p, m)
      const offset = (v: Point, length: number) => add(center, unit(vec(v.x, -v.y)), length)
      if (norm(bBefore.v) > 0) arrow(c, offset(bBefore.v, -150), offset(bBefore.v, -34), ice)
      if (!bAfter.gone && norm(bAfter.v) > 0)
        arrow(c, offset(bAfter.v, 34), offset(bAfter.v, 150), lime)
      circle(c, center, r + 6, frame === event.before ? ice : lime, 5)
    }
  }
  return frame
}

export function drawMulti(c: C, s: State, time: number): MultiFrame | undefined {
  const session = s.curriculumSession
  if (!session) return undefined
  const m = setupModel(session.currentSetup)
  const step = activeStep(session)
  const ready = s.phase === 'ready'
  const done = s.phase === 'done'

  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  if (s.debug && session.lastOutcome) {
    return drawMultiDebug(c, s, session, time, m)
  }

  if (step.targetPocket) drawPocketHalo(c, step.targetPocket, m, gold)

  const outcome = session.lastOutcome
  const cueEnd = outcome?.nextSetup.balls.find((b) => b.role === 'cue')?.p
  const cue = session.currentSetup.balls.find((b) => b.role === 'cue')
  const target = step.targetBall
    ? session.currentSetup.balls.find((b) => b.id === step.targetBall)
    : undefined

  drawStepZone(c, session, m, done, cueEnd)
  drawClothPrediction(c, session, m, done, cueEnd)
  if (session.hintRevealed || done) {
    drawShapeOverlay(c, session, m, done, cueEnd)
  }

  const showGuides = (session.hintRevealed || done) && cue && target && step.targetPocket
  const includeFollow30 = step.guideOverlay === 'follow-30'

  if (!ready && outcome) {
    if (showGuides) {
      drawGhostAndGuides(c, cue.p, target.p, step.targetPocket!, m, includeFollow30, false)
    }
    const result = outcome.result
    for (const spec of session.currentSetup.balls) {
      const color =
        spec.role === 'cue'
          ? white
          : spec.id === step.targetBall
            ? gold
            : spec.role === 'blocker'
              ? '#9aa4a9'
              : ice
      drawMultiPath(c, result, time, spec.id, m, color)
    }
    if (done) drawSlideToRollMarkers(c, result, m)
    return sampleMulti(result, time)
  }

  if (cue) {
    const cuePx = projectFor(cue.p, m)
    const r = radiusFor(m)
    stick(c, cuePx, session.shotInput.angle, r)

    // Always draw the live aim line so manual aiming stays responsive even with ghost guides visible
    c.save()
    c.beginPath()
    c.rect(rim, top, 1000, 2000)
    c.clip()
    const aim = vec(Math.sin(session.shotInput.angle), -Math.cos(session.shotInput.angle))
    line(c, [cuePx, add(cuePx, aim, 2400)], '#ffffffa8', 3.5, [12, 10])
    c.restore()

    if (showGuides) {
      drawGhostAndGuides(
        c,
        cue.p,
        target.p,
        step.targetPocket!,
        m,
        includeFollow30,
        step.aimMode !== 'manual',
      )
    }
  }

  return {
    time: 0,
    balls: session.currentSetup.balls.map((spec) => multiBall(spec.id, spec.p)),
  }
}
