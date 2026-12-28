import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Ruler } from 'lucide-react'
import type { Setup } from '@/domain/practice'
import { pause, useLab } from '@/state/lab-store'
import { ValidationDialog } from './validation-dialog'

export function Validation({ setup }: { setup: Setup }) {
  const { t } = useTranslation('validation')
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
        <Ruler aria-hidden="true" />
        <span>{t('title')}</span>
        <ChevronRight aria-hidden="true" />
      </button>
      {visible &&
        createPortal(
          <ValidationDialog setup={setup} close={() => setVisible(false)} />,
          document.body,
        )}
    </>
  )
}
