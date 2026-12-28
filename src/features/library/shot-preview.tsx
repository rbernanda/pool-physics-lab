import { L, W } from '@/physics/model'
import type { SavedShot } from './library'

export function ShotPreview({ entry }: { entry: SavedShot }) {
  const {
    setup: { cue, object, angle },
    zone,
  } = entry
  return (
    <svg className="shot-preview" viewBox={`0 0 ${W} ${L}`} aria-hidden="true">
      <g transform={`translate(0 ${L}) scale(1 -1)`}>
        {[0, L / 2, L].map((y) => (
          <g key={y} fill="#101215">
            <circle cx={0} cy={y} r={0.09} />
            <circle cx={W} cy={y} r={0.09} />
          </g>
        ))}
        {zone && (
          <circle
            cx={zone.center.x}
            cy={zone.center.y}
            r={zone.radius}
            fill="#bdf75d44"
            stroke="var(--green)"
            strokeWidth={0.025}
          />
        )}
        <line
          x1={cue.x}
          y1={cue.y}
          x2={cue.x + Math.sin(angle) * 0.65}
          y2={cue.y + Math.cos(angle) * 0.65}
          stroke="white"
          strokeWidth={0.023}
          strokeDasharray="0.07 0.04"
        />
        <circle cx={object.x} cy={object.y} r={0.068} fill="#ffc852" />
        <circle cx={cue.x} cy={cue.y} r={0.068} fill="white" />
      </g>
    </svg>
  )
}
