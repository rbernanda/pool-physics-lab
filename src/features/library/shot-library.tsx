import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BookMarked, ChevronRight, X } from 'lucide-react'
import { pause, useLab } from '@/state/lab-store'
import { LibraryContents } from './library-contents'

export function ShotLibrary() {
  const { t } = useTranslation('library')
  const dialog = useRef<HTMLDialogElement>(null)
  const [visible, setVisible] = useState(false)
  const close = () => dialog.current?.close()

  return (
    <>
      <button
        type="button"
        className="lab-launcher"
        aria-haspopup="dialog"
        onClick={() => {
          if (useLab.getState().phase === 'playing') pause()
          setVisible(true)
          dialog.current?.showModal()
        }}
      >
        <BookMarked aria-hidden="true" />
        <span>{t('title')}</span>
        <ChevronRight aria-hidden="true" />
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
          <button type="button" aria-label={t('close')} onClick={close}>
            <X aria-hidden="true" />
          </button>
        </div>
        {visible && <LibraryContents close={close} />}
      </dialog>
    </>
  )
}
