import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { RotateCcw, Undo2 } from 'lucide-react'
import type { Drill } from '@/domain/practice'
import { realTableFromGuided, realTableFromPractice } from '@/domain/real-table-card'
import { validationMessage } from '@/domain/scoring'
import { spinName } from '@/shared/format'
import { useLocale } from '@/shared/i18n'
import { useLab, undo, selectDrill, play } from '@/state/lab-store'
import { ZoneControls } from '@/features/zone/zone-panel'
import { Timeline } from '@/features/playback/timeline'
import { ShotLibrary } from '@/features/library/shot-library'
import { GhostGuide, GhostToggle } from '@/features/ghost/ghost-guide'
import { RealTableDialog } from '@/features/table/real-table-dialog'
import { PracticeResult } from './practice-result'
import { ShotControls } from './shot-controls'
import './practice.css'

const drillIds: readonly Drill[] = ['cut', 'draw', 'stop', 'follow', 'far']

function StrikeMark() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="10" cy="10" r="2.2" fill="currentColor" />
    </svg>
  )
}

export function Practice() {
  const { t } = useTranslation('practice')
  const locale = useLocale()
  const {
    drill,
    setup,
    layout,
    phase,
    canUndo,
    hasBaseline,
    revealed,
    side,
    error,
    hasZone,
    hasGuide,
  } = useLab(
    useShallow((s) => ({
      drill: s.drill,
      setup: s.setup,
      layout: s.layout,
      phase: s.phase,
      canUndo: s.history.length > 0,
      hasBaseline: !!s.baseline,
      revealed: s.revealed,
      side: s.layout.side,
      error: s.error,
      hasZone: !!s.zone,
      hasGuide: !!s.guide,
    })),
  )
  const spin = spinName(side, locale)
  const aimHint = hasGuide ? t('ghostHint') : t('aimHelp')
  const guidedHint = t('guidedHint', { spin })
  const ready = phase === 'ready'
  const realTableData = setup ? realTableFromPractice(setup) : realTableFromGuided(layout)

  return (
    <>
      <div className="intro">
        <div className="spread">
          <h1 className="practice-heading">{t('title')}</h1>
          <div className="row practice-actions">
            {setup && ready && (
              <button
                type="button"
                aria-label={t('undo')}
                title={t('undo')}
                disabled={!canUndo}
                onClick={undo}
              >
                <Undo2 aria-hidden="true" />
              </button>
            )}
            <button type="button" aria-label={t('reset')} onClick={() => selectDrill(drill!)}>
              <RotateCcw aria-hidden="true" />
              {t('reset')}
            </button>
          </div>
        </div>
        <div className="drill-bar">
          <select
            aria-label={t('choose')}
            value={drill}
            onChange={(e) => selectDrill(e.target.value as Drill)}
          >
            {drillIds.map((key) => (
              <option value={key} key={key}>
                {t(`drills.${key}`)}
              </option>
            ))}
          </select>
          {setup && <GhostToggle />}
        </div>
        {(!hasZone || !ready) && <p>{!setup ? guidedHint : ready ? aimHint : t('inspectHelp')}</p>}
      </div>
      <div className="controls">
        {setup && <GhostGuide />}
        {error && <p role="alert">{validationMessage(error, locale)}</p>}
        {ready ? (
          <>
            {hasBaseline && <p className="baseline-banner">{t('baselineSaved')}</p>}
            <button type="button" className="primary" disabled={!!error} onClick={play}>
              <StrikeMark />
              {t('shoot')}
            </button>
            {setup && <ShotControls setup={setup} />}
            {setup && <ZoneControls />}
          </>
        ) : (
          <>
            {revealed && <PracticeResult />}
            <Timeline />
          </>
        )}
        <section className="lab-deck" aria-label={t('tools')}>
          <p className="lab-deck-label">
            <span aria-hidden="true">◆</span>
            {t('tools')}
          </p>
          <div className="lab-grid">
            <ShotLibrary />
            <RealTableDialog data={realTableData} variant="launcher" />
          </div>
        </section>
      </div>
    </>
  )
}
