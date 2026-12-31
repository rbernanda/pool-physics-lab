import { R, add, dot, norm, perp, sub, unit, vec, type Model, type Point } from '@/physics/model'
import {
  ballById,
  multiBall,
  type BallId,
  type MultiFrame,
  type MultiResult,
} from '@/physics/multi-model'
import { multiFrameAt, sampleMulti } from '@/domain/multi-playback'
import { pocketCenter, setupModel, type PocketId, type TableSetup } from '@/domain/multi-setup'
import {
  multiGhostContact,
  naturalFollowDeflectionDeg,
  slideToRollPoints,
  type MultiGhostContact,
} from '@/domain/cut-geometry'
import { bestPocketForNextBall } from '@/domain/studio'
import {
  diamondRailLabels,
  geometricRailChain,
  liveStudioReflection,
  oneRailBankMirror,
  oneRailMirrorKick,
  type DiamondScale,
} from '@/domain/diamond-systems'
import { evaluateZone } from '@/domain/shape'
import { activeStep, type CurriculumSession } from '@/state/curriculum-session'
import { useLab, type MultiStudioSession } from '@/state/lab-store'
import { circle, gold, ice, lime, rim, top, white } from './art'
import { projectFor, radiusFor, scaleFor } from './multi-art'

type C = CanvasRenderingContext2D
type State = ReturnType<typeof useLab.getState>
const mint = '#5ef2c0'
const coral = '#ff7a7a'
const pink = '#ff9bcb'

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

