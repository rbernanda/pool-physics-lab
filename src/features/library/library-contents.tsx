import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { practiceFromTableSetup } from '@/domain/studio'
import { openMultiStudio, openShot, useLab } from '@/state/lab-store'
import {
  deleteShot,
  duplicateShot,
  loadLibrary,
  nameLimit,
  renameShot,
  saveMultiShot,
  saveShot,
  type Library,
  type SavedShot,
} from './library'
import { ShotRow, type PendingAction } from './shot-row'
import './library.css'

type Notice = 'invalid' | 'saved' | 'renamed' | 'duplicated' | 'deleted'

export function LibraryContents({ close }: { close: () => void }) {
  const { t } = useTranslation('library')
  const { drill, setup, zone, multiStudio } = useLab(
    useShallow((s) => ({
      drill: s.drill,
      setup: s.setup,
      zone: s.zone,
      multiStudio: s.multiStudio,
    })),
  )
  const [library, setLibrary] = useState(loadLibrary)
  const [name, setName] = useState('')
  const [newName, setNewName] = useState('')
  const [pending, setPending] = useState<PendingAction>()
  const [notice, setNotice] = useState<Notice>()
  const triggerRow = useRef<HTMLLIElement>(null)
  const firstInput = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)

  function cancel() {
    setPending(undefined)
    requestAnimationFrame(() => triggerRow.current?.querySelector('button')?.focus())
  }

  function commit(next: Library, message: Notice) {
    if (next === library) {
      setNotice('invalid')
      return
    }
    setLibrary(next)
    setNotice(message)
    setPending(undefined)
    if (message === 'saved') setName('')
    if (message === 'renamed') cancel()
    else
      requestAnimationFrame(() => {
        const nextButton = list.current?.querySelector('button')
        if (nextButton) nextButton.focus()
        else firstInput.current?.focus()
      })
  }

  function load(entry: SavedShot) {
    if (entry.kind === 'planar-2') {
      const maybePlanar1 = practiceFromTableSetup(entry.setup, entry.shot)
      if (maybePlanar1) openShot({ drill: 'cut', setup: maybePlanar1, zone: entry.zone })
      else openMultiStudio(entry.setup, entry.shot, entry.zone)
    } else {
      openShot(entry)
    }
    close()
  }

  const canSave = !!(multiStudio || (setup && drill && drill !== 'far'))

  return (
    <div
      className="library-body"
      onKeyDown={(e) => {
        if (pending && e.key === 'Escape') {
          e.preventDefault()
          cancel()
        }
      }}
    >
      {library.unsupported || library.temporary ? (
        <p role="alert" className="library-warning">
          {library.unsupported ? t('unsupported') : t('temporary')}
        </p>
      ) : (
        <p>{t('local')}</p>
      )}
      {library.skipped > 0 && (
        <p role="alert" className="library-warning">
          {t('skipped')} · {library.skipped}
        </p>
      )}
      {canSave ? (
        <form
          className="library-save"
          onSubmit={(event) => {
            event.preventDefault()
            const trimmed = name.trim()
            if (!trimmed) return
            if (multiStudio) {
              commit(
                saveMultiShot(
                  library,
                  trimmed,
                  multiStudio.setup,
                  multiStudio.shotInput,
                  multiStudio.zone,
                ),
                'saved',
              )
            } else if (setup && drill && drill !== 'far') {
              commit(saveShot(library, trimmed, drill, setup, zone), 'saved')
            }
          }}
        >
          <label htmlFor="library-name">{t('label')}</label>
          <div>
            <input
              id="library-name"
              ref={firstInput}
              aria-label={t('name')}
              placeholder={t('name')}
              maxLength={nameLimit}
              value={name}
              required
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className="primary" disabled={!name.trim()}>
              {t('save')}
            </button>
          </div>
        </form>
      ) : (
        <p>{t('guided')}</p>
      )}
      <div role="status" className="library-status">
        {notice && t(notice)}
      </div>
      {!library.entries.length && <p className="empty-library">{t('empty')}</p>}
      <ul ref={list}>
        {library.entries.map((entry) => (
          <ShotRow
            key={entry.id}
            entry={entry}
            pending={pending?.id === entry.id ? pending.action : undefined}
            newName={newName}
            onNewName={setNewName}
            onBegin={(action, button) => {
              setNotice(undefined)
              setNewName(entry.name)
              setPending({ id: entry.id, action })
              triggerRow.current = button.closest('li')
            }}
            onCancel={cancel}
            onLoad={() => load(entry)}
            onRename={() => commit(renameShot(library, entry.id, newName.trim()), 'renamed')}
            onDuplicate={() => {
              const copy = (t('copyPrefix') + entry.name)
                .slice(0, nameLimit)
                .replace(/[\uD800-\uDBFF]$/, '')
                .trim()
              commit(duplicateShot(library, entry.id, copy), 'duplicated')
            }}
            onDelete={() => commit(deleteShot(library, entry.id), 'deleted')}
          />
        ))}
      </ul>
    </div>
  )
}
