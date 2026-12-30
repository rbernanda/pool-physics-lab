import { useTranslation } from 'react-i18next'
import { useLocale } from '@/shared/i18n'
import { format, signed } from '@/shared/format'
import type { RailSeriesSummary, Summary } from './analysis'
import { scalarFields, useScalarUnits } from './readings-table'

export function SeriesSummary({
  stats: s,
  ball,
  rail,
}: {
  stats: Summary
  ball: boolean
  rail?: RailSeriesSummary
}) {
  const { t } = useTranslation('validation')
  const locale = useLocale()
  const units = useScalarUnits(ball)
  const measured = scalarFields.filter((key) => s[key].n > 0)
  const railRows =
    rail && (rail.entry.n > 0 || rail.exit.n > 0)
      ? (
          [
            ['railEntry', rail.entry],
            ['railExit', rail.exit],
          ] as const
        ).filter(([, m]) => m.n > 0)
      : []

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
      {rail && rail.total > 0 && (
        <div className="rail-series">
          <h4>
            {t('railStats')} · {rail.total}
          </h4>
          <p>{t('railGroupHint')}</p>
          <div className="series-counts">
            <span>
              {t('matched')} <b>{rail.matched}</b>
            </span>
            <span>
              {t('mismatched')} <b>{rail.mismatched}</b>
            </span>
            <span>
              {t('missing')} <b>{rail.unavailable}</b>
            </span>
          </div>
          {railRows.length > 0 && (
            <table aria-label={t('railStats')}>
              <thead>
                <tr>
                  <th>{t('field')}</th>
                  <th>n</th>
                  <th>{t('bias')}</th>
                  <th>MAE</th>
                </tr>
              </thead>
              <tbody>
                {railRows.map(([key, m]) => (
                  <tr key={key}>
                    <th scope="row">{t(key)}</th>
                    <td>{m.n}</td>
                    <td>{signed(m.bias!, 2, locale)}</td>
                    <td>{format(m.mae!, 2, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  )
}
