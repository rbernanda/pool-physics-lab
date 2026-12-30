import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import type { RailCount } from '@/domain/scenarios'
import { trackIds } from '@/domain/curriculum'
import { trackProgressSummary } from '@/domain/curriculum-progress'
import { useLab } from '@/state/lab-store'
import { useLocale } from '@/shared/i18n'
import { format, signed } from '@/shared/format'
import { summarize, attemptsFor } from '@/domain/progress'
import { RailPicker } from './rail-picker'

export function ProgressDialog() {
  const { t } = useTranslation(['prediction', 'curriculum'])
  const locale = useLocale()
  const [count, setCount] = useState<RailCount>(() => useLab.getState().layout.railCount ?? 2)
  const { attempts, curriculumRecords } = useLab(
    useShallow((s) => ({ attempts: s.attempts, curriculumRecords: s.curriculumRecords })),
  )
  const rows = attemptsFor(attempts, count)

  return (
    <>
      <h2>{t('prediction:progressTitle')}</h2>

      <section aria-label={t('curriculum:progressHeading')}>
        <h3>{t('curriculum:progressHeading')}</h3>
        <table>
          <thead>
            <tr>
              <th>{t('curriculum:trackCol')}</th>
              <th>{t('curriculum:status.completed')}</th>
              <th>{t('curriculum:status.mastered')}</th>
            </tr>
          </thead>
          <tbody>
            {trackIds.map((trackId) => {
              const summary = trackProgressSummary(trackId, curriculumRecords, attempts)
              return (
                <tr key={trackId}>
                  <td>{t(`curriculum:tracks.${trackId}.title`)}</td>
                  <td>
                    {summary.completed} / {summary.total}
                  </td>
                  <td>
                    {summary.mastered} / {summary.total}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <h3>{t('prediction:sidespinAccuracy')}</h3>
      <RailPicker value={count} onChange={setCount} />
      <p>{count === 3 ? t('prediction:longIntro') : t('prediction:progressIntro')}</p>
      <table>
        <thead>
          <tr>
            <th>Spin</th>
            <th>{t('prediction:attempts')}</th>
            <th>{t('prediction:error')}</th>
            <th>Bias</th>
          </tr>
        </thead>
        <tbody>
          {(['all', 'right', 'left'] as const).map((type) => {
            const {
              mae,
              count: n,
              bias,
            } = summarize(rows.filter((r) => type === 'all' || r.spin === type))
            return (
              <tr key={type}>
                <td>{t(`prediction:${type}`)}</td>
                <td>{n}</td>
                <td>{n ? format(mae, 2, locale) : '–'}</td>
                <td>{n ? signed(bias, 2, locale) : '–'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className={rows.length ? undefined : 'empty-note'}>
        {rows.length ? t('prediction:counted') : t('prediction:noGuesses')} {t('prediction:local')}
      </p>
    </>
  )
}
