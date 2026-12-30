import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { Activity } from 'lucide-react'
import { freeStart } from '@/domain/practice'
import { setDebugEnabled, useLab } from '@/state/lab-store'
import { DeflectionLab } from '@/features/deflection/deflection-lab'
import { Validation } from '@/features/validation/validation'
import { VideoLab } from '@/features/video/video-lab'
import './physics-lab.css'

export function PhysicsLab() {
  const { t } = useTranslation('lab')
  const { setup, debugEnabled } = useLab(
    useShallow((s) => ({ setup: s.setup, debugEnabled: s.debugEnabled })),
  )
  const activeSetup = setup ?? freeStart()

  return (
    <main id="workspace" className="physics-lab-page">
      <header className="physics-lab-head">
        <h1>{t('title')}</h1>
        <p>{t('subtitle')}</p>
      </header>

      <section className="physics-lab-tools" aria-label={t('toolsHeading')}>
        <article className="lab-item">
          <div className="lab-item-copy">
            <h2>{t('deflection.title')}</h2>
            <p>{t('deflection.desc')}</p>
          </div>
          <div className="lab-item-action">
            <DeflectionLab />
          </div>
        </article>

        <article className="lab-item">
          <div className="lab-item-copy">
            <h2>{t('validation.title')}</h2>
            <p>{t('validation.desc')}</p>
          </div>
          <div className="lab-item-action">
            <Validation setup={activeSetup} />
          </div>
        </article>

        <article className="lab-item">
          <div className="lab-item-copy">
            <h2>{t('video.title')}</h2>
            <p>{t('video.desc')}</p>
          </div>
          <div className="lab-item-action">
            <VideoLab setup={activeSetup} />
          </div>
        </article>
      </section>

      <section className="physics-lab-setting" aria-label={t('debugSetting.heading')}>
        <div className="lab-setting-copy">
          <h2>
            <Activity aria-hidden="true" />
            {t('debugSetting.title')}
          </h2>
          <p>{t('debugSetting.desc')}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={debugEnabled}
          aria-label={t('debugSetting.toggleLabel')}
          className={debugEnabled ? 'lab-switch on' : 'lab-switch'}
          onClick={() => setDebugEnabled(!debugEnabled)}
        >
          <span className="lab-switch-thumb" aria-hidden="true" />
          <span className="lab-switch-text">
            {debugEnabled ? t('debugSetting.on') : t('debugSetting.off')}
          </span>
        </button>
      </section>
    </main>
  )
}
