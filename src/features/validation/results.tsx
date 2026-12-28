import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Repeat, Trash2 } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { modelVersion } from '@/physics/model'
import { practice } from '@/domain/practice'
import { format, formatDate, signed } from '@/shared/format'
import {
  compareReadings,
  predictions,
  reading,
  summarizeTrials,
  withinUncertainty,
  type Comparison,
  type Reading,
  type Summary,
} from './analysis'
import { contactLabel } from './labels'
import { RailReport } from '@/features/video/rail-report'
import { compareRail } from '@/features/video/rail-comparison'
import { TablePlan } from './table-plan'
import type { Trial } from './types'

function useUnits(ball: boolean) {
  const { t } = useTranslation('validation')
  return {
    entrySpeed: t('entrySpeed') + ' (m/s)',
    entryAngle: t('entryAngle') + ' (°)',
    spinZ: t('spinZ') + ' (RPM)',
    exitAngle: (ball ? t('throw') : t('rebound')) + ' (°)',
  }
}
const fields = ['entrySpeed', 'entryAngle', 'spinZ', 'exitAngle'] as const

/** Center on the measurement. The model offset negates measured-minus-model,
 * then the SVG vertical axis reverses Y again. The radius sets the local scale. */
function PositionDetail({ dx, dy, radius }: { dx: number; dy: number; radius: number }) {
  const scale = 22 / Math.max(radius, Math.hypot(dx, dy))
  const cx = -dx * scale
  const cy = dy * scale
  return (
    <svg className="position-detail" aria-hidden="true" viewBox="-28 -28 56 56">
      <circle r={radius * scale} fill="#67eeff18" stroke="#67eeff" strokeWidth="1.2" />
      <path d={`M0 0L${cx} ${cy}`} stroke="#f8ffff" strokeDasharray="2 2" />
      <circle cx={cx} cy={cy} r="4" stroke="#bdf75d" fill="#14200a" strokeWidth="1.8" />
      <path d="M-7 0H7 M0 -7V7" stroke="#67eeff" strokeWidth="1.6" />
    </svg>
  )
}

