import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, FileVideo, Play, Upload, X } from 'lucide-react'
import { pause, useLab } from '@/state/lab-store'
import { setLocale, useLocale } from '@/shared/i18n'
import type { Setup } from '@/domain/practice'
import { Workspace } from './workspace'
import './video.css'

function Lab({ setup, close }: { setup: Setup; close: () => void }) {
  const { t } = useTranslation('video')
  const locale = useLocale()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [loaded, setLoaded] = useState<{ file: File | null; railExample?: boolean }>()
  const [dirty, setDirty] = useState(false)
  const discard = () => !dirty || window.confirm(t('discard'))
  const top = () => dialog.current?.scrollTo(0, 0)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="clip-lab"
      aria-labelledby="clip-title"
      onClose={close}
      onCancel={(e) => {
        if (!discard()) e.preventDefault()
      }}
    >
      <div className="clip-heading">
        <FileVideo />
        <h2 id="clip-title">{t('title')}</h2>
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
          <button className="primary" onClick={() => input.current?.click()}>
            <Upload />
            {t('open')}
          </button>
          <button className="clip-alt" onClick={() => setLoaded({ file: null })}>
            <Play />
            {t('demo')}
          </button>
          <button className="clip-alt" onClick={() => setLoaded({ file: null, railExample: true })}>
            <Play />
            {t('railDemo')}
          </button>
        </section>
      ) : (
        <Workspace {...loaded} initial={setup} dirty={setDirty} top={top} />
      )}
      <div className="clip-footer">
        <p>{t('local')}</p>
        {loaded && (
          <button
            className="clip-alt"
            onClick={() => {
              if (!discard()) return
              setDirty(false)
              setLoaded(undefined)
              top()
            }}
          >
            {t('replace')}
          </button>
        )}
      </div>
    </dialog>
  )
}

export function VideoLab({ setup }: { setup: Setup }) {
  const [visible, setVisible] = useState(false)
  const { t } = useTranslation('video')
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
        <FileVideo />
        {t('title')}
        <ChevronRight />
      </button>
      {visible &&
        createPortal(<Lab setup={setup} close={() => setVisible(false)} />, document.body)}
    </>
  )
}
