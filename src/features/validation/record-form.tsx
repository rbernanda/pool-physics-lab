import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Trash2, Save } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import type { Setup } from '@/domain/practice'
import { protocols, type ContactKey, type Protocol, type Trial } from './types'
import { contactLabel } from './labels'
import {
  newContact,
  newDraft,
  parseDraft,
  started,
  type Draft,
  type FormError,
  type ContactDraft,
} from './draft'
import { protocolSetup } from './protocols'
import { TablePlan } from './table-plan'

type FieldProps = {
  label: string
  name?: string
  value: string
  update: (text: string) => void
  signed?: boolean
  disabled?: boolean
}
function Field({ label, name = label, value, update, signed, disabled }: FieldProps) {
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
          placeholder="—"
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

const contactKeys: ContactKey[] = ['ball']
for (const id of ['cue', 'object'] as const)
  for (const kind of ['rail', 'pocket'] as const)
    for (const rail of ['left', 'right', 'near', 'far'] as const)
      contactKeys.push(`${id}:${kind}:${rail}`)

type ContactProps = {
  row: ContactDraft
  index: number
  update: (patch: Partial<ContactDraft>) => void
  remove: () => void
}
function ContactForm({ row, index, update, remove }: ContactProps) {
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
        <Field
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
          <Trash2 />
        </button>
      </div>
      {row.key.includes(':pocket:') && <p>{t('pocketHelp')}</p>}
      <div className="measure-pair">
        <Field label="X (cm)" name={name('X (cm)')} value={row.x} update={(x) => update({ x })} />
        <Field label="Y (cm)" name={name('Y (cm)')} value={row.y} update={(y) => update({ y })} />
      </div>
      <details>
        <summary>
          {t('entry')} · {t('optional')}
        </summary>
        <div className="measure-pair">
          <Field
            label={t('entrySpeed') + ' (m/s)'}
            name={name(t('entrySpeed'))}
            value={row.entrySpeed}
            update={(entrySpeed) => update({ entrySpeed })}
          />
          <Field
            label={t('entryAngle') + ' (°)'}
            name={name(t('entryAngle'))}
            value={row.entryAngle}
            update={(entryAngle) => update({ entryAngle })}
          />
          <Field
            label={t('spinZ') + ' (RPM)'}
            name={name(t('spinZ'))}
            signed
            value={row.spinZ}
            update={(spinZ) => update({ spinZ })}
          />
          {row.key && !row.key.includes(':pocket:') && (
            <Field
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

type Props = {
  current: Setup
  draft: Draft
  change: (d: Draft) => void
  save: (trial: Trial) => void
}

export function RecordForm({ current, draft: d, change, save }: Props) {
  const { t } = useTranslation('validation')
  const [error, setError] = useState<FormError>()
  const hasReadings = started(d)
  function update(patch: Partial<Draft>) {
    setError(undefined)
    change({ ...d, ...patch })
  }
  function choose(protocol: Protocol) {
    update(newDraft(protocol, protocol === 'custom' ? current : protocolSetup(protocol), d))
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    const now = Date.now()
    const trial = parseDraft(d, globalThis.crypto?.randomUUID?.() ?? now + '-' + Math.random(), now)
    if (typeof trial === 'string') setError(trial)
    else save(trial)
  }
  const hint = d.protocol === 'left' || d.protocol === 'right' ? 'cushion' : d.protocol
  return (
    <form className="trial-layout" onSubmit={submit} noValidate>
      <section className="trial-side">
        <label>
          {t('protocol')}
          <select
            value={d.protocol}
            disabled={hasReadings}
            onChange={(e) => choose(e.target.value as Protocol)}
          >
            {[...protocols, 'custom' as const].map((id) => (
              <option value={id} key={id}>
                {t(id)}
              </option>
            ))}
          </select>
        </label>
        <p>{t(`instructions.${hint}`)}</p>
        <TablePlan setup={d.initial} />
        <p>{t('origin')}</p>
      </section>
      <div className="trial-work">
        <div className="measure-pair">
          <label>
            {t('equipment')}
            <input
              value={d.equipment}
              maxLength={80}
              placeholder={t('equipmentHint')}
              onChange={(e) => update({ equipment: e.target.value })}
            />
          </label>
          <label>
            {t('surface')}
            <input
              value={d.surface}
              maxLength={80}
              placeholder={t('surfaceHint')}
              onChange={(e) => update({ surface: e.target.value })}
            />
          </label>
        </div>
        <div className="measure-pair">
          <label>
            {t('sample')}
            <select
              value={d.sample}
              disabled={hasReadings}
              onChange={(e) => update({ sample: e.target.value as Draft['sample'] })}
            >
              <option value="calibration">{t('calibration')}</option>
              <option value="holdout">{t('holdout')}</option>
            </select>
          </label>
          <Field
            label={t('uncertainty') + ' (cm)'}
            value={d.uncertainty}
            update={(uncertainty) => update({ uncertainty })}
          />
        </div>
        <p>
          {t('splitHint')} {t('precisionHint')}
        </p>
        <div className="measure-launch">
          <Field
            label={t('speed') + ' (m/s)'}
            value={d.speed}
            update={(speed) => update({ speed })}
          />
          <Field
            label="Tip X (R)"
            value={d.tip.x}
            signed
            update={(x) => update({ tip: { ...d.tip, x } })}
          />
          <Field
            label="Tip Y (R)"
            value={d.tip.y}
            signed
            update={(y) => update({ tip: { ...d.tip, y } })}
          />
        </div>
        <p>{t('launch')}</p>
        <h3>{t('rests')}</h3>
        <p>{t('measure')}</p>
        {(['cueRest', 'objectRest'] as const).map((key) => {
          const name = key === 'cueRest' ? t('cue') : t('object')
          const row = d[key]
          return (
            <div key={key} className="rest-fields">
              <div>
                <b>{name}</b>
                <label>
                  <input
                    type="checkbox"
                    checked={row.pocket}
                    aria-label={name + ' · ' + t('pocket')}
                    onChange={(e) => update({ [key]: { x: '', y: '', pocket: e.target.checked } })}
                  />
                  {t('pocket')}
                </label>
              </div>
              <Field
                label="X (cm)"
                name={name + ' X (cm)'}
                disabled={row.pocket}
                value={row.x}
                update={(x) => update({ [key]: { ...row, x } })}
              />
              <Field
                label="Y (cm)"
                name={name + ' Y (cm)'}
                disabled={row.pocket}
                value={row.y}
                update={(y) => update({ [key]: { ...row, y } })}
              />
            </div>
          )
        })}
        <h3>{t('contacts')}</h3>
        {d.contacts.length > 0 && <p>{t('contactHint')}</p>}
        {d.contacts.map((row, i) => (
          <ContactForm
            key={i}
            row={row}
            index={i}
            update={(patch) =>
              update({ contacts: d.contacts.map((r, j) => (i === j ? { ...r, ...patch } : r)) })
            }
            remove={() => update({ contacts: d.contacts.filter((_, j) => i !== j) })}
          />
        ))}
        <div className="trial-actions">
          <button
            type="button"
            disabled={d.contacts.length >= 256}
            onClick={() =>
              update({
                contacts: [...d.contacts, newContact(Number(d.contacts.at(-1)?.order ?? 0) + 1)],
              })
            }
          >
            <Plus />
            {t('add')}
          </button>
          {hasReadings && (
            <button
              type="button"
              onClick={() =>
                window.confirm(t('discard')) &&
                update({
                  contacts: [],
                  cueRest: { x: '', y: '', pocket: false },
                  objectRest: { x: '', y: '', pocket: false },
                })
              }
            >
              {t('reset')}
            </button>
          )}
        </div>
        {error && <p role="alert">{error === 'launch' ? t('launchError') : t(error)}</p>}
        <button className="primary" type="submit">
          <Save />
          {t('save')}
        </button>
      </div>
    </form>
  )
}
