import { useTranslation } from 'react-i18next'
import { Copy, Pencil, Trash2 } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import { modelVersion } from '@/physics/model'
import { multiModelVersion } from '@/physics/multi-model'
import { setupModel } from '@/domain/multi-setup'
import { nameLimit, type SavedShot } from './library'
import { ShotPreview } from './shot-preview'

export type PendingAction = { id: string; action: 'load' | 'delete' | 'rename' }

type Props = {
  entry: SavedShot
  pending?: PendingAction['action']
  newName: string
  onNewName: (name: string) => void
  onBegin: (action: PendingAction['action'], button: HTMLButtonElement) => void
  onCancel: () => void
  onLoad: () => void
  onRename: () => void
  onDuplicate: () => void
  onDelete: () => void
}

export function ShotRow({
  entry,
  pending,
  newName,
  onNewName,
  onBegin,
  onCancel,
  onLoad,
  onRename,
  onDuplicate,
  onDelete,
}: Props) {
  const { t } = useTranslation(['library', 'practice', 'curriculum'])
  const locale = useLocale()
  const label = (action: string) => action + ' ' + entry.name
  const isMulti = entry.kind === 'planar-2'
  const expectedModel = isMulti ? multiModelVersion : modelVersion
  const versionMatches = entry.modelVersion === expectedModel

  const speed = isMulti ? entry.shot.speed : entry.setup.speed
  const angle = isMulti ? entry.shot.angle : entry.setup.angle
  const tip = isMulti ? entry.shot.tip : entry.setup.tip
  const slide = isMulti ? setupModel(entry.setup).slide : entry.setup.slide
  const presetLabel = isMulti ? t(`curriculum:presets.${entry.setup.preset}`) : undefined

  return (
    <li>
      <div className="library-summary">
        <ShotPreview entry={entry} />
        <div>
          <bdi>{entry.name}</bdi>
          <span>
            {isMulti
              ? `${presetLabel} · ${t('ballsCount', { count: entry.setup.balls.length })}`
              : t(`practice:drills.${entry.drill}`)}{' '}
            · {format(speed, 1, locale)} m/s · {format((angle * 180) / Math.PI, 1, locale)}°
          </span>
          <span>
            {t('tip')} ({format(tip.x, 2, locale)} · {format(tip.y, 2, locale)}) R · {t('cloth')}{' '}
            {format(slide, 2, locale)}
          </span>
          <span className={versionMatches ? undefined : 'library-warning'}>
            {t('model')} {entry.modelVersion}
            {entry.zone &&
              ' · ' + t('zone') + ' ' + format(entry.zone.radius * 100, 0, locale) + ' cm'}
          </span>
        </div>
      </div>
      {pending === 'rename' ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (newName.trim()) onRename()
          }}
        >
          <input
            aria-label={t('newName')}
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            required
            maxLength={nameLimit}
            value={newName}
            onChange={(e) => onNewName(e.target.value)}
          />
          <div className="library-actions">
            <button type="button" onClick={onCancel}>
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="primary"
              disabled={!newName.trim() || newName.trim() === entry.name}
            >
              {t('update')}
            </button>
          </div>
        </form>
      ) : pending ? (
        <>
          <p className="library-warning" role="alert">
            {pending === 'delete' ? t('deleteQuestion') : t('changed') + ' ' + expectedModel + '.'}
          </p>
          <div className="library-actions">
            <button type="button" autoFocus onClick={onCancel}>
              {t('cancel')}
            </button>
            {pending === 'delete' ? (
              <button type="button" className="danger" onClick={onDelete}>
                {t('confirmRemove')}
              </button>
            ) : (
              <button type="button" className="primary" onClick={onLoad}>
                {t('confirmLoad')}
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="library-actions">
          <button
            type="button"
            className="load-shot"
            aria-label={label(t('load'))}
            onClick={(e) => (versionMatches ? onLoad() : onBegin('load', e.currentTarget))}
          >
            {t('load')}
          </button>
          <button
            type="button"
            aria-label={label(t('rename'))}
            title={t('rename')}
            onClick={(e) => onBegin('rename', e.currentTarget)}
          >
            <Pencil aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={label(t('duplicate'))}
            title={t('duplicate')}
            onClick={onDuplicate}
          >
            <Copy aria-hidden="true" />
          </button>
          <button
            type="button"
            className="danger"
            aria-label={label(t('remove'))}
            title={t('remove')}
            onClick={(e) => onBegin('delete', e.currentTarget)}
          >
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      )}
    </li>
  )
}
