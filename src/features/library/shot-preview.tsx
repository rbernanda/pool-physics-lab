import { L, W } from '@/physics/model'
import { setupModel } from '@/domain/multi-setup'
import type { SavedShot } from './library'

const targetColors: Record<number, string> = {
  1: '#ffc852',
  2: '#3c83eb',
  3: '#eb4b3d',
  4: '#844bd6',
  5: '#f58129',
  6: '#2aa866',
  7: '#a33243',
  8: '#32383e',
  9: '#ffc852',
}

export function ShotPreview({ entry }: { entry: SavedShot }) {
  if (entry.kind === 'planar-2') {
    const m = setupModel(entry.setup)
    const w = m.tableWidth
    const l = m.tableLength
    const cue = entry.setup.balls.find((b) => b.role === 'cue')
    const { angle } = entry.shot
    const ballR = 0.068 * (w / W)

    return (
      <svg className="shot-preview" viewBox={`0 0 ${w} ${l}`} aria-hidden="true">
        <g transform={`translate(0 ${l}) scale(1 -1)`}>
          {[0, l / 2, l].map((y) => (
            <g key={y} fill="#101215">
              <circle cx={0} cy={y} r={0.09 * (w / W)} />
              <circle cx={w} cy={y} r={0.09 * (w / W)} />
            </g>
          ))}
          {entry.zone && (
            <circle
              cx={entry.zone.center.x}
              cy={entry.zone.center.y}
              r={entry.zone.radius}
              fill="#bdf75d44"
              stroke="var(--green)"
              strokeWidth={0.025 * (w / W)}
            />
          )}
          {cue && (
            <line
              x1={cue.p.x}
              y1={cue.p.y}
              x2={cue.p.x + Math.sin(angle) * 0.65 * (w / W)}
              y2={cue.p.y + Math.cos(angle) * 0.65 * (w / W)}
              stroke="white"
              strokeWidth={0.023 * (w / W)}
              strokeDasharray={`${0.07 * (w / W)} ${0.04 * (w / W)}`}
            />
          )}
          {entry.setup.balls.map((b) => {
            if (b.role === 'cue') return null
            const fill =
              b.role === 'blocker' ? '#4b5257' : (targetColors[b.number ?? 1] ?? '#ffc852')
            return (
              <circle
                key={b.id}
                cx={b.p.x}
                cy={b.p.y}
                r={ballR}
                fill={fill}
                stroke={b.role === 'blocker' ? '#9aa4a9' : undefined}
                strokeWidth={b.role === 'blocker' ? 0.014 * (w / W) : undefined}
              />
            )
          })}
          {cue && <circle cx={cue.p.x} cy={cue.p.y} r={ballR} fill="white" />}
        </g>
      </svg>
    )
  }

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
