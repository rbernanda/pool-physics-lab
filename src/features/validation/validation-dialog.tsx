import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, Ruler, X } from 'lucide-react'
import { downloadCsv } from '@/shared/download'
import { ConfirmBar } from '@/shared/ui/confirm-bar'
import { LocaleButton } from '@/shared/ui/locale-button'
import { modelVersion } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { trialsCsv } from './csv'
import { newDraft, repeatDraft, started } from './draft'
import { addTrial, deleteTrial, loadJournal } from './journal'
import { RecordForm } from './record-form'
import { Results } from './results'
import type { Trial } from './types'
import './validation.css'

type PendingDiscard = { kind: 'close' } | { kind: 'repeat'; trial: Trial }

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
  const dialog = useRef<HTMLDialogElement>(null)
  const [log, setLog] = useState(loadJournal)
  const [draft, setDraft] = useState(() => newDraft('custom', setup))
  const [history, setHistory] = useState(!!initialTrial)
  const [selected, setSelected] = useState(initialTrial)
  const [confirmDiscard, setConfirmDiscard] = useState<PendingDiscard>()
  const trial = log.entries.find((item) => item.id === selected) ?? log.entries[0]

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
    setConfirmDiscard(undefined)
    showResults(true, entry.id)
  }

  function requestClose() {
    if (!started(draft)) {
      dialog.current?.close()
      return
    }
    setConfirmDiscard({ kind: 'close' })
    dialog.current?.scrollTo(0, 0)
  }

  function requestRepeat(entry: Trial) {
    if (!started(draft)) {
      setDraft(repeatDraft(entry))
      showResults(false)
      return
    }
    setConfirmDiscard({ kind: 'repeat', trial: entry })
    dialog.current?.scrollTo(0, 0)
  }

  function executeDiscard() {
    if (!confirmDiscard) return
    const action = confirmDiscard
    setConfirmDiscard(undefined)
    if (action.kind === 'close') {
      dialog.current?.close()
    } else {
      setDraft(repeatDraft(action.trial))
      showResults(false)
    }
  }

  return (
    <dialog
      className="validation"
      ref={dialog}
      aria-labelledby="validation-title"
      onClose={(event) => {
        // Stop React portal event propagation so video workspace stays open.
        event.stopPropagation()
        close()
      }}
      onCancel={(event) => {
        event.stopPropagation()
        if (confirmDiscard) {
          event.preventDefault()
          setConfirmDiscard(undefined)
        } else if (started(draft)) {
          event.preventDefault()
          setConfirmDiscard({ kind: 'close' })
          dialog.current?.scrollTo(0, 0)
        }
      }}
    >
      <div className="trial-header">
        <div>
          <Ruler aria-hidden="true" />
          <h2 id="validation-title">{t('title')}</h2>
          <LocaleButton />
          <button type="button" aria-label={t('close')} onClick={requestClose}>
            <X aria-hidden="true" />
          </button>
        </div>
        <div>
          <button type="button" aria-pressed={!history} onClick={() => showResults(false)}>
            {t('newTrial')}
          </button>
          <button type="button" aria-pressed={history} onClick={() => showResults(true)}>
            {t('history')} ({log.entries.length})
          </button>
          <button
            type="button"
            aria-label={t('download')}
            disabled={!log.entries.length}
            onClick={() =>
              downloadCsv(trialsCsv(log.entries), 'pool-trials-' + modelVersion + '.csv')
            }
          >
            <Download aria-hidden="true" />
            <span>{t('download')}</span>
          </button>
        </div>
      </div>
      {confirmDiscard && (
        <ConfirmBar
          message={t('discard')}
          onCancel={() => setConfirmDiscard(undefined)}
          onConfirm={executeDiscard}
        />
      )}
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
          repeat={() => requestRepeat(trial)}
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
