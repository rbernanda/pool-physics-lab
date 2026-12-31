import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { sub, norm, type Id } from '@/physics/model'
import { clock } from '@/domain/playback'
import {
  adjustZone,
  placeZone,
  edit,
  useLab,
  setGuess,
  finish,
  selectStudioBall,
} from '@/state/lab-store'
import { getLocale, subscribeLocale } from '@/shared/i18n'
import { getTheme, subscribeTheme } from '@/shared/theme'
import { tableArt, ballArt, project, surface, rim, top, width, height, unproject } from './art'
import { draw } from './draw'
import './table.css'

const ballDisplaySize = 64
const ballHalf = ballDisplaySize / 2

export function Table() {
  const { t } = useTranslation('table')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const debug = useLab((s) => !!s.debug)
  const editable = useLab((s) => (s.phase === 'ready' ? s.setup : undefined))
  const side = useLab((s) =>
    !s.drill && !s.debug && s.layout.railCount === 3
      ? s.layout.mirror
        ? 'right'
        : 'left'
      : undefined,
  )
  const full = useLab((s) => !!s.setup) || !!side || debug
  const target = useLab((s) => (s.phase === 'ready' ? s.zone : undefined))
  const placing = useLab((s) => s.placing)
  const gesture = useRef<{ key: Id | 'angle' | 'zone'; started: boolean }>({
    key: 'angle',
    started: false,
  })
  const canvasHeight = height(full)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const overlay = surface(width, canvasHeight)
    const overlayCtx = overlay.getContext('2d')!
    const balls = { cue: ballArt(false), object: ballArt(true) }

    let dirty = true
    let last = performance.now()
    let rafId = 0

    function render() {
      const now = performance.now()
      const dt = Math.min((now - last) / 1000, 0.08)
      last = now
      if (useLab.getState().phase === 'playing' && clock.tick(dt)) finish()
      if (dirty) {
        const felt = tableArt(getTheme())
        const frame = draw(overlayCtx, useLab.getState(), clock.time, getLocale())
        ctx!.clearRect(0, 0, width, canvasHeight)
        ctx!.drawImage(felt, 0, 0)
        ctx!.drawImage(overlay, 0, 0)
        for (const key of ['cue', 'object'] as const) {
          if (frame[key].gone) continue
          const p = project(frame[key].p)
          ctx!.drawImage(
            balls[key],
            p.x - ballHalf,
            p.y - ballHalf,
            ballDisplaySize,
            ballDisplaySize,
          )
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

  function drag(e: React.PointerEvent<HTMLDivElement>) {
    if (e.type === 'pointercancel') {
      if (e.currentTarget.hasPointerCapture(e.pointerId))
        e.currentTarget.releasePointerCapture(e.pointerId)
      return
    }
    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) * width) / box.width
    const y = ((e.clientY - box.top) * width) / box.width
    const { setup, phase, studioMode } = useLab.getState()
    if (phase !== 'ready') return
    if (setup) {
      const point = unproject(x, y),
        cue = sub(point, setup.cue),
        object = sub(point, setup.object)
      if (e.type === 'pointerdown') {
        let key: Id | 'angle' | 'zone' = 'angle'
        if (placing || studioMode === 'target') {
          key = target ? 'zone' : 'angle'
        } else if (studioMode === 'move') {
          const nearest = norm(cue) < norm(object) ? 'cue' : 'object'
          const ballDistance = Math.min(norm(cue), norm(object))
          if (ballDistance < Math.max(0.08, 36 / box.width)) {
            key = nearest
            selectStudioBall(nearest === 'cue' ? 'cue' : '1')
          } else {
            return
          }
        } else {
          // Aim mode: never accidentally drag balls when tapping near them
          key = 'angle'
        }
        gesture.current = { key, started: false }
        e.currentTarget.setPointerCapture(e.pointerId)
        if (gesture.current.key !== 'angle') return
      }
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const g = gesture.current
      if (g.key === 'zone') {
        if (placing && e.type !== 'pointerup') return
        if (e.type !== 'pointerup' || g.started || placing) {
          adjustZone(point, undefined, !g.started)
          g.started = true
        }
        if (e.type === 'pointerup') placeZone(false)
        return
      }
      if (g.key === 'angle' && e.pointerType === 'touch' && e.type !== 'pointerup') return
      if (e.type === 'pointerup' && g.key !== 'angle') return
      if (
        edit(
          g.key === 'angle' ? { angle: Math.atan2(cue.x, cue.y) } : { [g.key]: point },
          !g.started,
        )
      )
        g.started = true
      return
    }
    if (side) {
      if (e.type === 'pointerdown') {
        if ((side === 'left' ? x : width - x) > 165) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
      }
      if (e.currentTarget.hasPointerCapture(e.pointerId)) setGuess((y - top) / 250)
      return
    }
    if (e.type === 'pointerdown') {
      if (y > top + 90 || useLab.getState().phase !== 'ready') return
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) setGuess((x - rim) / 250)
  }

  return (
    <div
      className={side ? 'table full multi-table' : full ? 'table full' : 'table'}
      style={{ aspectRatio: width / canvasHeight }}
      role="img"
      aria-label={
        debug ? t('debugCanvas') : side ? t('longCanvas') : full ? t('freeCanvas') : t('canvas')
      }
      onPointerDown={drag}
      onPointerMove={drag}
      onPointerUp={drag}
      onPointerCancel={drag}
    >
      <canvas ref={canvasRef} width={width} height={canvasHeight} />
      {side && (
        <div className={'side-ruler ' + side} aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} style={{ top: (100 * (top + 250 * i)) / height(true) + '%' }}>
              {i}
            </span>
          ))}
        </div>
      )}
      {target && (
        <span
          className="drag-zone"
          style={{
            left: (project(target.center).x / width) * 100 + '%',
            top: (project(target.center).y / height(true)) * 100 + '%',
          }}
        />
      )}
      {editable &&
        [editable.cue, editable.object].map((v, i) => {
          const p = project(v)
          return (
            <span
              className="drag-zone"
              key={i}
              style={{ left: (p.x / width) * 100 + '%', top: (p.y / height(true)) * 100 + '%' }}
            />
          )
        })}
    </div>
  )
}
