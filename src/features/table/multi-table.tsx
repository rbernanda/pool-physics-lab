import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { sub } from '@/physics/model'
import { clock } from '@/domain/playback'
import { setupModel } from '@/domain/multi-setup'
import { aimWindowForStep } from '@/domain/curriculum'
import { activeStep } from '@/state/curriculum-session'
import { editCurriculumShot, finish, setCurriculumPrediction, useLab } from '@/state/lab-store'
import { subscribeLocale } from '@/shared/i18n'
import { getTheme, subscribeTheme } from '@/shared/theme'
import { height, surface, tableArt, width } from './art'
import { ballDisplaySizeFor, multiBallArt, projectFor, unprojectFor } from './multi-art'
import { drawMulti } from './multi-draw'
import './table.css'

export function MultiTable() {
  const { t } = useTranslation('table')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const debug = useLab((s) => !!s.debug)
  const isPredictCloth = useLab((s) => s.curriculumSession?.drill.kind === 'predict-cloth')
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
        const felt = tableArt(getTheme())
        ctx!.clearRect(0, 0, width, canvasHeight)
        ctx!.drawImage(felt, 0, 0)
        if (session) {
          const m = setupModel(session.currentSetup)
          const frame = drawMulti(overlayCtx, state, clock.time)
          ctx!.drawImage(overlay, 0, 0)
          if (frame) {
            const size = ballDisplaySizeFor(m)
            const half = size / 2
            const specById = new Map(session.currentSetup.balls.map((spec) => [spec.id, spec]))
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
    const { phase, curriculumSession, debug: isDebug } = useLab.getState()
    if (phase !== 'ready' || !curriculumSession || isDebug) return

    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) * width) / box.width
    const y = ((e.clientY - box.top) * width) / box.width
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
      let angleDeg = (Math.atan2(delta.x, delta.y) * 180) / Math.PI
      if (step.aimMode === 'manual') {
        const win = aimWindowForStep(step, curriculumSession.currentSetup)
        angleDeg = Math.max(win.minDeg, Math.min(win.maxDeg, angleDeg))
      }
      editCurriculumShot({ angle: (angleDeg * Math.PI) / 180 })
    }
  }

  return (
    <div
      className="table full"
      style={{ aspectRatio: width / canvasHeight }}
      role="img"
      aria-label={
        debug ? t('debugCanvas') : isPredictCloth ? t('predictClothCanvas') : t('curriculumCanvas')
      }
      onPointerDown={handlePointer}
      onPointerMove={handlePointer}
      onPointerUp={handlePointer}
      onPointerCancel={handlePointer}
    >
      <canvas ref={canvasRef} width={width} height={canvasHeight} />
    </div>
  )
}
