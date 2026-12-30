import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { Deflection } from '@/physics/deflection'

const reach = 2
const pixelsPerMeter = 150
const center = 188
const bottom = 332
const y = (m: number) => bottom - m * pixelsPerMeter
const ticks = [-2, -1, 0, 1, 2]
const grid = [0, 1, 2, 3, 4, 5, 6, 7, 8]
const limit = (shot: Deflection) => Math.min(reach, shot.stop.y)
export const minCm = 20,
  maxCm = 100 * reach,
  stepCm = 5

type Props = {
  shot: Deflection
  reference?: Deflection
  distance: number
  zoom: boolean
  onDistance: (m: number) => void
}

export function Plot({ shot, reference, distance, zoom, onDistance }: Props) {
  const { t } = useTranslation('deflection')
  const active = useRef<{ id: number; transform: DOMMatrix } | null>(null)
  const x = (m: number) => center + pixelsPerMeter * m * (zoom ? 5 : 1)
  function path(solution: Deflection) {
    const end = limit(solution)
    // Sample the curved segment by forward distance, then draw the straight rolling leg.
    const slide = Math.min(end, solution.roll.y)
    const points = []
    for (let i = 0; i < 64; i++) {
      const d = (slide * i) / 64
      points.push(x(solution.at(d)!.x) + ',' + y(d))
    }
    if (slide < end) points.push(x(solution.roll.x) + ',' + y(slide))
    points.push(x(solution.at(end)!.x) + ',' + y(end))
    return points.join(' ')
  }
  function move(event: React.PointerEvent<SVGSVGElement>) {
    if (active.current?.id !== event.pointerId) return
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(active.current.transform)
    const cm = (100 * (bottom - p.y)) / pixelsPerMeter
    onDistance(Math.min(maxCm, Math.max(minCm, Math.round(cm / stepCm) * stepCm)) / 100)
  }
  const line = y(distance)
  const read = shot.at(distance)
  const prior = reference?.at(distance)
  const end = limit(shot)
  return (
    <svg
      className="curve-plot"
      viewBox="0 0 376 358"
      role="img"
      aria-label={t('graph')}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return
        // Keep a drag anchored even if feedback changes the layout.
        const matrix = e.currentTarget.getScreenCTM()
        if (!matrix) return
        active.current = { id: e.pointerId, transform: matrix.inverse() }
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onLostPointerCapture={() => (active.current = null)}
    >
      <defs>
        <linearGradient id="curve-felt" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#0b4c42" />
          <stop offset="1" stopColor="#083630" />
        </linearGradient>
        <radialGradient id="curve-ball" cx=".3" cy=".28" r=".8">
          <stop stopColor="#fff" />
          <stop offset=".65" stopColor="#e9f1f4" />
          <stop offset="1" stopColor="#849fa8" />
        </radialGradient>
      </defs>
      <rect x="38" y="32" width="300" height="300" rx="6" fill="url(#curve-felt)" />
      <g stroke="#bbfbe5" strokeOpacity=".16" strokeWidth="1">
        {grid.map((i) => (
          <path key={i} d={`M38 ${32 + i * 37.5}h300 M${38 + i * 37.5} 32v300`} />
        ))}
      </g>
      <g className="curve-ticks" textAnchor="middle">
        {ticks.map((tick) => (
          <text key={tick} x={center + tick * 75} y="20">
            {tick > 0 ? '+' : ''}
            {tick * (zoom ? 10 : 50)}
          </text>
        ))}
        {grid
          .filter((i) => i % 2 === 0)
          .map((i) => (
            <text key={i} x="30" y={bottom - i * 37.5 + 4} textAnchor="end">
              {25 * i}
            </text>
          ))}
      </g>
      <path
        d={`M${center} ${bottom}V32`}
        stroke="#d5e6ed"
        strokeWidth="1.8"
        strokeDasharray="2 5"
      />
      {reference && (
        <polyline
          points={path(reference)}
          fill="none"
          stroke="#64eaff"
          strokeWidth="6"
          strokeDasharray="11 4 3 4"
        />
      )}
      <line
        x1={center}
        y1={bottom}
        x2={x(shot.at(end)!.straight)}
        y2={y(end)}
        stroke="#ffd162"
        strokeWidth="2.2"
        strokeDasharray="7 5"
      />
      <polyline
        points={path(shot)}
        fill="none"
        stroke="#bdf75d"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {shot.roll.y <= reach && (
        <path
          transform={`translate(${x(shot.roll.x)} ${y(shot.roll.y)})`}
          d="M0 -5L5 0L0 5L-5 0Z"
          stroke="#092f23"
          strokeWidth="1.5"
          fill="#bdf75d"
        />
      )}
      {shot.stop.y < reach && (
        <g transform={`translate(${x(shot.stop.x)} ${y(shot.stop.y)})`}>
          <rect x="-5" y="-5" width="10" height="10" fill="#ffba8e" stroke="#161a17" />
          <text
            x={shot.stop.x > 0 ? -10 : 10}
            textAnchor={shot.stop.x > 0 ? 'end' : 'start'}
            y="4"
            fill="#ffcfb1"
            className="curve-ticks"
          >
            {t('stop')}
          </text>
        </g>
      )}
      <path d={`M38 ${line}h318`} stroke={read ? '#f7ffff' : '#ffb799'} strokeOpacity=".7" />
      <g transform={`translate(361 ${line})`}>
        <rect
          x="-5"
          y="-14"
          width="19"
          height="28"
          rx="6"
          fill="#f0f6f5"
          stroke="#4d5c55"
          strokeWidth="1.2"
        />
        <path d="M0 -2h9M0 2h9" stroke="#162220" strokeWidth="1.6" />
      </g>
      {prior && (
        <rect
          x={x(prior.x) - 6}
          y={line - 6}
          width="12"
          height="12"
          fill="#0b4c42"
          stroke="#64eaff"
          strokeWidth="2"
        />
      )}
      {read && (
        <>
          <line
            x1={x(read.straight)}
            x2={x(read.x)}
            y1={line}
            y2={line}
            stroke="#f7ffff"
            strokeWidth="2.5"
          />
          <circle
            cx={x(read.straight)}
            cy={line}
            r="5"
            fill="#ffd162"
            stroke="#102c23"
            strokeWidth="1.5"
          />
          <circle
            cx={x(read.x)}
            cy={line}
            r="5.5"
            fill="#bdf75d"
            stroke="#102c23"
            strokeWidth="1.5"
          />
        </>
      )}
      <circle cx={center + 1} cy={bottom + 2} r="10" fill="#051d1990" />
      <circle cx={center} cy={bottom} r="9" fill="url(#curve-ball)" />
    </svg>
  )
}
