import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import type { ContactKey } from './types'
import { contactLabel } from './labels'
import type { ContactDraft } from './draft'
import { MeasureField } from './measure-field'

const contactKeys: ContactKey[] = ['ball']
for (const id of ['cue', 'object'] as const)
  for (const kind of ['rail', 'pocket'] as const)
    for (const rail of ['left', 'right', 'near', 'far'] as const)
      contactKeys.push(`${id}:${kind}:${rail}`)

type Props = {
  row: ContactDraft
  index: number
  update: (patch: Partial<ContactDraft>) => void
  remove: () => void
}

export function ContactForm({ row, index, update, remove }: Props) {
  const { t } = useTranslation('validation')
  const locale = useLocale()
  const ball = row.key === 'ball'
  const name = (label: string) => label + ' #' + (index + 1)

  return (
    <fieldset className="trial-contact">
      <legend>
        {t('event')} #{index + 1}
      </legend>
      <div className="contact-id">
        <MeasureField
          label={t('order')}
          name={name(t('order'))}
          value={row.order}
          update={(order) => update({ order })}
        />
        <label>
          {t('event')}
          <select
            aria-label={name(t('event'))}
            value={row.key}
            onChange={(e) => update({ key: e.target.value as ContactKey, exitAngle: '' })}
          >
            <option value="" disabled>
              {t('select')}
            </option>
            {contactKeys.map((key) => (
              <option key={key} value={key}>
                {contactLabel(key, locale)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" aria-label={name(t('remove'))} onClick={remove}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>
      {row.key.includes(':pocket:') && <p>{t('pocketHelp')}</p>}
      <div className="measure-pair">
        <MeasureField
          label="X (cm)"
          name={name('X (cm)')}
          value={row.x}
          update={(x) => update({ x })}
        />
        <MeasureField
          label="Y (cm)"
          name={name('Y (cm)')}
          value={row.y}
          update={(y) => update({ y })}
        />
      </div>
      <details>
        <summary>
          {t('entry')} · {t('optional')}
        </summary>
        <div className="measure-pair">
          <MeasureField
            label={t('entrySpeed') + ' (m/s)'}
            name={name(t('entrySpeed'))}
            value={row.entrySpeed}
            update={(entrySpeed) => update({ entrySpeed })}
          />
          <MeasureField
            label={t('entryAngle') + ' (°)'}
            name={name(t('entryAngle'))}
            value={row.entryAngle}
            update={(entryAngle) => update({ entryAngle })}
          />
          <MeasureField
            label={t('spinZ') + ' (RPM)'}
            name={name(t('spinZ'))}
            signed
            value={row.spinZ}
            update={(spinZ) => update({ spinZ })}
          />
          {row.key && !row.key.includes(':pocket:') && (
            <MeasureField
              label={(ball ? t('throw') : t('rebound')) + ' (°)'}
              name={name(ball ? t('throw') : t('rebound'))}
              signed={ball}
              value={row.exitAngle}
              update={(exitAngle) => update({ exitAngle })}
            />
          )}
        </div>
        <p>{t('angleHelp')}</p>
      </details>
    </fieldset>
  )
}
