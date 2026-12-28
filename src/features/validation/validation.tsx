import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Download, Ruler, X } from 'lucide-react'
import { downloadCsv } from '@/shared/download'
import { setLocale, useLocale } from '@/shared/i18n'
import { modelVersion } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { pause, useLab } from '@/state/lab-store'
import { trialsCsv } from './csv'
import { newDraft, repeatDraft, started } from './draft'
import { addTrial, deleteTrial, loadJournal } from './journal'
import { RecordForm } from './record-form'
import { Results } from './results'
import type { Trial } from './types'
import './validation.css'

export function ValidationDialog({
  setup,
  close,
  initialTrial,
}: {
  setup: Setup
  close: () => void
  initialTrial?: string
}) {
  const { t } = useTranslation('validation')
  const locale = useLocale()
  const dialog = useRef<HTMLDialogElement>(null)
  const [log, setLog] = useState(loadJournal)
  const [draft, setDraft] = useState(() => newDraft('custom', setup))
  const [history, setHistory] = useState(!!initialTrial)
  const [selected, setSelected] = useState(initialTrial)
  const trial = log.entries.find((item) => item.id === selected) ?? log.entries[0]
  const discard = () => !started(draft) || window.confirm(t('discard'))
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  function showResults(show: boolean, id?: string) {
    setHistory(show)
    if (id) setSelected(id)
    dialog.current?.scrollTo(0, 0)
  }
  function save(entry: Trial) {
    setLog(addTrial(log, entry))
    setDraft(repeatDraft(entry))
    showResults(true, entry.id)
  }
  return (
    <dialog
      className="validation"
      ref={dialog}
      aria-labelledby="validation-title"
      onClose={(event) => {
        // React propagates dialog events through portals. Keep the video
        // workspace open when returning from a journal review.
        event.stopPropagation()
        close()
      }}
      onCancel={(event) => {
        event.stopPropagation()
        if (!discard()) event.preventDefault()
      }}
    >
      <div className="trial-header">
        <div>
          <Ruler />
          <h2 id="validation-title">{t('title')}</h2>
          <button onClick={() => setLocale(locale === 'id' ? 'en' : 'id')}>
            {locale === 'id' ? 'EN' : 'ID'}
          </button>
          <button
            aria-label={t('close')}
            onClick={() => {
              if (discard()) dialog.current?.close()
            }}
          >
            <X />
          </button>
        </div>
        <div>
          <button aria-pressed={!history} onClick={() => showResults(false)}>
            {t('newTrial')}
          </button>
          <button aria-pressed={history} onClick={() => showResults(true)}>
            {t('history')} ({log.entries.length})
          </button>
          <button
            aria-label={t('download')}
            disabled={!log.entries.length}
            onClick={() =>
              downloadCsv(trialsCsv(log.entries), 'pool-trials-' + modelVersion + '.csv')
            }
          >
            <Download />
            <span>{t('download')}</span>
          </button>
        </div>
      </div>
      {(log.temporary || !!log.skipped) && (
        <p className="trial-note" role="status">
          {log.unsupported && t('unsupported')} {log.temporary && t('temporary')}{' '}
          {log.skipped > 0 && t('skipped') + ' · ' + log.skipped}
        </p>
      )}
      {!history && <RecordForm current={setup} draft={draft} change={setDraft} save={save} />}
      {history && !trial && <p className="trial-note">{t('noTrials')}</p>}
      {history && trial && (
        <Results
          key={trial.id}
          trial={trial}
          entries={log.entries}
          select={(id) => showResults(true, id)}
          repeat={() => {
            if (!discard()) return
            setDraft(repeatDraft(trial))
            showResults(false)
          }}
          remove={() => {
            setLog(deleteTrial(log, trial.id))
            showResults(true)
          }}
        />
      )}
      {!log.temporary && <p className="trial-note">{t('local')}</p>}
    </dialog>
  )
}

export function Validation({ setup }: { setup: Setup }) {
  const { t } = useTranslation('validation')
  const [visible, setVisible] = useState(false)
  return (
    <>
      <button
        className="open-library"
        aria-haspopup="dialog"
        onClick={() => {
          if (useLab.getState().phase === 'playing') pause()
          setVisible(true)
        }}
      >
        <Ruler />
        {t('title')}
        <ChevronRight />
      </button>
      {visible &&
        createPortal(
          <ValidationDialog setup={setup} close={() => setVisible(false)} />,
          document.body,
        )}
    </>
  )
}
