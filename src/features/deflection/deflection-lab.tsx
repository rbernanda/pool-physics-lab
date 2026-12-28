import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Route } from 'lucide-react'
import { pause, useLab } from '@/state/lab-store'
import { DeflectionDialog } from './deflection-dialog'

export function DeflectionLab() {
  const { t } = useTranslation('deflection')
  const [visible, setVisible] = useState(false)
  return (
    <>
      <button
        type="button"
        className="lab-launcher"
        aria-haspopup="dialog"
        onClick={() => {
          if (useLab.getState().phase === 'playing') pause()
          setVisible(true)
        }}
      >
        <Route aria-hidden="true" />
        <span>{t('title')}</span>
        <ChevronRight aria-hidden="true" />
      </button>
      {visible && createPortal(<DeflectionDialog close={() => setVisible(false)} />, document.body)}
    </>
  )
}
