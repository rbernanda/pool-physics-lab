import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { norm, sub } from '@/physics/model'
import type { BallId } from '@/physics/multi-model'
import { clock } from '@/domain/playback'
import { setupModel } from '@/domain/multi-setup'
import { aimWindowForStep } from '@/domain/curriculum'
import { activeStep } from '@/state/curriculum-session'
import {
  adjustZone,
  editCurriculumShot,
  editMultiStudio,
  finish,
  placeCurriculumCue,
  placeZone,
  selectStudioBall,
  setCurriculumPrediction,
  toggleZone,
  useLab,
} from '@/state/lab-store'
import { subscribeLocale } from '@/shared/i18n'
import { getTheme, subscribeTheme } from '@/shared/theme'
import { height, surface, tableArt, width } from './art'
import { ballDisplaySizeFor, multiBallArt, projectFor, unprojectFor } from './multi-art'
import { drawMulti, drawStudioMulti } from './multi-draw'
import './table.css'

export function MultiTable() {
  const { t } = useTranslation('table')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const debug = useLab((s) => !!s.debug)
  const isPredictCloth = useLab((s) => s.curriculumSession?.drill.kind === 'predict-cloth')
  const isBihPlace = useLab(
    (s) =>
      !!s.curriculumSession &&
      !!activeStep(s.curriculumSession).ballInHand &&
      s.curriculumSession.bihMode === 'place',
  )
  const isMultiStudio = useLab((s) => s.workspace === 'studio' && !!s.multiStudio)
  const studioMode = useLab((s) => s.studioMode)
  const gesture = useRef<{ kind: 'aim' | 'ball' | 'zone'; ballId?: BallId; started: boolean }>({
    kind: 'aim',
    started: false,
  })
  const canvasHeight = height(true)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const overlay = surface(width, canvasHeight)
    const overlayCtx = overlay.getContext('2d')!

    let dirty = true
    let last = performance.now()
    let rafId = 0

    function render() {
      const now = performance.now()
      const dt = Math.min((now - last) / 1000, 0.08)
      last = now
      if (useLab.getState().phase === 'playing' && clock.tick(dt)) finish()
      if (dirty) {
        const state = useLab.getState()
        const session = state.curriculumSession
        const ms = state.multiStudio
        const felt = tableArt(getTheme())
        ctx!.clearRect(0, 0, width, canvasHeight)
        ctx!.drawImage(felt, 0, 0)

        const activeSetup = session ? session.currentSetup : ms?.setup
        if (activeSetup) {
          const m = setupModel(activeSetup)
          const frame = session
            ? drawMulti(overlayCtx, state, clock.time)
            : ms
              ? drawStudioMulti(overlayCtx, state, ms, clock.time)
              : undefined
          ctx!.drawImage(overlay, 0, 0)
          if (frame) {
            const size = ballDisplaySizeFor(m)
            const half = size / 2
            const specById = new Map(activeSetup.balls.map((spec) => [spec.id, spec]))
            for (const b of frame.balls) {
              if (b.gone) continue
              const spec = specById.get(b.id)
              if (!spec) continue
              const p = projectFor(b.p, m)
              ctx!.drawImage(multiBallArt(spec), p.x - half, p.y - half, size, size)
            }
          }
        }
        dirty = false
      }
      rafId = useLab.getState().phase === 'playing' ? requestAnimationFrame(render) : 0
    }

    function invalidate() {
      dirty = true
      if (!rafId) {
        last = performance.now()
        rafId = requestAnimationFrame(render)
      }
    }

    const unsubscribeLocale = subscribeLocale(invalidate)
    const unsubscribeTheme = subscribeTheme(invalidate)
    const unsubscribeStore = useLab.subscribe(invalidate)
    clock.listeners.add(invalidate)
    render()

    return () => {
      cancelAnimationFrame(rafId)
      unsubscribeLocale()
      unsubscribeTheme()
      unsubscribeStore()
      clock.listeners.delete(invalidate)
    }
  }, [canvasHeight])

  function handlePointer(e: React.PointerEvent<HTMLDivElement>) {
    if (e.type === 'pointercancel') {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
      return
    }
    const state = useLab.getState()
    const { phase, curriculumSession, multiStudio, debug: isDebug } = state
    if (phase !== 'ready' || isDebug) return

    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) * width) / box.width
    const y = ((e.clientY - box.top) * width) / box.width

    if (multiStudio && !curriculumSession) {
      const m = setupModel(multiStudio.setup)
      const pt = unprojectFor(x, y, m)
      const cue = multiStudio.setup.balls.find((b) => b.role === 'cue')

      if (e.type === 'pointerdown') {
        if (state.studioMode === 'target' || state.placing) {
          if (!multiStudio.zone) toggleZone()
          gesture.current = { kind: 'zone', started: false }
          e.currentTarget.setPointerCapture(e.pointerId)
          adjustZone(pt, undefined, true)
          gesture.current.started = true
          return
        }
        if (state.studioMode === 'move') {
          let bestId: BallId | undefined
          let bestDist = Infinity
          for (const b of multiStudio.setup.balls) {
            const d = norm(sub(pt, b.p))
            if (d < bestDist) {
              bestDist = d
              bestId = b.id
            }
          }
          if (bestId && bestDist < Math.max(0.08, (38 * m.tableWidth) / box.width)) {
            selectStudioBall(bestId)
            gesture.current = { kind: 'ball', ballId: bestId, started: false }
            e.currentTarget.setPointerCapture(e.pointerId)
          }
          return
        }
        gesture.current = { kind: 'aim', started: false }
        e.currentTarget.setPointerCapture(e.pointerId)
      }

      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const g = gesture.current
      if (g.kind === 'zone') {
        if (e.type !== 'pointerup' || !g.started) {
          adjustZone(pt, undefined, !g.started)
          g.started = true
        }
        if (e.type === 'pointerup') placeZone(false)
        return
      }
      if (g.kind === 'ball' && g.ballId) {
        if (e.type === 'pointerup') return
        if (editMultiStudio({ move: { id: g.ballId, p: pt } }, !g.started)) {
          g.started = true
        }
        return
      }
      if (g.kind === 'aim' && cue) {
        if (e.pointerType === 'touch' && e.type !== 'pointerup') return
        const delta = sub(pt, cue.p)
        if (Math.hypot(delta.x, delta.y) > 0.02) {
          if (editMultiStudio({ shot: { angle: Math.atan2(delta.x, delta.y) } }, !g.started)) {
            g.started = true
          }
        }
      }
      return
    }

    if (!curriculumSession) return
    const m = setupModel(curriculumSession.currentSetup)
    const pt = unprojectFor(x, y, m)

    if (curriculumSession.drill.kind === 'predict-cloth') {
      if (e.type === 'pointerdown') {
        e.currentTarget.setPointerCapture(e.pointerId)
        setCurriculumPrediction(pt)
        return
      }
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      setCurriculumPrediction(pt)
      return
    }

    const step = activeStep(curriculumSession)
    if (step.ballInHand && curriculumSession.bihMode === 'place') {
      if (e.type === 'pointerdown') {
        e.currentTarget.setPointerCapture(e.pointerId)
        placeCurriculumCue(pt)
        return
      }
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      if (e.type !== 'pointerup') placeCurriculumCue(pt)
      return
    }

    if (step.aimMode === 'locked') return
    const cue = curriculumSession.currentSetup.balls.find((b) => b.role === 'cue')
    if (!cue) return

    if (e.type === 'pointerdown') {
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    if (e.pointerType === 'touch' && e.type !== 'pointerup') return

    const delta = sub(pt, cue.p)
    if (Math.hypot(delta.x, delta.y) > 0.02) {
      const win = aimWindowForStep(step, curriculumSession.currentSetup)
      const angleDeg = Math.max(
        win.minDeg,
        Math.min(win.maxDeg, (Math.atan2(delta.x, delta.y) * 180) / Math.PI),
      )
      editCurriculumShot({ angle: (angleDeg * Math.PI) / 180 })
    }
  }

  const label = debug
    ? t('debugCanvas')
    : isMultiStudio
      ? studioMode === 'move'
        ? t('moveCanvas')
        : studioMode === 'target'
          ? t('targetCanvas')
          : t('freeCanvas')
      : isPredictCloth
        ? t('predictClothCanvas')
        : isBihPlace
          ? t('bihCanvas')
          : t('curriculumCanvas')

  return (
    <div
      className="table full"
      style={{ aspectRatio: width / canvasHeight }}
      role="img"
      aria-label={label}
      onPointerDown={handlePointer}
      onPointerMove={handlePointer}
      onPointerUp={handlePointer}
      onPointerCancel={handlePointer}
    >
      <canvas ref={canvasRef} width={width} height={canvasHeight} />
    </div>
  )
}
