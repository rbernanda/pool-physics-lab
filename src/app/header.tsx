import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Globe, Target, SlidersHorizontal, ChartNoAxesColumn, CircleHelp, X } from 'lucide-react'
import { initial } from '@/domain/scenarios'
import { useLab, changeLayout, closeDebug, selectDrill } from '@/state/lab-store'
import { useLocale, setLocale } from '@/shared/i18n'
import { ShareShot } from '@/features/sharing/shot-sharing'
import { ProgressDialog } from '@/features/prediction/progress-dialog'
import { HelpDialog } from './help-dialog'

function Logo() {
  return (
    <div className="logo">
      <svg viewBox="0 0 48 44" width="41" height="38" aria-hidden="true">
        <path
          d="M3 13H31M2 22H24M7 31H22"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="27" cy="22" r="19" fill="currentColor" />
        <circle cx="27" cy="22" r="11" fill="#131519" />
        <text
          x="27"
          y="28"
          fontSize="18"
          fontWeight="900"
          textAnchor="middle"
          fill="currentColor"
          transform="rotate(17 27 22)"
        >
          8
        </text>
      </svg>
      Pool Physics Lab
    </div>
  )
}

export function Header() {
  const { t } = useTranslation('app')
  const locale = useLocale()
  const drill = useLab((s) => s.drill)
  const dialog = useRef<HTMLDialogElement>(null)
  const [modal, setModal] = useState<'progress' | 'help'>()
  const [session, setSession] = useState(0)

  function open(kind: 'progress' | 'help') {
    setSession((s) => s + 1)
    setModal(kind)
    dialog.current?.showModal()
  }

  return (
    <header>
      <div className="bar">
        <Logo />
        <nav aria-label={t('nav')}>
          <button
            type="button"
            className={!drill ? 'active' : ''}
            aria-current={!drill ? 'page' : undefined}
            onClick={() => {
              if (drill) changeLayout(initial)
              else closeDebug()
            }}
          >
            <Target aria-hidden="true" />
            {t('predict')}
          </button>
          <button
            type="button"
            className={drill ? 'active' : ''}
            aria-current={drill ? 'page' : undefined}
            onClick={() => {
              if (!drill) selectDrill('cut')
              else closeDebug()
            }}
          >
            <SlidersHorizontal aria-hidden="true" />
            {t('practice')}
          </button>
          <ShareShot />
        </nav>
        <div className="actions">
          <button type="button" aria-label={t('progress')} onClick={() => open('progress')}>
            <ChartNoAxesColumn aria-hidden="true" />
            <span>{t('progress')}</span>
          </button>
          <label className="language">
            <Globe aria-hidden="true" />
            <span>{locale.toUpperCase()}</span>
            <select
              aria-label={t('language')}
              value={locale}
              onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'id')}
            >
              <option lang="id" value="id">
                Bahasa Indonesia
              </option>
              <option lang="en" value="en">
                English
              </option>
            </select>
          </label>
          <button type="button" aria-label={t('help')} onClick={() => open('help')}>
            <CircleHelp aria-hidden="true" />
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        onClose={() => setModal(undefined)}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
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
          {modal === 'progress' ? (
            <ProgressDialog key={session} />
          ) : modal === 'help' ? (
            <HelpDialog />
          ) : null}
        </article>
      </dialog>
    </header>
  )
}
