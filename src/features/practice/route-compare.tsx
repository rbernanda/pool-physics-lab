import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import type { StudioComparison } from '@/domain/studio'
import { format } from '@/shared/format'
import { useLocale } from '@/shared/i18n'
import { clearStudioRouteA } from '@/state/lab-store'

export function RouteCompareCard({ comparison }: { comparison: StudioComparison }) {
  const { t } = useTranslation('practice')
  const locale = useLocale()

  const formatPotted = (ids: string[], scratched: boolean) => {
    const base = ids.length ? ids.join(', ') : t('none')
    return scratched ? `${base} (${t('scratchShort')})` : base
  }

  return (
    <section className="route-compare" aria-label={t('routeCompareTitle')}>
      <div className="spread route-compare-head">
        <b>{t('routeCompareTitle')}</b>
        <button
          type="button"
          className="route-clear-btn"
          aria-label={t('clearRouteA')}
          onClick={clearStudioRouteA}
        >
          <X aria-hidden="true" />
          {t('clearRouteA')}
        </button>
      </div>
      <table>
        <thead>
          <tr>
            <th>{t('metricCol')}</th>
            <th className="ice">{t('routeA')}</th>
            <th>{t('routeB')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t('pottedMetric')}</td>
            <td>{formatPotted(comparison.pottedA, comparison.scratchedA)}</td>
            <td>{formatPotted(comparison.pottedB, comparison.scratchedB)}</td>
          </tr>
          <tr>
            <td>{t('railsMetric')}</td>
            <td>{comparison.cueRailsA}</td>
            <td>{comparison.cueRailsB}</td>
          </tr>
          {comparison.zoneDistA !== undefined && comparison.zoneDistB !== undefined && (
            <tr>
              <td>{t('zoneGapMetric')}</td>
              <td>{format(comparison.zoneDistA * 100, 1, locale)} cm</td>
              <td>{format(comparison.zoneDistB * 100, 1, locale)} cm</td>
            </tr>
          )}
          {comparison.nextBallId &&
            (comparison.nextCutA !== undefined || comparison.nextCutB !== undefined) && (
              <tr>
                <td>{t('nextCutMetric', { ball: comparison.nextBallId })}</td>
                <td>
                  {comparison.nextCutA !== undefined
                    ? `${format(comparison.nextCutA, 1, locale)}°`
                    : '–'}
                </td>
                <td>
                  {comparison.nextCutB !== undefined
                    ? `${format(comparison.nextCutB, 1, locale)}°`
                    : '–'}
                </td>
              </tr>
            )}
        </tbody>
      </table>
      {comparison.cueGapMeters !== undefined && comparison.cueGapDiamonds !== undefined && (
        <p className="route-gap-note">
          {t('cueStopGap', {
            cm: format(comparison.cueGapMeters * 100, 1, locale),
            diamonds: format(comparison.cueGapDiamonds, 2, locale),
          })}
        </p>
      )}
    </section>
  )
}
