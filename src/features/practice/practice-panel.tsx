import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { RotateCcw, Undo2, X } from 'lucide-react'
import type { Drill } from '@/domain/practice'
import {
  realTableFromGuided,
  realTableFromMulti,
  realTableFromPractice,
} from '@/domain/real-table-card'
import { validationMessage } from '@/domain/scoring'
import { spinName } from '@/shared/format'
import { useLocale } from '@/shared/i18n'
import {
  clearStudioRouteA,
  play,
  resetStudioLayout,
  selectDrill,
  undo,
  useLab,
} from '@/state/lab-store'
import { ZoneControls } from '@/features/zone/zone-panel'
import { Timeline } from '@/features/playback/timeline'
import { ShotLibrary } from '@/features/library/shot-library'
import { DiamondToggle, GhostGuide, GhostToggle } from '@/features/ghost/ghost-guide'
import { RealTableDialog } from '@/features/table/real-table-dialog'
import { PracticeResult } from './practice-result'
import { ShotControls } from './shot-controls'
import { StudioModeBar } from './studio-mode-bar'
import { StudioBallBar } from './studio-ball-bar'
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
    multiStudio,
    studioMode,
    layout,
    phase,
    canUndo,
    hasRouteA,
    revealed,
    side,
    error,
    hasZone,
    hasGuide,
  } = useLab(
    useShallow((s) => ({
      drill: s.drill,
      setup: s.setup,
      multiStudio: s.multiStudio,
      studioMode: s.studioMode,
      layout: s.layout,
      phase: s.phase,
      canUndo: s.multiStudio ? s.multiStudio.history.length > 0 : s.history.length > 0,
      hasRouteA: s.multiStudio ? !!s.multiStudio.routeA : !!s.baseline,
      revealed: s.revealed,
      side: s.layout.side,
      error: s.error,
      hasZone: !!(s.zone || s.multiStudio?.zone),
      hasGuide: !!(s.guide || s.multiStudio?.guide),
    })),
  )

  const editable = !!(setup || multiStudio)
  const spin = spinName(side, locale)
  const modeHint =
    studioMode === 'move'
      ? t('moveHint')
      : studioMode === 'target'
        ? t('targetHint')
        : hasGuide
          ? t('ghostHint')
          : t('aimHelp')
  const guidedHint = t('guidedHint', { spin })
  const ready = phase === 'ready'
  const realTableData = multiStudio
    ? realTableFromMulti(multiStudio.setup, multiStudio.shotInput)
    : setup
      ? realTableFromPractice(setup)
      : realTableFromGuided(layout)

  return (
    <>
      <div className="intro">
        <div className="spread">
          <h1 className="practice-heading">{t('title')}</h1>
          <div className="row practice-actions">
            {editable && ready && (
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
            <button type="button" aria-label={t('reset')} onClick={resetStudioLayout}>
              <RotateCcw aria-hidden="true" />
              {t('reset')}
            </button>
          </div>
        </div>
        <div className="drill-bar">
          <select
            aria-label={t('choose')}
            value={drill ?? 'cut'}
            onChange={(e) => selectDrill(e.target.value as Drill)}
          >
            {drillIds.map((key) => (
              <option value={key} key={key}>
                {t(`drills.${key}`)}
              </option>
            ))}
          </select>
          {editable && (
            <div className="overlay-toggles">
              <GhostToggle />
              <DiamondToggle />
            </div>
          )}
        </div>
        {editable && <StudioModeBar />}
        {(!hasZone || !ready) && (
          <p>{!editable ? guidedHint : ready ? modeHint : t('inspectHelp')}</p>
        )}
      </div>
      <div className="controls">
        {editable && <GhostGuide />}
        {error && <p role="alert">{validationMessage(error, locale)}</p>}
        {ready ? (
          <>
            {hasRouteA && (
              <div className="baseline-banner spread">
                <span>{multiStudio ? t('routeAPinned') : t('baselineSaved')}</span>
                <button
                  type="button"
                  className="banner-clear"
                  aria-label={t('clearRouteA')}
                  onClick={clearStudioRouteA}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            )}
            <button type="button" className="primary" disabled={!!error} onClick={play}>
              <StrikeMark />
              {t('shoot')}
            </button>
            {editable && studioMode === 'move' && <StudioBallBar />}
            {editable && <ShotControls setup={setup} multiStudio={multiStudio} />}
            {editable && <ZoneControls />}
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