function drawMultiPath(
  c: C,
  r: MultiResult,
  time: number,
  id: BallId,
  m: Model,
  color: string,
  dashed = false,
) {
  const t = Math.min(time, r.duration)
  const points: Point[] = []
  for (const f of r.frames) {
    const b = ballById(f, id)
    if (!b || f.time > t || b.gone) break
    points.push(projectFor(b.p, m))
  }
  const sampled = ballById(sampleMulti(r, t), id)
  if (sampled && !sampled.gone) points.push(projectFor(sampled.p, m))
  line(c, points, color, dashed ? 5.5 : id === 'cue' ? 4 : 3.5, dashed ? [7, 11] : [])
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

function drawThrowVector(c: C, hit: MultiGhostContact, m: Model) {
  if (Math.abs(hit.throwDeg) < 0.05) return
  c.save()
  c.beginPath()
  c.rect(rim, top, 1000, 2000)
  c.clip()
  const oPx = projectFor(hit.object, m)
  const geoEnd = projectFor(add(hit.object, hit.normal, 0.52), m)
  const thrownEnd = projectFor(add(hit.object, hit.thrownDir, 0.52), m)
  line(c, [oPx, geoEnd], gold, 4, [16, 10])
  arrow(c, oPx, thrownEnd, coral)
  c.restore()
}

function drawDiamondRailLabels(c: C, scale: DiamondScale, m: Model, mirrored = false) {
  const labels = diamondRailLabels(scale, m, mirrored)
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '700 28px "Manrope Variable", Manrope, sans-serif'
  for (const label of labels) {
    const p = projectFor(label.p, m)
    const atSidePocket =
      (label.rail === 'left' || label.rail === 'right') &&
      Math.abs(label.p.y - m.tableLength / 2) < 1e-3
    const sideOffset = atSidePocket ? 64 : 56
    const x =
      label.rail === 'left'
        ? rim - sideOffset
        : label.rail === 'right'
          ? rim + 1000 + sideOffset
          : p.x
    const y = label.rail === 'far' ? top - 56 : label.rail === 'near' ? top + 2056 : p.y
    const pillW = label.text.length > 1 ? 46 : 34
    const pillH = 34
    c.fillStyle = label.accent ? '#122923ee' : '#10161add'
    c.strokeStyle = label.accent ? gold : '#7a948c'
    c.lineWidth = label.accent ? 2.5 : 1.5
    c.beginPath()
    c.roundRect(x - pillW / 2, y - pillH / 2, pillW, pillH, 9)
    c.fill()
    c.stroke()
    c.fillStyle = label.accent ? gold : '#e4ede9'
    c.fillText(label.text, x, y + 1)
  }
  c.restore()
}

function drawCushionDiamondMark(c: C, pt: Point, m: Model, color: string) {
  const px = projectFor(pt, m)
  c.save()
  c.translate(px.x, px.y)
  c.rotate(Math.PI / 4)
  c.fillStyle = color
  c.strokeStyle = '#07241e'
  c.lineWidth = 3
  c.beginPath()
  c.rect(-10, -10, 20, 20)
  c.fill()
  c.stroke()
  c.restore()
}

function drawCurriculumSystemOverlay(c: C, session: CurriculumSession, m: Model) {
  const step = activeStep(session)
  const mode = step.guideOverlay
  if (
    mode !== 'kick-mirror' &&
    mode !== 'kick-corner5' &&
    mode !== 'kick-plus' &&
    mode !== 'bank-mirror'
  ) {
    return
  }

  const cue = session.currentSetup.balls.find((b) => b.role === 'cue')
  const target = step.targetBall
    ? session.currentSetup.balls.find((b) => b.id === step.targetBall)
    : undefined

  if (mode === 'kick-mirror' && cue && target && step.kickRail) {
    drawDiamondRailLabels(c, 'standard', m, session.mirrored)
    const guide = oneRailMirrorKick(cue.p, target.p, step.kickRail, m)
    const cuePx = projectFor(cue.p, m)
    const cushPx = projectFor(guide.cushionPoint, m)
    const tgtPx = projectFor(target.p, m)
    c.save()
    c.beginPath()
    c.rect(rim, top, 1000, 2000)
    c.clip()
    line(c, [cuePx, cushPx, tgtPx], gold, 4.5, [16, 10])
    const midPx = projectFor(guide.midpointOnRail, m)
    circle(c, midPx, 9, '#07241e')
    circle(c, midPx, 7, ice, 3)
    drawCushionDiamondMark(c, guide.cushionPoint, m, gold)
    c.restore()
    return
  }

  if (mode === 'bank-mirror' && target && step.targetPocket && step.kickRail) {
    drawDiamondRailLabels(c, 'standard', m, session.mirrored)
    const bank = oneRailBankMirror(target.p, step.targetPocket, step.kickRail, m)
    const tgtPx = projectFor(target.p, m)
    const cushPx = projectFor(bank.cushionPoint, m)
    const pockPx = projectFor(bank.pocketPos, m)
    const gPx = projectFor(bank.ghost, m)
    const r = radiusFor(m)
    c.save()
    c.beginPath()
    c.rect(rim, top, 1000, 2000)
    c.clip()
    line(c, [tgtPx, cushPx, pockPx], gold, 4.5, [16, 10])
    circle(c, gPx, r, '#ffffff38')
    circle(c, gPx, r, white, 3)
    drawCushionDiamondMark(c, bank.cushionPoint, m, gold)
    c.restore()
    return
  }

  if ((mode === 'kick-corner5' || mode === 'kick-plus') && cue) {
    const scale: DiamondScale = mode === 'kick-corner5' ? 'corner5' : 'plus'
    drawDiamondRailLabels(c, scale, m, session.mirrored)
    const refAngle = step.guideAngleRad ?? session.shotInput.angle
    const railCount = step.requiredCueRailsBeforeHit?.length ?? (mode === 'kick-corner5' ? 3 : 2)
    const chain = geometricRailChain(cue.p, refAngle, railCount, m)
    c.save()
    c.beginPath()
    c.rect(rim, top, 1000, 2000)
    c.clip()
    line(
      c,
      chain.map((pt) => projectFor(pt, m)),
      gold,
      4.5,
      [18, 12],
    )
    for (let i = 1; i < chain.length - 1; i++) {
      drawCushionDiamondMark(c, chain[i], m, ice)
    }
    c.restore()
  }
}

function drawStudioDiamondLines(c: C, ms: MultiStudioSession, m: Model, ready: boolean) {
  drawDiamondRailLabels(c, 'standard', m, false)
  if (!ready) return
  const refl = liveStudioReflection(ms.setup, ms.shotInput, m)
  if (!refl) return
  c.save()
  c.beginPath()
  c.rect(rim, top, 1000, 2000)
  c.clip()
  if (refl.kind === 'kick') {
    const a = projectFor(refl.cueStart, m)
    const b = projectFor(refl.cushionPoint, m)
    const d = projectFor(refl.bounceEnd, m)
    line(c, [a, b, d], gold, 4, [16, 10])
    drawCushionDiamondMark(c, refl.cushionPoint, m, gold)
  } else {
    const a = projectFor(refl.objectStart, m)
    const b = projectFor(refl.cushionPoint, m)
    const d = projectFor(refl.bounceEnd, m)
    line(c, [a, b, d], ice, 4, [16, 10])
    drawCushionDiamondMark(c, refl.cushionPoint, m, ice)
  }
  c.restore()
}

function drawBihCueRing(c: C, cuePos: Point, m: Model) {
  const px = projectFor(cuePos, m)
  const r = radiusFor(m) + 12
  c.save()
  circle(c, px, r, '#ffc85224')
  circle(c, px, r, gold, 4)
  for (const d of [vec(1, 0), vec(-1, 0), vec(0, -1), vec(0, 1)]) {
    line(c, [add(px, d, r + 4), add(px, d, r + 18)], gold, 4)
  }
  c.restore()
}

function drawStudioGhostContact(c: C, hit: MultiGhostContact, m: Model, showThrow: boolean) {
  const { ghost, normal, tangent, full, cutDeg } = hit
  const at = (n: number, t: number) => projectFor(add(add(ghost, normal, n), tangent, t), m)
  const gPx = projectFor(ghost, m)
  const r = radiusFor(m)

  c.save()
  c.beginPath()
  c.rect(rim, top, 1000, 2000)
  c.clip()
  circle(c, gPx, r, '#ffffff38')
  line(c, [at(-0.14, 0), at(0.55, 0)], gold, 4.5, [16, 10])
  line(c, [at(0, full ? -0.35 : -0.14), at(0, full ? 0.35 : 0.55)], ice, 5, [24, 10])

  if (!full && cutDeg > 2 && cutDeg < 85) {
    const approach = unit(
      add(
        add(vec(), normal, Math.cos((cutDeg * Math.PI) / 180)),
        tangent,
        Math.sin((cutDeg * Math.PI) / 180),
      ),
    )
    const deflRad = (naturalFollowDeflectionDeg(cutDeg) * Math.PI) / 180
    const perpApp = perp(approach)
    const signTowardTangent = dot(perpApp, tangent) >= 0 ? 1 : -1
    const followDir = add(
      add(vec(), approach, Math.cos(deflRad)),
      perpApp,
      signTowardTangent * Math.sin(deflRad),
    )
    line(c, [gPx, projectFor(add(ghost, followDir, 0.58), m)], mint, 5, [18, 10])
  }

  if (showThrow) drawThrowVector(c, hit, m)

  circle(c, gPx, r, white, 3.5)
  circle(c, gPx, 4.5, white)
  c.restore()
}

function drawMultiDebugGeneric(
  c: C,
  s: State,
  setup: TableSetup,
  result: MultiResult,
  time: number,
  m: Model,
  zone?: { center: Point; radius: number },
) {
  const index = s.phase === 'playing' ? multiFrameAt(result, time) : s.debug!.index
  const frame = result.frames[index]
  if (zone) drawZoneCircle(c, zone.center, zone.radius, m, lime, false)
  for (const spec of setup.balls) {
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

function drawMultiDebug(c: C, s: State, session: CurriculumSession, time: number, m: Model) {
  return drawMultiDebugGeneric(
    c,
    s,
    session.currentSetup,
    session.lastOutcome!.result,
    time,
    m,
    activeStep(session).zone,
  )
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

  const showSystemOverlay =
    (session.hintRevealed || done) &&
    (step.guideOverlay === 'kick-mirror' ||
      step.guideOverlay === 'kick-corner5' ||
      step.guideOverlay === 'kick-plus' ||
      step.guideOverlay === 'bank-mirror')
  const showGuides =
    !showSystemOverlay && (session.hintRevealed || done) && cue && target && step.targetPocket
  const includeFollow30 = step.guideOverlay === 'follow-30'

  if (!ready && outcome) {
    if (showSystemOverlay) drawCurriculumSystemOverlay(c, session, m)
    if (showGuides) {
      drawGhostAndGuides(c, cue.p, target.p, step.targetPocket!, m, includeFollow30, false)
    }
    if (done && step.guideOverlay === 'throw') {
      const hit = multiGhostContact(session.currentSetup, session.shotInput, outcome).contact
      if (hit) drawThrowVector(c, hit, m)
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
    if (step.ballInHand && session.bihMode === 'place') {
      drawBihCueRing(c, cue.p, m)
    }
    stick(c, cuePx, session.shotInput.angle, r)

    // Always draw the live aim line so manual aiming stays responsive even with ghost guides visible
    c.save()
    c.beginPath()
    c.rect(rim, top, 1000, 2000)
    c.clip()
    const aim = vec(Math.sin(session.shotInput.angle), -Math.cos(session.shotInput.angle))
    line(c, [cuePx, add(cuePx, aim, 2400)], '#ffffffa8', 3.5, [12, 10])
    c.restore()

    if (showSystemOverlay) {
      drawCurriculumSystemOverlay(c, session, m)
    }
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

/** Render Multi-Ball Practice Studio (planar-2) with Route A compare, contextual guides, and selection halo. */
export function drawStudioMulti(c: C, s: State, ms: MultiStudioSession, time: number): MultiFrame {
  const m = setupModel(ms.setup)
  const ready = s.phase === 'ready'
  const done = s.phase === 'done'
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)

  if (s.debug && ms.outcome) {
    return drawMultiDebugGeneric(c, s, ms.setup, ms.outcome.result, time, m, ms.zone)
  }

  if (s.diamondLines) {
    drawStudioDiamondLines(c, ms, m, ready)
  }

  const cueEnd = ms.outcome?.nextSetup.balls.find((b) => b.role === 'cue')?.p

  if (ms.zone) {
    const inside =
      done && cueEnd ? evaluateZone(cueEnd, ms.zone.center, ms.zone.radius, m).inside : undefined
    drawZoneCircle(
      c,
      ms.zone.center,
      ms.zone.radius,
      m,
      inside === false ? gold : lime,
      s.placing || s.studioMode === 'target',
      done ? cueEnd : undefined,
    )
  }

  // Pinned Route A dimmed dashed overlay underneath live Route B
  if (ms.routeA) {
    const rA = ms.routeA.outcome.result
    for (const spec of ms.setup.balls) {
      const color = spec.role === 'cue' ? ice : spec.role === 'blocker' ? '#7b878c' : pink
      drawMultiPath(c, rA, rA.duration, spec.id, m, color, true)
    }
    const cueA = ms.routeA.outcome.nextSetup.balls.find((b) => b.role === 'cue')?.p
    if (cueA) {
      circle(c, projectFor(cueA, m), radiusFor(m) + 6, ice, 3.5)
    }
  }

  const hit = ms.guide ? ms.guideData?.contact : undefined

  // Contextual next-ball shape guide when Ghost Ball is ON and 2+ targets exist
  if (ms.guide) {
    const activeBalls = !ready && done && ms.outcome ? ms.outcome.nextSetup.balls : ms.setup.balls
    const refCue =
      (!ready && done && cueEnd) || hit?.ghost || ms.setup.balls.find((b) => b.role === 'cue')?.p
    const nextTargets = activeBalls
      .filter((b) => b.role === 'target' && b.id !== hit?.targetId)
      .sort((a, b) => (a.number ?? 99) - (b.number ?? 99))
    const nextTarget = nextTargets[0]
    if (refCue && nextTarget) {
      const others = activeBalls
        .filter((b) => b.id !== 'cue' && b.id !== nextTarget.id)
        .map((b) => b.p)
      const best = bestPocketForNextBall(refCue, nextTarget.p, others, m)
      if (best) {
        const pocketPos = pocketCenter(best.pocket, m)
        const shotDir = unit(sub(pocketPos, nextTarget.p))
        const nextGhost = add(nextTarget.p, shotDir, -2 * R)
        const gPx = projectFor(nextGhost, m)
        const pPx = projectFor(pocketPos, m)
        const tailPx = projectFor(add(nextGhost, shotDir, -0.7), m)
        c.save()
        c.beginPath()
        c.rect(rim, top, 1000, 2000)
        c.clip()
        line(c, [tailPx, pPx], ice + 'aa', 3, [12, 10])
        circle(c, gPx, radiusFor(m), '#64eaff26')
        circle(c, gPx, radiusFor(m), ice, 2.5)
        drawPocketHalo(c, best.pocket, m, ice)
        c.restore()
      }
    }
  }

  if (!ready && ms.outcome) {
    if (hit) drawStudioGhostContact(c, hit, m, s.revealed)
    const result = ms.outcome.result
    for (const spec of ms.setup.balls) {
      const color =
        spec.role === 'cue'
          ? white
          : spec.role === 'blocker'
            ? '#9aa4a9'
            : spec.id === '1'
              ? gold
              : ice
      drawMultiPath(c, result, time, spec.id, m, color)
    }
    if (done) drawSlideToRollMarkers(c, result, m)
    return sampleMulti(result, time)
  }

  const cue = ms.setup.balls.find((b) => b.role === 'cue')
  const r = radiusFor(m)
  if (cue) {
    const cuePx = projectFor(cue.p, m)
    stick(c, cuePx, ms.shotInput.angle, r)
    if (hit && ms.guideData) {
      drawMultiPath(c, ms.guideData.outcome.result, hit.contactTime, 'cue', m, white)
      drawStudioGhostContact(c, hit, m, false)
    } else {
      c.save()
      c.beginPath()
      c.rect(rim, top, 1000, 2000)
      c.clip()
      const aim = vec(Math.sin(ms.shotInput.angle), -Math.cos(ms.shotInput.angle))
      line(c, [cuePx, add(cuePx, aim, 2400)], '#ffffffa8', 3.5, [12, 10])
      c.restore()
    }
  }

  if (s.studioMode === 'move') {
    for (const spec of ms.setup.balls) {
      const p = projectFor(spec.p, m)
      const selected = spec.id === s.selectedBallId
      circle(c, p, r + (selected ? 10 : 6), selected ? gold : '#ffffff55', selected ? 5 : 2)
    }
  }

  return {
    time: 0,
    balls: ms.setup.balls.map((spec) => multiBall(spec.id, spec.p)),
  }
}
