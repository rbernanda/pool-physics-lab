import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Gauge, Undo2 } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import { measureSpeed, speedEvidence, type SpeedEvidence, type SpeedInput } from '@/domain/speed'
import type { Transport } from './transport'

export type AppliedSpeed = { speed: number; evidence: SpeedEvidence }
export type Interval = { endFrame?: number; firstContactFrame?: number }

type Props = Pick<SpeedInput, 'setup' | 'marks' | 'strikeFrame' | 'uncertaintyCm'> & {
  player: Transport
  top: () => void
  canMark: boolean
  interval: Interval
  select: (interval: Interval) => void
  applied?: AppliedSpeed
  change: (applied?: AppliedSpeed) => void
}

export function SpeedPanel({
  setup,
  marks,
  strikeFrame,
  uncertaintyCm,
  player,
  top,
  canMark,
  interval,
  select,
  applied,
  change,
}: Props) {
  const { t } = useTranslation('video', { keyPrefix: 'speedPanel' })
  const { t: v } = useTranslation('validation')
  const locale = useLocale()
  const n = (value: number, digits = 2) => format(value, digits, locale)
  const { fps, frame } = player
  const ends = useMemo(
    () =>
      marks.flatMap((m) => {
        const f = Math.round(m.time * fps)
        return 'position' in m && f > strikeFrame ? [f] : []
      }),
    [marks, fps, strikeFrame],
  )
  const firstContactFrame = interval.firstContactFrame
  const endFrame =
    applied?.evidence.endFrame ??
    (interval.endFrame && ends.includes(interval.endFrame)
      ? interval.endFrame
      : (ends.find((f) => f >= strikeFrame + 2) ?? ends[0]))
  // An absent endpoint still lets the checker guide the user to the strike mark.
  const input = useMemo<SpeedInput>(
    () => ({
      setup,
      marks,
      fps,
      strikeFrame,
      endFrame: endFrame ?? strikeFrame + 2,
      uncertaintyCm,
      firstContactFrame,
    }),
    [setup, marks, fps, strikeFrame, endFrame, uncertaintyCm, firstContactFrame],
  )
  const check = useMemo(() => measureSpeed(input), [input])
  // Consent is tied to these observations. Scrubbing keeps it, edits invalidate it.
  const [confirmed, confirm] = useState<SpeedInput>()
  const result = check.ok ? check.value : undefined
  const evidence = speedEvidence(input, check)
  const jump = (f: number) => (
    <button
      type="button"
      aria-label={t('jump') + ' ' + f}
      onClick={() => {
        player.seek(f)
        top()
      }}
    >
      F {f}
    </button>
  )
  const range = ([low, high]: [number, number]) => n(low) + '–' + n(high) + ' m/s'
  return (
    <details className="clip-speed">
      <summary>
        <Gauge size={18} aria-hidden="true" />
        {v('speed')}
        <b>
          {applied ? t('source') : t('manual')} · {n(applied?.speed ?? setup.speed)} m/s
        </b>
      </summary>
      <div className="clip-trial">
        <div className="clip-row">
          {jump(strikeFrame)}
          {endFrame !== undefined && (
            <>
              <span>→</span>
              <select
                aria-label={t('select')}
                value={endFrame}
                disabled={!!applied}
                onChange={(e) => select({ ...interval, endFrame: Number(e.target.value) })}
              >
                {ends.map((f) => (
                  <option key={f} value={f}>
                    {t('select')} · {f}
                  </option>
                ))}
              </select>
              {jump(endFrame)}
            </>
          )}
        </div>
        {!check.ok && <p role="status">{t(check.reason)}</p>}
        {check.ok && result && (
          <>
            <div className="spread clip-speed-average">
              {v('intervalSpeed')}
              <b>{n(result.average, 3)} m/s</b>
            </div>
            <div className="clip-speed-ranges">
              <b>
                {n(check.distanceM * 100)} cm / {n(result.duration, 3)} s
              </b>
              <div className="spread">
                {t('position')}
                <span>{range(result.position)}</span>
              </div>
              <div className="spread">
                {t('timing')}
                <span>{range(result.timing)}</span>
              </div>
              <p>{t('bounds')}</p>
            </div>
            {result.launch === undefined ? (
              <p role="status">{result.position[0] === 0 ? t('tiny') : t('range')}</p>
            ) : (
              <>
                <div className="spread clip-speed-estimate">
                  {v('fittedSpeed')}
                  <b>{n(result.launch, 3)} m/s</b>
                </div>
                <p>
                  {result.launch < result.average ? t('faster') : t('slower')} {t('model')}
                </p>
              </>
            )}
          </>
        )}
        {applied ? (
          <>
            <p>
              {v('originalSpeed')} · {n(setup.speed)} m/s. {t('applied')}
            </p>
            <button type="button" className="clip-alt" onClick={() => change()}>
              <Undo2 aria-hidden="true" />
              {t('restore')}
            </button>
          </>
        ) : (
          <>
            <div className="clip-row">
              {firstContactFrame === undefined ? (
                <>
                  <button
                    type="button"
                    disabled={!canMark}
                    onClick={() => select({ ...interval, firstContactFrame: frame })}
                  >
                    {v('firstContactFrame')}
                  </button>
                  <b>F {frame}</b>
                </>
              ) : (
                <>
                  <span>
                    {v('firstContactFrame')} · F {firstContactFrame}
                  </span>
                  <button type="button" onClick={() => select({ endFrame })}>
                    {t('clear')}
                  </button>
                </>
              )}
            </div>
            {firstContactFrame === undefined && <p>{t('cutoff')}</p>}
            {evidence && (
              <>
                <label className="clip-consent">
                  <input
                    type="checkbox"
                    checked={confirmed === input}
                    onChange={(e) => confirm(e.target.checked ? input : undefined)}
                  />
                  {t('confirm')}
                </label>
                <button
                  type="button"
                  className="primary"
                  disabled={confirmed !== input || player.playing || player.seeking}
                  onClick={() => {
                    if (result?.launch === undefined || confirmed !== input) return
                    select({ endFrame, firstContactFrame })
                    change({ speed: result.launch, evidence })
                    confirm(undefined)
                  }}
                >
                  {t('apply')}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </details>
  )
}

export function SpeedInfo({
  evidence,
  speed,
  origin,
  review = false,
}: AppliedSpeed & { origin: number; review?: boolean }) {
  const { t } = useTranslation('video', { keyPrefix: 'speedPanel' })
  const { t: v } = useTranslation('validation')
  const locale = useLocale()
  const n = (value: number) => format(value, 3, locale) + ' m/s'
  return (
    <div className="clip-speed-info clip-trial">
      <div className="spread">
        {v('fittedSpeed')}
        <b>{n(speed)}</b>
      </div>
      <p>
        F {origin} → F {evidence.endFrame} · {v('intervalSpeed')} {n(evidence.average)} ·{' '}
        {v('originalSpeed')} {n(evidence.originalSpeed)}
        {evidence.firstContactFrame !== undefined && (
          <>
            {' '}
            · {v('firstContactFrame')} F {evidence.firstContactFrame}
          </>
        )}
      </p>
      <p>{review ? t('review') : t('independent')}</p>
    </div>
  )
}
