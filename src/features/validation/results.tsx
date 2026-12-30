import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Repeat, Trash2 } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { modelVersion } from '@/physics/model'
import { practice } from '@/domain/practice'
import { compareRail } from '@/domain/rail-comparison'
import { format, formatDate } from '@/shared/format'
import {
  compareReadings,
  predictions,
  reading,
  summarizeTrials,
  summarizeVideoRails,
} from './analysis'
import { contactLabel } from './labels'
import { RailReport } from './rail-report'
import { ReadingsTable } from './readings-table'
import { SeriesSummary } from './series-summary'
import { TablePlan } from './table-plan'
import type { Trial } from './types'

type Props = {
  trial: Trial
  entries: Trial[]
  select: (id: string) => void
  repeat: () => void
  remove: () => void
}

export function Results({ trial, entries, select, repeat, remove }: Props) {
  const { t } = useTranslation('validation')
  const locale = useLocale()
  const [index, setIndex] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const { video } = trial
  const shot = useMemo(
    () => (trial.modelVersion === modelVersion ? practice(trial.setup) : undefined),
    [trial],
  )
  const expected = useMemo(() => (shot ? predictions(shot) : { contacts: [] }), [shot])
  const rows = compareReadings(trial, expected)
  const error = rows[index]
  const observed = reading(trial, error.marker)
  const model = reading(expected, error.marker)
  const stats = useMemo(
    () => summarizeTrials(entries, trial, expected, error.marker),
    [entries, trial, expected, error.marker],
  )
  const railStats = useMemo(() => summarizeVideoRails(entries, trial, shot), [entries, trial, shot])

  return (
    <div className="trial-layout">
      <section className="trial-side">
        <label>
          {t('trial')}
          <select value={trial.id} onChange={(e) => select(e.target.value)}>
            {entries.map((entry, i) => (
              <option key={entry.id} value={entry.id}>
                #{entries.length - i} · {t(entry.protocol)} · {t(entry.sample)}
                {entry.video && ' · ' + t('videoSource')}
              </option>
            ))}
          </select>
        </label>
        <p>
          <b>{t(trial.sample)}</b> · {formatDate(trial.dateMs, locale)} · {trial.modelVersion}
          <br />
          {trial.equipment} · {trial.surface}
          {!video && ' · ' + t('manualSource')}
        </p>
        {video && (
          <p className="trial-video">
            <b>{t('videoSource')}</b> · {t('videoCount')}
            <br />
            {t('videoStart')} F {video.strikeFrame} ·{' '}
            {format(video.fps, Number.isInteger(video.fps) ? 0 : 3, locale)} FPS
            <br />
            {t('videoRest')} · {video.frames.map(({ frame }) => 'F ' + frame).join(' → ')}
            {video.speed && (
              <>
                <br />
                {t('originalSpeed')} · {format(video.speed.originalSpeed, 3, locale)} m/s
                <br />
                {t('intervalSpeed')} (F {video.strikeFrame} → F {video.speed.endFrame}) ·{' '}
                {format(video.speed.average, 3, locale)} m/s
                <br />
                <b>{t('fittedSpeed')}</b> · {format(trial.setup.speed, 3, locale)} m/s
                {video.speed.firstContactFrame !== undefined && (
                  <>
                    <br />
                    {t('firstContactFrame')} · F {video.speed.firstContactFrame}
                  </>
                )}
              </>
            )}
          </p>
        )}
        <TablePlan
          setup={trial.setup}
          showLaunch
          shot={shot}
          measured={observed.position}
          predicted={error.status === 'match' ? model.position : undefined}
          uncertainty={trial.uncertaintyCm}
        />
        {!shot && <p role="status">{t('version')}</p>}
        {shot && shot.status !== 'rest' && <p role="status">{t('unresolved')}</p>}
      </section>
      <div className="trial-work">
        <label>
          {t('marker')}
          <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {rows.map(({ marker }, i) => (
              <option key={marker} value={i}>
                {typeof marker === 'number'
                  ? '#' + marker + ' · ' + contactLabel(trial.contacts[i].key, locale)
                  : t(marker)}
              </option>
            ))}
          </select>
        </label>
        <ReadingsTable
          observed={observed}
          model={model}
          error={error}
          radius={trial.uncertaintyCm}
        />
        {video?.rail && (
          <RailReport
            reading={video.rail}
            comparison={shot ? compareRail(video.rail, shot, video.fps) : undefined}
          />
        )}
        <SeriesSummary stats={stats} ball={model.key === 'ball'} rail={railStats} />
        {confirm && <p role="alert">{t('erase')}</p>}
        <div className="trial-actions">
          {confirm ? (
            <>
              <button type="button" onClick={() => setConfirm(false)}>
                {t('cancel')}
              </button>
              <button type="button" className="danger" onClick={remove}>
                <Trash2 aria-hidden="true" />
                {t('confirm')}
              </button>
            </>
          ) : (
            <>
              {shot && (
                <button type="button" className="primary" onClick={repeat}>
                  <Repeat aria-hidden="true" />
                  {video ? t('manualRepeat') : t('repeat')}
                </button>
              )}
              <button type="button" onClick={() => setConfirm(true)}>
                <Trash2 aria-hidden="true" />
                {t('delete')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
