import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { ArrowLeftRight, ChevronDown, Layers, SlidersHorizontal } from 'lucide-react'
import { drillById } from '@/domain/curriculum'
import { drillStatus } from '@/domain/curriculum-progress'
import { realTableFromGuided, realTableFromMulti } from '@/domain/real-table-card'
import { openDrillInStudio, toggleCurriculumMirror, useLab } from '@/state/lab-store'
import { Table } from '@/features/table/table'
import { MultiTable } from '@/features/table/multi-table'
import { RealTableDialog } from '@/features/table/real-table-dialog'
import { ChallengePanel } from '@/features/prediction/challenge-panel'
import { CurriculumMap } from './curriculum-map'
import { MultiDrillPanel } from './multi-drill-panel'
import './curriculum.css'

export function CurriculumView({ legend }: { legend?: React.ReactNode }) {
  const { t } = useTranslation('curriculum')
  const [mapOpen, setMapOpen] = useState(false)
  const { activeDrillId, session, layout, phase, curriculumRecords, attempts } = useLab(
    useShallow((s) => ({
      activeDrillId: s.activeDrillId,
      session: s.curriculumSession,
      layout: s.layout,
      phase: s.phase,
      curriculumRecords: s.curriculumRecords,
      attempts: s.attempts,
    })),
  )

  const drillDef = drillById(activeDrillId)
  const status = drillDef ? drillStatus(drillDef, curriculumRecords, attempts) : 'not-started'
  const isPrediction = !session
  const realTableData = session
    ? realTableFromMulti(session.currentSetup, session.shotInput)
    : realTableFromGuided(layout)

  const drillBar = (
    <div className="curriculum-bar">
      <button
        type="button"
        className="drill-switcher"
        aria-haspopup="dialog"
        aria-expanded={mapOpen}
        onClick={() => setMapOpen(true)}
      >
        <Layers aria-hidden="true" />
        <span className="drill-switcher-text">
          <small>{drillDef ? t(`tracks.${drillDef.track}.short`) : ''}</small>
          <b>{drillDef ? t(`drills.${drillDef.id}.title`) : ''}</b>
        </span>
        <span className={`drill-status-dot ${status}`} aria-label={t(`status.${status}`)} />
        <ChevronDown aria-hidden="true" />
      </button>

      <div className="drill-bar-actions">
        {session?.drill.mirrorable && (
          <button
            type="button"
            className="drill-action-btn"
            disabled={phase === 'playing'}
            aria-pressed={session.mirrored}
            onClick={toggleCurriculumMirror}
          >
            <ArrowLeftRight aria-hidden="true" />
            <span>{session.mirrored ? t('mirrorRight') : t('mirrorLeft')}</span>
          </button>
        )}

        <RealTableDialog data={realTableData} variant="compact" />

        {session?.drill.studioHandoff && (
          <button type="button" className="drill-action-btn" onClick={openDrillInStudio}>
            <SlidersHorizontal aria-hidden="true" />
            <span>{t('openInStudio')}</span>
          </button>
        )}
      </div>
    </div>
  )

  return (
    <>
      <CurriculumMap open={mapOpen} onClose={() => setMapOpen(false)} />
      {isPrediction ? (
        <main
          id="workspace"
          className={layout.railCount === 3 ? 'multi curriculum-page' : 'curriculum-page'}
        >
          <div className="curriculum-header-slot">{drillBar}</div>
          <div className="board">
            <Table />
            {legend}
          </div>
          <ChallengePanel />
        </main>
      ) : (
        <main id="workspace" className="free curriculum-page">
          <div className="curriculum-header-slot">{drillBar}</div>
          <div className="board">
            <MultiTable />
          </div>
          <div className="intro curriculum-intro">
            <div className="spread curriculum-meta-row">
              <div className="row curriculum-meta-tags">
                <span className="curriculum-module-label">
                  {t(`modules.${session.drill.moduleId}`)}
                </span>
                {session.drill.setup.preset !== '9ft-club' && (
                  <span className="preset-pill">{t(`presets.${session.drill.setup.preset}`)}</span>
                )}
              </div>
              {session.drill.steps.length > 1 && (
                <span className="step-pill">
                  {t('stepOf', {
                    current: session.stepIndex + 1,
                    total: session.drill.steps.length,
                  })}
                </span>
              )}
            </div>
            <h1>{t(`drills.${session.drillId}.title`)}</h1>
            <p>{t(`drills.${session.drillId}.prompt`)}</p>
          </div>
          <MultiDrillPanel />
        </main>
      )}
    </>
  )
}
