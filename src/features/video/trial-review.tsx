import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, Save } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import type { Result } from '@/physics/model'
import type { Setup } from '@/domain/practice'
import { format } from '@/shared/format'
import { createId } from '@/shared/id'
import { restSpanSeconds, type RestCheck } from '@/domain/video-rest'
import type { RailReading } from '@/domain/rail'
import type { SpeedEvidence } from '@/domain/speed'
import { predictions, compareReadings } from '@/features/validation/analysis'
import { addTrial, loadJournal } from '@/features/validation/journal'
import { RailReport } from '@/features/validation/rail-report'
import type { Trial } from '@/features/validation/types'
import { ValidationDialog } from '@/features/validation/validation-dialog'
import { SpeedInfo } from './speed-panel'
import type { Transport } from './transport'
import { matchingProtocol, videoTrial, type Plan } from './trial'

export type Receipt = { trial: Trial; temporary: boolean; unsupported: boolean }

export function RestStatus({ check, fps }: { check: RestCheck; fps: number }) {
  const { t } = useTranslation('video', { keyPrefix: 'trial' })
  const { t: common } = useTranslation('common')
  const locale = useLocale()
  const gap = Math.ceil(fps * restSpanSeconds)
  return (
    <div className="clip-trial">
      <h3>
        {check.ok && <Check aria-hidden="true" />}
        {t('rest')}
      </h3>
      {check.ok ? (
        <p>
          {t('spread')} · {format(check.spreadCm, 2, locale)} cm
        </p>
      ) : (
        <>
          <p>{t(check.reason)}</p>
          <p>
            {t('span')} · {format(restSpanSeconds, 2, locale)} s ({gap}{' '}
            {common('frame', { count: gap })})
          </p>
        </>
      )}
    </div>
  )
}

type ReviewProps = {
  plan: Plan
  clipId?: string
  origin: number
  radius: number
  setup: Setup
  speed?: SpeedEvidence
  rail?: RailReading
  player: Transport
  check: Extract<RestCheck, { ok: true }>
  back: () => void
  done: (data: Receipt) => void
  top: () => void
}
export function TrialReview({
  plan,
  clipId,
  origin,
  radius,
  setup,
  speed,
  rail,
  player: p,
  check,
  back,
  done,
  top,
}: ReviewProps) {
  const { t } = useTranslation('video', { keyPrefix: 'trial' })
  const { t: v } = useTranslation('validation')
  const locale = useLocale()
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState<'duplicate' | 'invalid'>()
  const { frames, spreadCm } = check
  const n = (value: number) => format(value, 2, locale)
  function save() {
    if (!confirmed || p.playing || p.seeking) return
    const trial = videoTrial(
      plan,
      clipId,
      setup,
      p.fps,
      origin,
      radius,
      frames,
      createId(),
      Date.now(),
      speed,
      rail,
    )
    if (!trial) return setError('invalid')
    const before = loadJournal()
    const log = addTrial(before, trial)
    if (log === before) return setError('duplicate')
    done({ trial, temporary: log.temporary, unsupported: log.unsupported })
  }
  return (
    <>
      <h3>{t('reviewTitle')}</h3>
      <div className="clip-trial">
        <b>
          {v(matchingProtocol(setup))} · {n(setup.speed)} m/s · {p.rate} FPS
        </b>
        <p>
          {plan.equipment} · {plan.surface}
        </p>
        <table>
          <thead>
            <tr>
              <th>Frame</th>
              <th>X (cm)</th>
              <th>Y (cm)</th>
            </tr>
          </thead>
          <tbody>
            {frames.map(({ frame, position }) => (
              <tr key={frame} aria-current={p.frame === frame}>
                <td>
                  <button
                    type="button"
                    className="clip-alt"
                    aria-label={t('reviewFrame') + ' ' + frame}
                    onClick={() => {
                      p.seek(frame)
                      top()
                    }}
                  >
                    F {frame}
                  </button>
                </td>
                <td>{n(position.x * 100)}</td>
                <td>{n(position.y * 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="spread">
          {t('spread')}
          <b>{n(spreadCm)} cm</b>
        </div>
        <div className="spread">
          {v('uncertainty')}
          <b>± {n(radius)} cm</b>
        </div>
        <p>{t('last')}</p>
      </div>
      {speed && <SpeedInfo speed={setup.speed} evidence={speed} origin={origin} review />}
      {rail && <RailReport reading={rail} diagram={false} />}
      <label className="clip-consent">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        {t('stopped')}
      </label>
      {error && <p role="alert">{t(error)}</p>}
      <button
        type="button"
        className="primary"
        disabled={!confirmed || p.playing || p.seeking || !!error}
        onClick={save}
      >
        <Save aria-hidden="true" />
        {v('save')}
      </button>
      <button type="button" className="clip-alt" onClick={back}>
        {t('release')}
      </button>
    </>
  )
}

/** Show the rest-to-rest comparison separately from the timed video errors. */
export function TrialReceipt({
  data,
  shot,
  player,
  onRemoved,
}: {
  data: Receipt
  shot: Result
  player: Transport
  onRemoved: () => void
}) {
  const [open, setOpen] = useState(false)
  const { trial, temporary, unsupported } = data
  const { t } = useTranslation('video', { keyPrefix: 'trial' })
  const { t: v } = useTranslation('validation')
  const locale = useLocale()
  const [finish] = compareReadings(trial, predictions(shot))
  return (
    <section className="clip-trial">
      <h3>
        <Check aria-hidden="true" />
        {temporary ? t('temporary') : t('saved')}
      </h3>
      {temporary && (
        <p role="status">
          {unsupported && v('unsupported')} {v('temporary')}
        </p>
      )}
      <div className="spread">
        {t('finish')}
        <b>
          {finish.distanceCm !== undefined
            ? format(finish.distanceCm, 2, locale) + ' cm'
            : v(finish.status)}
        </b>
      </div>
      <p>{t('hint')}</p>
      <button
        type="button"
        className="clip-alt"
        onClick={() => {
          if (player.playing) player.toggle()
          setOpen(true)
        }}
      >
        {t('open')}
        <ArrowRight aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <ValidationDialog
            setup={trial.setup}
            initialTrial={trial.id}
            close={() => {
              setOpen(false)
              if (!loadJournal().entries.some((entry) => entry.id === trial.id)) onRemoved()
            }}
          />,
          document.body,
        )}
    </section>
  )
}
