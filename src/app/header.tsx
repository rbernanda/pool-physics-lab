import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Globe,
  Target,
  SlidersHorizontal,
  ChartNoAxesColumn,
  CircleHelp,
  Sun,
  Moon,
  X,
} from 'lucide-react'
import { initial } from '@/domain/scenarios'
import { useLab, changeLayout, closeDebug, selectDrill } from '@/state/lab-store'
import { useLocale, setLocale } from '@/shared/i18n'
import { useTheme, toggleTheme } from '@/shared/theme'
import { ShareShot } from '@/features/sharing/shot-sharing'
import { ProgressDialog } from '@/features/prediction/progress-dialog'
import { HelpDialog } from './help-dialog'

function Logo() {
  return (
    <div className="logo">
      <svg viewBox="0 0 48 44" width="38" height="34" aria-hidden="true">
        <path
          d="M3 13H26M2 22H21M7 31H20"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          opacity="0.72"
        />
        <circle cx="28" cy="22" r="18" fill="currentColor" />
        <circle cx="28" cy="22" r="10.5" fill="var(--surface-header)" />
        <text
          x="28"
          y="27.5"
          fontSize="16"
          fontWeight="800"
          fontFamily="Georgia, serif"
          textAnchor="middle"
          fill="currentColor"
          transform="rotate(14 28 22)"
        >
          8
        </text>
      </svg>
      <span>Pool Physics Lab</span>
    </div>
  )
}

export function Header() {
  const { t } = useTranslation('app')
  const locale = useLocale()
  const theme = useTheme()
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
      <a href="#workspace" className="skip-link">
        {t('skipToMain')}
      </a>
      <div className="bar">
        <Logo />
        <div className="nav-cluster">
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
          </nav>
          <div className="session-actions">
            <ShareShot />
            <button
              type="button"
              className="progress-btn"
              aria-label={t('progress')}
              title={t('progress')}
              onClick={() => open('progress')}
            >
              <ChartNoAxesColumn aria-hidden="true" />
              <span>{t('progress')}</span>
            </button>
          </div>
        </div>
        <div className="actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={theme === 'dark' ? t('themeLight') : t('themeDark')}
            title={theme === 'dark' ? t('themeLight') : t('themeDark')}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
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
          <button
            type="button"
            className="icon-btn"
            aria-label={t('help')}
            title={t('help')}
            onClick={() => open('help')}
          >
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
