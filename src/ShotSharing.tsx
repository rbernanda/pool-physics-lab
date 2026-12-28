import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Copy, Link2, Share2, X } from 'lucide-react'
import { copy } from './copy'
import { useLocale } from './i18n'
import { shotLink } from './sharing'
import { clearLinkNotice, useLab } from './store'
import './sharing.css'

const id = {
  title: 'Bagikan pukulan',
  dismiss: 'Tutup pemberitahuan link',
  field: 'Link pukulan',
  copy: 'Salin link',
  copied: 'Link tersalin.',
  manual: 'Salin link secara manual.',
  privacy:
    'Link hanya memuat pengaturan pukulan. Nama, tebakan, hasil, dan progres tetap di perangkatmu.',
  free: 'Penerima bisa mengubah posisi dan pengaturan sebelum memukul.',
  guided: 'Penerima mulai dari posisi ini dan harus memukul sendiri untuk melihat hasilnya.',
  preview: 'Preview ini privat. Link hanya bisa dibuka dengan akun yang punya akses.',
  local: 'Alamat lokal ini hanya bisa dibuka di perangkat yang menjalankan aplikasi.',
  unavailable: 'Link tidak tersedia untuk setup atau alamat ini.',
  loaded: 'Pukulan dari link siap dimainkan.',
  invalid: 'Link pukulan tidak valid atau tidak lengkap. Periksa kembali link yang disalin.',
  model: 'Link ini memakai model fisika yang berbeda. Buka dengan versi aplikasi yang sesuai.',
  version: 'Versi link pukulan ini belum didukung.',
}
const en: typeof id = {
  title: 'Share shot',
  dismiss: 'Dismiss link notice',
  field: 'Shot link',
  copy: 'Copy link',
  copied: 'Link copied.',
  manual: 'Copy the link manually.',
  privacy:
    'Only the setup is in the link. Names, guesses, results and progress stay on your device.',
  free: 'The recipient can adjust the layout and settings before shooting.',
  guided: 'The recipient starts at this layout and must shoot to reveal the result.',
  preview: 'This preview is private. Only an account with access can open this link.',
  local: 'This local address only works on the device running the app.',
  unavailable: 'Sharing is unavailable for this setup or address.',
  loaded: 'Shared shot ready to play.',
  invalid: 'Invalid or incomplete shot link. Check that you copied the whole link.',
  model: 'This link uses a different physics model. Open it in a compatible app version.',
  version: 'Unsupported shot link version.',
}

export function LinkNotice() {
  const t = useLocale() === 'id' ? id : en
  const notice = useLab((s) => s.linkNotice)
  if (!notice) return null
  return (
    <div className="link-notice" role={notice === 'loaded' ? 'status' : 'alert'}>
      <Link2 />
      <span>{t[notice]}</span>
      <button aria-label={t.dismiss} onClick={clearLinkNotice}>
        <X />
      </button>
    </div>
  )
}

export function ShareShot() {
  const locale = useLocale()
  const t = locale === 'id' ? id : en
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const [link, setLink] = useState('')
  const [status, setStatus] = useState<'copied' | 'manual'>()
  const free = useLab((s) => !!s.setup)
  const local = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(location.hostname)
  const preview = location.hostname.endsWith('.preview.chatgpt.site')
  function open() {
    const { setup, drill, zone, layout } = useLab.getState()
    setStatus(undefined)
    try {
      setLink(
        shotLink(
          location.href,
          setup && drill && drill !== 'far'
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
        className="share-trigger"
        onClick={open}
        aria-label={t.title}
        title={t.title}
        aria-haspopup="dialog"
      >
        <Share2 />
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
              aria-label={copy[locale].close}
              className="close"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
            <h2 id="share-title">{t.title}</h2>
            {link ? (
              <>
                <p>{free ? t.free : t.guided}</p>
                <label htmlFor="share-url">{t.field}</label>
                <textarea
                  id="share-url"
                  ref={field}
                  value={link}
                  readOnly
                  rows={free ? 5 : 3}
                  spellCheck={false}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button className="primary" onClick={copyLink}>
                  {status === 'copied' ? <Check /> : <Copy />}
                  {t.copy}
                </button>
                <div role="status">{status && t[status]}</div>
                <p>{t.privacy}</p>
                {(local || preview) && <p className="link-scope">{local ? t.local : t.preview}</p>}
              </>
            ) : (
              <p role="alert">{t.unavailable}</p>
            )}
          </article>
        </dialog>,
        document.body,
      )}
    </>
  )
}
