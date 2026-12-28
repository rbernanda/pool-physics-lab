import { useTranslation } from 'react-i18next'

type Props = {
  label: string
  name?: string
  value: string
  update: (text: string) => void
  signed?: boolean
  disabled?: boolean
}

export function MeasureField({ label, name = label, value, update, signed, disabled }: Props) {
  const { t } = useTranslation('validation')
  return (
    <div className="measure-field">
      <label>
        {label}
        <input
          type="text"
          inputMode="decimal"
          disabled={disabled}
          aria-label={name}
          value={value}
          maxLength={24}
          placeholder="–"
          onChange={(e) => update(e.target.value)}
        />
      </label>
      {signed && (
        <button
          type="button"
          aria-label={t('changeSign') + ' ' + name}
          onClick={() =>
            update(value.startsWith('-') ? value.slice(1) : '-' + value.replace(/^\+/, ''))
          }
        >
          ±
        </button>
      )}
    </div>
  )
}
