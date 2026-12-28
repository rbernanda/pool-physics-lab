import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, FileVideo } from 'lucide-react'
import { pause, useLab } from '@/state/lab-store'
import type { Setup } from '@/domain/practice'
import { VideoDialog } from './video-dialog'

export function VideoLab({ setup }: { setup: Setup }) {
  const [visible, setVisible] = useState(false)
  const { t } = useTranslation('video')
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
        <FileVideo aria-hidden="true" />
        <span>{t('title')}</span>
        <ChevronRight aria-hidden="true" />
      </button>
      {visible &&
        createPortal(<VideoDialog setup={setup} close={() => setVisible(false)} />, document.body)}
    </>
  )
}