function Readings({
  observed,
  model,
  error,
  radius,
}: {
  observed: Reading
  model: Reading
  error: Comparison
  radius: number
}) {
  const { t } = useTranslation('validation')
  const locale = useLocale()
  const units = useUnits(observed.key === 'ball')
  const number = (n?: number, delta = false) =>
    n === undefined ? '—' : (delta ? signed : format)(n, 2, locale)
  const name = ({ key }: Reading) =>
    !key ? '—' : key === 'rest' || key === 'pocket' ? t(key) : contactLabel(key, locale)
  const distance = error.distanceCm
  const inside = distance !== undefined && withinUncertainty(distance, radius)
  const match = error.status === 'match'
  const outcome = match && typeof error.marker === 'number' ? t('sameContact') : t(error.status)
  return (
    <>
      <div
        className={
          'trial-outcome' + (inside || (match && distance === undefined) ? '' : ' caution')
        }
      >
        {distance === undefined ? (
          <b>{outcome}</b>
        ) : (
          <>
            <PositionDetail dx={error.dxCm!} dy={error.dyCm!} radius={radius} />
            <div>
              <strong>{number(distance)} cm</strong>
              <b>{inside ? t('inside') : t('outside')}</b>
            </div>
            <span>± {number(radius)} cm</span>
          </>
        )}
      </div>
      {!match && <p>{t('mismatchHint')}</p>}
      <table>
        <thead>
          <tr>
            <th>{t('field')}</th>
            <th className="ice">{t('measured')}</th>
            <th className="chosen">{t('model')}</th>
            <th>{t('error')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{typeof error.marker === 'number' ? t('event') : t('rests')}</th>
            <td>{name(observed)}</td>
            <td>{name(model)}</td>
            <td>—</td>
          </tr>
          {(observed.position || model.position) &&
            (['x', 'y'] as const).map((axis) => (
              <tr key={axis}>
                <th scope="row">{axis.toUpperCase()} (cm)</th>
                <td>{number(observed.position && observed.position[axis] * 100)}</td>
                <td>{number(model.position && model.position[axis] * 100)}</td>
                <td>{number(axis === 'x' ? error.dxCm : error.dyCm, true)}</td>
              </tr>
            ))}
          {fields.map(
            (key) =>
              observed[key] !== undefined && (
                <tr key={key}>
                  <th scope="row">{units[key]}</th>
                  <td>{number(observed[key])}</td>
                  <td>
                    {number(
                      key === 'exitAngle' && (observed.key === 'ball') !== (model.key === 'ball')
                        ? undefined
                        : model[key],
                    )}
                  </td>
                  <td>{number(error[key], true)}</td>
                </tr>
              ),
          )}
        </tbody>
      </table>
      <p>
        {t('difference')} {distance !== undefined && t('positionHint')}
      </p>
    </>
  )
}

function Series({ stats: s, ball }: { stats: Summary; ball: boolean }) {
  const { t } = useTranslation('validation')
  const locale = useLocale()
  const units = useUnits(ball)
  const measured = fields.filter((key) => s[key].n > 0)
  return (
    <section className="trial-series">
      <h3>
        {t('stats')} · {s.total}
      </h3>
      <p>{t('groupHint')}</p>
      <div className="series-counts">
        <span>
          {t('matched')} <b>{s.matched}</b>
        </span>
        <span>
          {t('mismatched')} <b>{s.mismatched}</b>
        </span>
        <span>
          {t('missing')} <b>{s.unavailable}</b>
        </span>
      </div>
      {s.n > 0 && (
        <dl>
          <div>
            <dt>{t('count')}</dt>
            <dd>{s.n}</dd>
          </div>
          <div>
            <dt>{t('within')}</dt>
            <dd>
              {s.within} / {s.n}
            </dd>
          </div>
          <div>
            <dt>{t('mean')}</dt>
            <dd>{format(s.meanDistanceCm!, 2, locale)} cm</dd>
          </div>
          <div>
            <dt>RMSE</dt>
            <dd>{format(s.rmseCm!, 2, locale)} cm</dd>
          </div>
          <div>
            <dt>{t('bias')} X</dt>
            <dd>{signed(s.biasXCm!, 2, locale)} cm</dd>
          </div>
          <div>
            <dt>{t('bias')} Y</dt>
            <dd>{signed(s.biasYCm!, 2, locale)} cm</dd>
          </div>
        </dl>
      )}
      {measured.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>{t('field')}</th>
              <th>n</th>
              <th>{t('bias')}</th>
              <th>MAE</th>
            </tr>
          </thead>
          <tbody>
            {measured.map((key) => (
              <tr key={key}>
                <th scope="row">{units[key]}</th>
                <td>{s[key].n}</td>
                <td>{signed(s[key].bias!, 2, locale)}</td>
                <td>{format(s[key].mae!, 2, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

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
        <Readings observed={observed} model={model} error={error} radius={trial.uncertaintyCm} />
        {video?.rail && (
          <RailReport
            reading={video.rail}
            comparison={shot ? compareRail(video.rail, shot, video.fps) : undefined}
          />
        )}
        <Series stats={stats} ball={model.key === 'ball'} />
        {confirm && <p role="alert">{t('erase')}</p>}
        <div className="trial-actions">
          {confirm ? (
            <>
              <button onClick={() => setConfirm(false)}>{t('cancel')}</button>
              <button className="danger" onClick={remove}>
                <Trash2 />
                {t('confirm')}
              </button>
            </>
          ) : (
            <>
              {shot && (
                <button className="primary" onClick={repeat}>
                  <Repeat />
                  {video ? t('manualRepeat') : t('repeat')}
                </button>
              )}
              <button onClick={() => setConfirm(true)}>
                <Trash2 />
                {t('delete')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
