import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Check, Copy, Link2, Share2, X } from 'lucide-react'
import { clearLinkNotice, useLab } from '@/state/lab-store'
import { shotLink } from '@/domain/sharing'
import './sharing.css'

export function LinkNotice() {
  const { t } = useTranslation('sharing')
  const notice = useLab((s) => s.linkNotice)
  if (!notice) return null
  return (
    <div className="link-notice" role={notice === 'loaded' ? 'status' : 'alert'}>
      <Link2 aria-hidden="true" />
      <span>{t(notice)}</span>
      <button type="button" aria-label={t('dismiss')} onClick={clearLinkNotice}>
        <X aria-hidden="true" />
      </button>
    </div>
  )
}

export function ShareShot() {
  const { t } = useTranslation('sharing')
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const [link, setLink] = useState('')
  const [status, setStatus] = useState<'copied' | 'manual'>()
  const isCustom = useLab((s) => !!s.setup || !!s.multiStudio)
  const shareable = useLab(
    (s) => s.workspace === 'studio' || (s.workspace === 'curriculum' && !s.curriculumSession),
  )
  const local = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(location.hostname)
  if (!shareable) return null
  function open() {
    const { setup, drill, zone, layout, multiStudio } = useLab.getState()
    setStatus(undefined)
    try {
      setLink(
        shotLink(
          location.href,
          multiStudio
            ? {
                kind: 'multi',
                setup: multiStudio.setup,
                shot: multiStudio.shotInput,
                zone: multiStudio.zone,
              }
            : setup && drill && drill !== 'far'
              ? { kind: 'free', setup, drill, zone }
              : { kind: 'guided', layout },
        ),
      )
    } catch {
      setLink('')
    }
    dialog.current?.showModal()
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link)
      setStatus('copied')
    } catch {
      setStatus('manual')
      field.current?.focus()
      field.current?.select()
    }
  }
  return (
    <>
      <button
        type="button"
        className="share-trigger"
        onClick={open}
        aria-label={t('title')}
        title={t('title')}
        aria-haspopup="dialog"
      >
        <Share2 aria-hidden="true" />
      </button>
      {createPortal(
        <dialog
          className="share-dialog"
          ref={dialog}
          aria-labelledby="share-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close()
          }}
        >
          <article>
            <button
              type="button"
              aria-label={t('close')}
              className="close"
              onClick={() => dialog.current?.close()}
            >
              <X aria-hidden="true" />
            </button>
            <h2 id="share-title">{t('title')}</h2>
            {link ? (
              <>
                <p>{isCustom ? t('free') : t('guided')}</p>
                <label htmlFor="share-url">{t('field')}</label>
                <textarea
                  id="share-url"
                  ref={field}
                  value={link}
                  readOnly
                  rows={isCustom ? 5 : 3}
                  spellCheck={false}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button type="button" className="primary" onClick={copyLink}>
                  {status === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                  {t('copy')}
                </button>
                <div role="status">{status && t(status)}</div>
                <p>{t('privacy')}</p>
                {local && <p className="link-scope">{t('local')}</p>}
              </>
            ) : (
              <p role="alert">{t('unavailable')}</p>
            )}
          </article>
        </dialog>,
        document.body,
      )}
    </>
  )
}
