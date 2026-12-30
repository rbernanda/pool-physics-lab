import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RailCount } from '@/domain/scenarios'
import { useLab } from '@/state/lab-store'
import { useLocale } from '@/shared/i18n'
import { format, signed } from '@/shared/format'
import { summarize, attemptsFor } from '@/domain/progress'
import { RailPicker } from './rail-picker'

export function ProgressDialog() {
  const { t } = useTranslation('prediction')
  const locale = useLocale()
  const [count, setCount] = useState<RailCount>(() => useLab.getState().layout.railCount ?? 2)
  const rows = attemptsFor(
    useLab((s) => s.attempts),
    count,
  )
  return (
    <>
      <h2>{t('progressTitle')}</h2>
      <RailPicker value={count} onChange={setCount} />
      <p>{count === 3 ? t('longIntro') : t('progressIntro')}</p>
      <table>
        <thead>
          <tr>
            <th>Spin</th>
            <th>{t('attempts')}</th>
            <th>{t('error')}</th>
            <th>Bias</th>
          </tr>
        </thead>
        <tbody>
          {(['all', 'right', 'left'] as const).map((type) => {
            const { mae, count, bias } = summarize(
              rows.filter((r) => type === 'all' || r.spin === type),
            )
            return (
              <tr key={type}>
                <td>{t(type)}</td>
                <td>{count}</td>
                <td>{count ? format(mae, 2, locale) : '–'}</td>
                <td>{count ? signed(bias, 2, locale) : '–'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className={rows.length ? undefined : 'empty-note'}>
        {rows.length ? t('counted') : t('noGuesses')} {t('local')}
      </p>
    </>
  )
}
