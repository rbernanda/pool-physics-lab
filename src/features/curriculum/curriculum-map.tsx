import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Check, CheckCircle2, Circle, Compass, X } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { drillById, modules, trackIds } from '@/domain/curriculum'
import {
  drillStatus,
  recommendedNextDrill,
  trackProgressSummary,
  type DrillStatus,
} from '@/domain/curriculum-progress'
import { openCurriculumDrill, useLab } from '@/state/lab-store'

function StatusBadge({ status }: { status: DrillStatus }) {
  const { t } = useTranslation('curriculum')
  return (
    <span className={`drill-status ${status}`}>
      {status === 'mastered' ? (
        <CheckCircle2 aria-hidden="true" />
      ) : status === 'completed' ? (
        <Check aria-hidden="true" />
      ) : (
        <Circle aria-hidden="true" />
      )}
      {t(`status.${status}`)}
    </span>
  )
}

export function CurriculumMap({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('curriculum')
  const dialog = useRef<HTMLDialogElement>(null)
  const { activeDrillId, curriculumRecords, attempts } = useLab(
    useShallow((s) => ({
      activeDrillId: s.activeDrillId,
      curriculumRecords: s.curriculumRecords,
      attempts: s.attempts,
    })),
  )

  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (open && !el.open) el.showModal()
    else if (!open && el.open) el.close()
  }, [open])

  const nextId = recommendedNextDrill(curriculumRecords, attempts)

  function choose(drillId: string) {
    openCurriculumDrill(drillId, false)
    onClose()
  }

  return createPortal(
    <dialog
      ref={dialog}
      className="curriculum-map-dialog"
      aria-labelledby="curriculum-map-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="dialog-head">
        <h2 id="curriculum-map-title">{t('mapTitle')}</h2>
        <button type="button" aria-label={t('close')} className="close" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </div>
      <div className="dialog-body curriculum-map-body">
        <div className="recommended-bar">
          <div>
            <span className="recommended-label">
              <Compass aria-hidden="true" />
              {t('recommended')}
            </span>
            <strong>{t(`drills.${nextId}.title`)}</strong>
          </div>
          <button type="button" className="primary" onClick={() => choose(nextId)}>
            {t('continueRecommended')}
          </button>
        </div>

        {trackIds.map((trackId) => {
          const summary = trackProgressSummary(trackId, curriculumRecords, attempts)
          const trackModules = modules.filter((m) => m.track === trackId)
          return (
            <section className="track-section" key={trackId}>
              <div className="spread track-head">
                <div>
                  <h3>{t(`tracks.${trackId}.title`)}</h3>
                  <p>{t(`tracks.${trackId}.subtitle`)}</p>
                </div>
                <span className="track-count">
                  {t('trackMastered', { mastered: summary.mastered, total: summary.total })}
                </span>
              </div>

              <div className="module-list">
                {trackModules.map((mod) =>
                  mod.status === 'coming-soon' ? (
                    <div className="module-coming" key={mod.id}>
                      <span>{t(`modules.${mod.id}`)}</span>
                      <span className="coming-label">{t('comingSoon')}</span>
                    </div>
                  ) : (
                    <div className="module-active" key={mod.id}>
                      <div className="module-name">{t(`modules.${mod.id}`)}</div>
                      {mod.drillIds.map((drillId) => {
                        const drill = drillById(drillId)!
                        const status = drillStatus(drill, curriculumRecords, attempts)
                        const isCurrent = drill.id === activeDrillId
                        return (
                          <button
                            type="button"
                            key={drill.id}
                            className={isCurrent ? 'drill-row current' : 'drill-row'}
                            aria-current={isCurrent ? 'true' : undefined}
                            onClick={() => choose(drill.id)}
                          >
                            <span className="drill-row-text">
                              <b>{t(`drills.${drill.id}.title`)}</b>
                              <small>{t(`kinds.${drill.kind}`)}</small>
                            </span>
                            <StatusBadge status={status} />
                          </button>
                        )
                      })}
                    </div>
                  ),
                )}
              </div>
            </section>
          )
        })}
      </div>
    </dialog>,
    document.body,
  )
}
