import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { loadJournal } from '@/features/validation/journal'
import { clipIdentity, isClipId } from './clip-id'
import type { Plan } from './trial'

type Check =
  | { id: string; issue?: never }
  | { id?: never; issue: 'checking' | 'duplicate' | 'failed' | 'example' }

/** Check only when the user opts in to a journal trial. Switching clips
 * unmounts the workspace, discarding any pending result. */
export function useClipCheck(file: File | null, enabled: boolean): Check {
  const [state, setState] = useState<Check>({ issue: 'checking' })
  useEffect(() => {
    if (!file || !enabled) return
    const controller = new AbortController()
    clipIdentity(file, controller.signal)
      .then((id) => {
        if (controller.signal.aborted) return
        if (!isClipId(id)) setState({ issue: 'example' })
        else if (loadJournal().entries.some((trial) => trial.video?.clipId === id))
          setState({ issue: 'duplicate' })
        else setState({ id })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ issue: 'failed' })
      })
    return () => controller.abort()
  }, [file, enabled])
  return state
}

export function TrialPlan({
  plan,
  check,
  change,
}: {
  plan: Plan
  check: Check
  change: (p: Plan) => void
}) {
  const { t } = useTranslation('video', { keyPrefix: 'trial' })
  const { t: v } = useTranslation('validation')
  return (
    <section className="clip-trial">
      <label>
        {t('purpose')}
        <select
          aria-label={t('purpose')}
          value={plan.purpose}
          onChange={(e) => change({ ...plan, purpose: e.target.value as Plan['purpose'] })}
        >
          <option value="analysis">{t('analysis')}</option>
          <option value="calibration">{v('calibration')}</option>
          <option value="holdout">{v('holdout')}</option>
        </select>
      </label>
      {plan.purpose === 'analysis' ? (
        <p>{t('intro')}</p>
      ) : check.issue ? (
        <p role="status">{t(check.issue)}</p>
      ) : (
        <>
          <p>{v('splitHint')}</p>
          <label className="clip-consent">
            <input
              type="checkbox"
              checked={plan.real}
              onChange={(e) => change({ ...plan, real: e.target.checked })}
            />
            {t('real')}
          </label>
          {(['equipment', 'surface'] as const).map((field) => (
            <label key={field}>
              {v(field)}
              <input
                type="text"
                maxLength={80}
                value={plan[field]}
                placeholder={field === 'equipment' ? v('equipmentHint') : v('surfaceHint')}
                onChange={(e) => change({ ...plan, [field]: e.target.value })}
              />
            </label>
          ))}
          <p>{t('privacy')}</p>
        </>
      )}
    </section>
  )
}
