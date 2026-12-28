import { useTranslation } from 'react-i18next'
import type { RailCount } from '@/domain/scenarios'
import './prediction.css'

export function RailPicker({
  value,
  onChange,
}: {
  value: RailCount
  onChange: (n: RailCount) => void
}) {
  const { t } = useTranslation('prediction')
  return (
    <div className="rail-picker" role="group" aria-label={t('mode')}>
      {([2, 3] as const).map((n) => (
        <button
          type="button"
          key={n}
          aria-pressed={n === value}
          onClick={() => {
            if (n !== value) onChange(n)
          }}
        >
          {n === 2 ? t('second') : t('third')}
        </button>
      ))}
    </div>
  )
}
