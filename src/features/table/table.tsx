import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Application, Sprite, Texture } from 'pixi.js'
import { sub, norm, type Id } from '@/physics/model'
import { clock } from '@/domain/playback'
import { adjustZone, placeZone, edit, useLab, setGuess, finish } from '@/state/lab-store'
import { getLocale, subscribeLocale } from '@/shared/i18n'
import { tableArt, ballArt, project, surface, rim, top, width, height, unproject } from './art'
import { draw } from './draw'

/** Pixi composites static felt, a dynamic annotation layer and the two balls. */
async function mount(host: HTMLDivElement, full: boolean, signal: AbortSignal) {
  const app = new Application()
  await app.init({
    width,
    height: height(full),
    preference: 'canvas',
    backgroundAlpha: 0,
    autoStart: false,
  })
  if (signal.aborted) {
    app.destroy()
    return
  }
  host.append(app.canvas)
  function sprite(canvas: HTMLCanvasElement) {
    const s = new Sprite(Texture.from(canvas))
    app.stage.addChild(s)
    return s
  }
  sprite(tableArt())
  const overlay = surface(width, height(full))
  const ink = sprite(overlay),
    c = overlay.getContext('2d')!
  const balls = { cue: sprite(ballArt(false)), object: sprite(ballArt(true)) }
  for (const b of Object.values(balls)) {
    b.anchor.set(0.5)
    b.scale.set(0.5)
  }
  let dirty = true,
    last = performance.now(),
    id = 0
  function render() {
    const now = performance.now(),
      dt = Math.min((now - last) / 1000, 0.08)
    last = now
    if (useLab.getState().phase === 'playing' && clock.tick(dt)) finish()
    if (dirty) {
      const frame = draw(c, useLab.getState(), clock.time, getLocale())
      ink.texture.source.update()
      for (const key of ['cue', 'object'] as const) {
        const p = project(frame[key].p)
        balls[key].position.set(p.x, p.y)
        balls[key].visible = !frame[key].gone
      }
      app.render()
      dirty = false
    }
    id = useLab.getState().phase === 'playing' ? requestAnimationFrame(render) : 0
  }
  function invalidate() {
    dirty = true
    if (!id) {
      last = performance.now()
      id = requestAnimationFrame(render)
    }
  }
  const unsubscribeLocale = subscribeLocale(invalidate)
  const unsubscribe = useLab.subscribe(invalidate)
  clock.listeners.add(invalidate)
  render()
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(id)
    unsubscribeLocale()
    unsubscribe()
    clock.listeners.delete(invalidate)
    app.destroy(true, { children: true, texture: true, textureSource: true })
  })
}
export function Table() {
  const { t } = useTranslation('table')
  const ref = useRef<HTMLDivElement>(null)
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
  useEffect(() => {
    const controller = new AbortController()
    void mount(ref.current!, full, controller.signal)
    return () => controller.abort()
  }, [full])
  function drag(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) * width) / box.width
    const y = ((e.clientY - box.top) * width) / box.width
    const { setup, phase } = useLab.getState()
    if (phase !== 'ready') return
    if (setup) {
      const point = unproject(x, y),
        cue = sub(point, setup.cue),
        object = sub(point, setup.object)
      if (e.type === 'pointerdown') {
        const nearest = norm(cue) < norm(object) ? 'cue' : 'object'
        // Resolve overlapping touch areas by distance. Explicit placement can
        // also reach targets hidden directly under a ball.
        const ballDistance = Math.min(norm(cue), norm(object))
        const key = ballDistance < Math.max(0.05, 28 / box.width) ? nearest : 'angle'
        const grabTarget =
          target &&
          (placing || norm(sub(point, target.center)) < Math.min(ballDistance, 26 / box.width))
        gesture.current = { key: grabTarget ? 'zone' : key, started: false }
        e.currentTarget.setPointerCapture(e.pointerId)
        if (gesture.current.key !== 'angle') return
      }
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
      const g = gesture.current
      if (g.key === 'zone') {
        // On bare cloth finish a one-tap placement only after finger lift.
        if (placing && e.type !== 'pointerup') return
        if (e.type !== 'pointerup' || g.started || placing) {
          adjustZone(point, undefined, !g.started)
          g.started = true
        }
        if (e.type === 'pointerup') placeZone(false)
        return
      }
      // Keep vertical page scrolling available on bare cloth. A tap sets aim.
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
      style={{ aspectRatio: width / height(full) }}
      ref={ref}
      role="img"
      aria-label={
        debug ? t('debugCanvas') : side ? t('longCanvas') : full ? t('freeCanvas') : t('canvas')
      }
      onPointerDown={drag}
      onPointerMove={drag}
      onPointerUp={drag}
    >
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
