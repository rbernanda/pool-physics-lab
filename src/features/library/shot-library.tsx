import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BookMarked, ChevronRight, Copy, Pencil, Trash2, X } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import { L, W, modelVersion } from '@/physics/model'
import { openShot, pause, useLab } from '@/state/lab-store'
import {
  deleteShot,
  duplicateShot,
  loadLibrary,
  nameLimit,
  renameShot,
  saveShot,
  type Library,
  type SavedShot,
} from './library'
import './library.css'

function Preview({ entry }: { entry: SavedShot }) {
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

type Notice = 'invalid' | 'saved' | 'renamed' | 'duplicated' | 'deleted'
type Pending = { id: string; action: 'load' | 'delete' | 'rename' }

function LibraryContents({ close }: { close: () => void }) {
  const { t } = useTranslation(['library', 'practice'])
  const locale = useLocale()
  const { drill, setup, zone } = useLab()
  const [library, setLibrary] = useState(loadLibrary)
  const [name, setName] = useState('')
  const [newName, setNewName] = useState('')
  const [pending, setPending] = useState<Pending>()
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
    openShot(entry)
    close()
  }
  function controls(entry: SavedShot) {
    const { id } = entry
    const action = pending?.id === id ? pending.action : undefined
    const begin = (action: Pending['action'], button: HTMLButtonElement) => {
      setNotice(undefined)
      setNewName(entry.name)
      setPending({ id, action })
      triggerRow.current = button.closest('li')
    }
    if (action === 'rename') {
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (newName.trim()) commit(renameShot(library, id, newName.trim()), 'renamed')
          }}
        >
          <input
            aria-label={t('newName')}
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            required
            maxLength={nameLimit}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <div className="library-actions">
            <button type="button" onClick={cancel}>
              {t('cancel')}
            </button>
            <button className="primary" disabled={!newName.trim() || newName.trim() === entry.name}>
              {t('update')}
            </button>
          </div>
        </form>
      )
    }
    if (action) {
      return (
        <>
          <p className="library-warning" role="alert">
            {action === 'delete' ? t('deleteQuestion') : t('changed') + ' ' + modelVersion + '.'}
          </p>
          <div className="library-actions">
            <button autoFocus onClick={cancel}>
              {t('cancel')}
            </button>
            {action === 'delete' ? (
              <button className="danger" onClick={() => commit(deleteShot(library, id), 'deleted')}>
                {t('confirmRemove')}
              </button>
            ) : (
              <button className="primary" onClick={() => load(entry)}>
                {t('confirmLoad')}
              </button>
            )}
          </div>
        </>
      )
    }
    const label = (action: string) => action + ' ' + entry.name
    return (
      <div className="library-actions">
        <button
          className="load-shot"
          aria-label={label(t('load'))}
          onClick={(e) =>
            entry.modelVersion === modelVersion ? load(entry) : begin('load', e.currentTarget)
          }
        >
          {t('load')}
          <ChevronRight />
        </button>
        <button
          aria-label={label(t('rename'))}
          title={t('rename')}
          onClick={(e) => begin('rename', e.currentTarget)}
        >
          <Pencil />
        </button>
        <button
          aria-label={label(t('duplicate'))}
          title={t('duplicate')}
          onClick={() => {
            const copy = (t('copyPrefix') + entry.name)
              .slice(0, nameLimit)
              .replace(/[\uD800-\uDBFF]$/, '')
              .trim()
            commit(duplicateShot(library, id, copy), 'duplicated')
          }}
        >
          <Copy />
        </button>
        <button
          className="danger"
          aria-label={label(t('remove'))}
          title={t('remove')}
          onClick={(e) => begin('delete', e.currentTarget)}
        >
          <Trash2 />
        </button>
      </div>
    )
  }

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
      {setup && drill && drill !== 'far' ? (
        <form
          className="library-save"
          onSubmit={(event) => {
            event.preventDefault()
            if (name.trim()) commit(saveShot(library, name.trim(), drill, setup, zone), 'saved')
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
            <button className="primary" disabled={!name.trim()}>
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
          <li key={entry.id}>
            <div className="library-summary">
              <Preview entry={entry} />
              <div>
                <bdi>{entry.name}</bdi>
                <span>
                  {t(`practice:drills.${entry.drill}`)} · {format(entry.setup.speed, 1, locale)}{' '}
                  m/s · {format((entry.setup.angle * 180) / Math.PI, 1, locale)}°
                </span>
                <span>
                  {t('tip')} ({format(entry.setup.tip.x, 2, locale)} ·{' '}
                  {format(entry.setup.tip.y, 2, locale)}) R · {t('cloth')}{' '}
                  {format(entry.setup.slide, 2, locale)}
                </span>
                <span
                  className={entry.modelVersion === modelVersion ? undefined : 'library-warning'}
                >
                  {t('model')} {entry.modelVersion}
                  {entry.zone &&
                    ' · ' + t('zone') + ' ' + format(entry.zone.radius * 100, 0, locale) + ' cm'}
                </span>
              </div>
            </div>
            {controls(entry)}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ShotLibrary() {
  const { t } = useTranslation('library')
  const dialog = useRef<HTMLDialogElement>(null)
  const [visible, setVisible] = useState(false)
  const close = () => dialog.current?.close()

  return (
    <>
      <button
        className="open-library"
        aria-haspopup="dialog"
        onClick={() => {
          if (useLab.getState().phase === 'playing') pause()
          setVisible(true)
          dialog.current?.showModal()
        }}
      >
        <BookMarked />
        {t('title')}
        <ChevronRight />
      </button>
      <dialog
        ref={dialog}
        className="shot-library"
        aria-labelledby="library-title"
        onClose={(e) => {
          if (!e.currentTarget.open) setVisible(false)
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close()
        }}
      >
        <div className="spread">
          <h2 id="library-title">{t('title')}</h2>
          <button aria-label={t('close')} onClick={close}>
            <X />
          </button>
        </div>
        {visible && <LibraryContents close={close} />}
      </dialog>
    </>
  )
}
