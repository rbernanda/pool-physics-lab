import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Save } from 'lucide-react'
import type { Setup } from '@/domain/practice'
import { protocolSetup } from '@/domain/protocols'
import { createId } from '@/shared/id'
import { ConfirmBar } from '@/shared/ui/confirm-bar'
import { protocols, type Protocol, type Trial } from './types'
import { newContact, newDraft, parseDraft, started, type Draft, type FormError } from './draft'
import { ContactForm } from './contact-form'
import { MeasureField } from './measure-field'
import { TablePlan } from './table-plan'

type Props = {
  current: Setup
  draft: Draft
  change: (d: Draft) => void
  save: (trial: Trial) => void
}

export function RecordForm({ current, draft: d, change, save }: Props) {
  const { t } = useTranslation('validation')
  const [error, setError] = useState<FormError>()
  const [confirmReset, setConfirmReset] = useState(false)
  const hasReadings = started(d)

  function update(patch: Partial<Draft>) {
    setError(undefined)
    setConfirmReset(false)
    change({ ...d, ...patch })
  }

  function choose(protocol: Protocol) {
    update(newDraft(protocol, protocol === 'custom' ? current : protocolSetup(protocol), d))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const trial = parseDraft(d, createId(), Date.now())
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
          <MeasureField
            label={t('uncertainty') + ' (cm)'}
            value={d.uncertainty}
            update={(uncertainty) => update({ uncertainty })}
          />
        </div>
        <p>
          {t('splitHint')} {t('precisionHint')}
        </p>
        <div className="measure-launch">
          <MeasureField
            label={t('speed') + ' (m/s)'}
            value={d.speed}
            update={(speed) => update({ speed })}
          />
          <MeasureField
            label="Tip X (R)"
            value={d.tip.x}
            signed
            update={(x) => update({ tip: { ...d.tip, x } })}
          />
          <MeasureField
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
              <MeasureField
                label="X (cm)"
                name={name + ' X (cm)'}
                disabled={row.pocket}
                value={row.x}
                update={(x) => update({ [key]: { ...row, x } })}
              />
              <MeasureField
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
        {confirmReset && (
          <ConfirmBar
            message={t('discard')}
            onCancel={() => setConfirmReset(false)}
            onConfirm={() =>
              update({
                contacts: [],
                cueRest: { x: '', y: '', pocket: false },
                objectRest: { x: '', y: '', pocket: false },
              })
            }
          />
        )}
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
            <Plus aria-hidden="true" />
            {t('add')}
          </button>
          {hasReadings && !confirmReset && (
            <button type="button" onClick={() => setConfirmReset(true)}>
              {t('reset')}
            </button>
          )}
        </div>
        {error && <p role="alert">{error === 'launch' ? t('launchError') : t(error)}</p>}
        <button className="primary" type="submit">
          <Save aria-hidden="true" />
          {t('save')}
        </button>
      </div>
    </form>
  )
}
