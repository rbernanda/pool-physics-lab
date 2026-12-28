import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FileVideo, Play, Upload, X } from 'lucide-react'
import { ConfirmBar } from '@/shared/ui/confirm-bar'
import { LocaleButton } from '@/shared/ui/locale-button'
import type { Setup } from '@/domain/practice'
import { Workspace } from './workspace'
import './video.css'

type PendingDiscard = 'close' | 'replace'

export function VideoDialog({ setup, close }: { setup: Setup; close: () => void }) {
  const { t } = useTranslation('video')
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [loaded, setLoaded] = useState<{ file: File | null; railExample?: boolean }>()
  const [dirty, setDirty] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState<PendingDiscard>()
  const top = () => dialog.current?.scrollTo(0, 0)

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  function requestDiscard(action: PendingDiscard) {
    if (!dirty) {
      if (action === 'close') dialog.current?.close()
      else {
        setLoaded(undefined)
        top()
      }
      return
    }
    setConfirmDiscard(action)
    top()
  }

  function executeDiscard() {
    const action = confirmDiscard
    setConfirmDiscard(undefined)
    setDirty(false)
    if (action === 'close') dialog.current?.close()
    else if (action === 'replace') {
      setLoaded(undefined)
      top()
    }
  }

  return (
    <dialog
      ref={dialog}
      className="clip-lab"
      aria-labelledby="clip-title"
      onClose={close}
      onCancel={(e) => {
        if (confirmDiscard) {
          e.preventDefault()
          setConfirmDiscard(undefined)
        } else if (dirty) {
          e.preventDefault()
          setConfirmDiscard('close')
          top()
        }
      }}
    >
      <div className="clip-heading">
        <FileVideo aria-hidden="true" />
        <h2 id="clip-title">{t('title')}</h2>
        <LocaleButton />
        <button type="button" aria-label={t('close')} onClick={() => requestDiscard('close')}>
          <X aria-hidden="true" />
        </button>
      </div>
      {confirmDiscard && (
        <ConfirmBar
          message={t('discard')}
          onCancel={() => setConfirmDiscard(undefined)}
          onConfirm={executeDiscard}
        />
      )}
      {!loaded ? (
        <section className="clip-intro">
          <h3>{t('intro')}</h3>
          <p>{t('prepare')}</p>
          <input
            ref={input}
            hidden
            type="file"
            accept="video/*,.mov,.mp4,.webm"
            aria-label={t('open')}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) setLoaded({ file })
            }}
          />
          <button type="button" className="primary" onClick={() => input.current?.click()}>
            <Upload aria-hidden="true" />
            {t('open')}
          </button>
          <button type="button" className="clip-alt" onClick={() => setLoaded({ file: null })}>
            <Play aria-hidden="true" />
            {t('demo')}
          </button>
          <button
            type="button"
            className="clip-alt"
            onClick={() => setLoaded({ file: null, railExample: true })}
          >
            <Play aria-hidden="true" />
            {t('railDemo')}
          </button>
        </section>
      ) : (
        <Workspace {...loaded} initial={setup} dirty={setDirty} top={top} />
      )}
      <div className="clip-footer">
        <p>{t('local')}</p>
        {loaded && (
          <button type="button" className="clip-alt" onClick={() => requestDiscard('replace')}>
            {t('replace')}
          </button>
        )}
      </div>
    </dialog>
  )
}
