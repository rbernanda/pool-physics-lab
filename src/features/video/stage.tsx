import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { L, W, vec, type Point, type Result } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { videoCenter, type Mark } from './analysis'
import { cutTime, segments } from './frames'
import type { Projection } from './projection'
import type { Transport } from './transport'

export const steps = ['calibrate', 'predict', 'track', 'results'] as const
export type Step = (typeof steps)[number]
type Props = {
  player: Transport
  phase: Step
  projection?: Projection
  corners: Point[]
  check: Point[]
  alignment?: Setup
  prediction: Point[]
  marks: Mark[]
  shot?: Result
  start: number
  onPoint?: (p: Point) => void
}
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const observed = '#66edff',
  model = '#c0ff62',
  drawn = '#ffd368'

// The video and annotation layer always share the same uncropped rectangle.
// Pointer locations stay normalized across rotations and responsive resizes.
export function Stage({
  player,
  phase,
  projection,
  corners,
  check,
  alignment,
  prediction,
  marks,
  shot,
  start,
  onPoint,
}: Props) {
  const { t } = useTranslation('video')
  const [cursor, setCursor] = useState<Point>()
  const active = useRef<number | null>(null)
  const last = useRef(vec(0.5, 0.5))
  const w = 500 * Math.max(1, player.ratio),
    h = w / player.ratio
  const screen = (p: Point) => vec(p.x * w, p.y * h)
  const project = (p: Point) => projection?.toImage(p)
  const time = player.frame / player.fps
  const end = cutTime(marks)
  const canCompare = time >= start && time < end
  const current =
    shot && !player.playing && !player.seeking && canCompare
      ? videoCenter(shot, time - start)
      : undefined
  function place(event: PointerEvent<SVGSVGElement>, end = false) {
    if (active.current !== event.pointerId || !onPoint) return
    const rect = event.currentTarget.getBoundingClientRect()
    const image = vec(
      clamp((event.clientX - rect.left) / rect.width),
      clamp((event.clientY - rect.top) / rect.height),
    )
    last.current = image
    setCursor(end ? undefined : image)
    if (phase === 'predict' || end) onPoint(image)
    if (end) active.current = null
  }
  function keys(e: KeyboardEvent) {
    if (!onPoint) return
    const p = last.current
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
    if (dx || dy) {
      e.preventDefault()
      const stride = e.shiftKey ? 20 : 1
      last.current = vec(clamp(p.x + (dx * stride) / w), clamp(p.y + (dy * stride) / h))
      setCursor(last.current)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onPoint(p)
      setCursor(undefined)
    }
  }
  function dot(image: Point | undefined, color: string, r = 6) {
    if (!image) return null
    const p = screen(image)
    return <circle cx={p.x} cy={p.y} r={r} fill="none" stroke={color} strokeWidth="3" />
  }
  function points(images: Point[]) {
    return images.map((p) => p.x * w + ',' + p.y * h).join(' ')
  }
  const path = (world: Point[]) => points(world.flatMap((p) => project(p) ?? []))
  const projected = [vec(), vec(W, 0), vec(W, L), vec(0, L)]
  return (
    <div
      className="clip-stage"
      style={{
        aspectRatio: player.ratio,
        width: 'min(100%, calc(var(--video-height) * ' + player.ratio + '))',
      }}
    >
      <video
        {...player.media}
        playsInline
        muted
        preload="auto"
        disablePictureInPicture
        aria-hidden="true"
      />
      {player.ready && (
        <svg
          className="clip-overlay"
          role="group"
          aria-label={t('scene')}
          viewBox={`0 0 ${w} ${h}`}
          tabIndex={onPoint ? 0 : -1}
          aria-disabled={!onPoint}
          onPointerDown={(event) => {
            if (!onPoint || event.button !== 0 || !event.isPrimary) return
            active.current = event.pointerId
            event.currentTarget.setPointerCapture(event.pointerId)
            place(event)
          }}
          onPointerMove={(placeEvent) => place(placeEvent)}
          onPointerUp={(event) => place(event, true)}
          onLostPointerCapture={() => {
            active.current = null
            setCursor(undefined)
          }}
          onKeyDown={keys}
          onBlur={() => setCursor(undefined)}
        >
          {phase === 'calibrate' && (
            <>
              {projection ? (
                <polygon points={path(projected)} stroke={model} fill="none" strokeWidth="2.5" />
              ) : (
                <polyline points={points(corners)} stroke={drawn} fill="none" strokeWidth="2.5" />
              )}
              {corners.map((p, i) => (
                <g key={i} transform={`translate(${p.x * w} ${p.y * h})`}>
                  <circle
                    r="14"
                    fill="#10161ccc"
                    stroke={projection ? model : drawn}
                    strokeWidth="2.5"
                  />
                  <text fill="white" textAnchor="middle" dy="6" fontSize="18" fontWeight="bold">
                    {i + 1}
                  </text>
                </g>
              ))}
              <polyline points={path(check)} stroke={observed} fill="none" strokeWidth="3" />
              {check.map((p, i) => (
                <g key={i}>{dot(project(p), observed)}</g>
              ))}
              {alignment && (
                <>
                  {dot(project(alignment.cue), 'white', 12)}
                  {dot(project(alignment.object), drawn, 12)}
                </>
              )}
            </>
          )}
          {(phase === 'predict' || (shot && canCompare)) && prediction.length > 0 && (
            <>
              <polyline
                className="video-drawing"
                stroke={drawn}
                fill="none"
                strokeWidth="4"
                strokeDasharray="11 6"
                points={path(prediction)}
              />
              {dot(project(prediction[0]), drawn)}
              {dot(project(prediction[prediction.length - 1]), drawn)}
            </>
          )}
          {shot && canCompare && (
            <>
              <polyline
                className="video-model"
                stroke={model}
                strokeWidth="4"
                fill="none"
                points={path(
                  shot.frames
                    .filter(
                      (f) =>
                        !f.cue.gone &&
                        f.time + start < end &&
                        f.time + start <= player.last / player.fps,
                    )
                    .map((f) => f.cue.p),
                )}
              />
              {current && dot(project(current), model, 11)}
            </>
          )}
          {canCompare && (phase === 'track' || phase === 'results') && (
            <>
              {segments(marks).map((ps, i) => (
                <polyline
                  key={i}
                  stroke={observed}
                  strokeWidth="3.5"
                  strokeDasharray="3 4"
                  fill="none"
                  points={path(ps)}
                />
              ))}
              {marks.map(
                (mark) =>
                  'position' in mark &&
                  mark.time < end && (
                    <g key={mark.time}>
                      {dot(project(mark.position), observed, mark.time === time ? 9 : 5)}
                      {current && mark.time === time && (
                        <polyline
                          stroke="white"
                          fill="none"
                          strokeWidth="2"
                          points={path([current, mark.position])}
                        />
                      )}
                    </g>
                  ),
              )}
            </>
          )}
          {cursor && onPoint && (
            <g transform={`translate(${cursor.x * w} ${cursor.y * h})`}>
              <path d="M-28 0H28 M0 -28V28" stroke="#091519" strokeWidth="5" />
              <path d="M-28 0H28 M0 -28V28" stroke="white" strokeWidth="2" />
            </g>
          )}
        </svg>
      )}
    </div>
  )
}
