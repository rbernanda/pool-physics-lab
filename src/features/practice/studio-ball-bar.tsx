import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CirclePlus,
  ShieldPlus,
  Trash2,
} from 'lucide-react'
import { add, vec, type Point } from '@/physics/model'
import type { BallId } from '@/physics/multi-model'
import { MAX_STUDIO_BALLS } from '@/domain/studio'
import { arrowSteps } from '@/shared/keyboard'
import {
  addStudioBallAction,
  edit,
  editMultiStudio,
  removeStudioBallAction,
  selectStudioBall,
  useLab,
} from '@/state/lab-store'

type BallChip = { id: BallId; role: 'cue' | 'target' | 'blocker'; number?: number; p: Point }

export function StudioBallBar() {
  const { t } = useTranslation('practice')
  const { setup, multiStudio, selectedBallId } = useLab(
    useShallow((s) => ({
      setup: s.setup,
      multiStudio: s.multiStudio,
      selectedBallId: s.selectedBallId,
    })),
  )

  const balls: BallChip[] = multiStudio
    ? multiStudio.setup.balls
    : setup
      ? [
          { id: 'cue', role: 'cue', p: setup.cue },
          { id: '1', role: 'target', number: 1, p: setup.object },
        ]
      : []

  if (balls.length === 0) return null

  const active = balls.find((b) => b.id === selectedBallId) ?? balls[0]
  const atLimit = balls.length >= MAX_STUDIO_BALLS

  function chipLabel(b: BallChip) {
    if (b.role === 'cue') return t('cue')
    if (b.role === 'blocker') return t('blockerLabel', { id: b.id.replace(/^b/, '') })
    return t('ballNumber', { number: b.number ?? b.id })
  }

  function nudgeBy(dir: Point, fine = false) {
    const step = fine ? 0.001 : 0.01
    const nextPos = add(active.p, dir, step)
    if (multiStudio) {
      editMultiStudio({ move: { id: active.id, p: nextPos } })
    } else if (setup) {
      edit({ [active.id === 'cue' ? 'cue' : 'object']: nextPos })
    }
  }

  function onChipKeyDown(e: React.KeyboardEvent) {
    const dir = arrowSteps[e.key]
    if (!dir) return
    e.preventDefault()
    nudgeBy(dir, e.shiftKey)
  }

  return (
    <section className="panel studio-ball-bar" aria-label={t('ballManager')}>
      <div className="spread">
        <b>{t('ballManager')}</b>
        <span className="ball-count">
          {balls.length} / {MAX_STUDIO_BALLS}
        </span>
      </div>

      <div className="row ball-add-row">
        <button type="button" disabled={atLimit} onClick={() => addStudioBallAction('target')}>
          <CirclePlus aria-hidden="true" />
          {t('addTarget')}
        </button>
        <button type="button" disabled={atLimit} onClick={() => addStudioBallAction('blocker')}>
          <ShieldPlus aria-hidden="true" />
          {t('addBlocker')}
        </button>
      </div>

      <div className="ball-chip-list" role="group" aria-label={t('selectBall')}>
        {balls.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`ball-chip ${b.role}`}
            aria-pressed={active.id === b.id}
            onClick={() => selectStudioBall(b.id)}
            onKeyDown={onChipKeyDown}
          >
            <i className={`chip-dot ${b.role}`} aria-hidden="true" />
            {chipLabel(b)}
          </button>
        ))}
      </div>

      <div className="ball-nudge-row">
        <div className="nudge-group" role="group" aria-label={t('nudgeBall')}>
          <button
            type="button"
            aria-label={t('nudgeLeft')}
            onClick={(e) => nudgeBy(vec(-1, 0), e.shiftKey)}
          >
            <ArrowLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t('nudgeUp')}
            onClick={(e) => nudgeBy(vec(0, 1), e.shiftKey)}
          >
            <ArrowUp aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t('nudgeDown')}
            onClick={(e) => nudgeBy(vec(0, -1), e.shiftKey)}
          >
            <ArrowDown aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={t('nudgeRight')}
            onClick={(e) => nudgeBy(vec(1, 0), e.shiftKey)}
          >
            <ArrowRight aria-hidden="true" />
          </button>
        </div>

        {active.id !== 'cue' && (
          <button
            type="button"
            className="remove-ball-btn"
            onClick={() => removeStudioBallAction(active.id)}
          >
            <Trash2 aria-hidden="true" />
            {t('removeBall')}
          </button>
        )}
      </div>

      <small className="ball-bar-hint">{t('moveBallHelp')}</small>
    </section>
  )
}
