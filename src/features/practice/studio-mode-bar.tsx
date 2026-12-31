import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { Crosshair, Move, Target } from 'lucide-react'
import { tablePresetIds, type TablePresetId } from '@/physics/presets'
import { setStudioMode, setStudioPreset, useLab, type StudioMode } from '@/state/lab-store'

const modes: readonly { id: StudioMode; icon: typeof Crosshair }[] = [
  { id: 'aim', icon: Crosshair },
  { id: 'move', icon: Move },
  { id: 'target', icon: Target },
]

export function StudioModeBar() {
  const { t } = useTranslation(['practice', 'curriculum'])
  const { studioMode, preset, phase } = useLab(
    useShallow((s) => ({
      studioMode: s.studioMode,
      preset: s.multiStudio?.setup.preset ?? '9ft-club',
      phase: s.phase,
    })),
  )

  return (
    <div className="studio-toolbar">
      <label className="preset-picker">
        <span>{t('practice:tablePreset')}</span>
        <select
          aria-label={t('practice:tablePreset')}
          disabled={phase !== 'ready'}
          value={preset}
          onChange={(e) => setStudioPreset(e.target.value as TablePresetId)}
        >
          {tablePresetIds.map((id) => (
            <option key={id} value={id}>
              {t(`curriculum:presets.${id}`)}
            </option>
          ))}
        </select>
      </label>

      {phase === 'ready' && (
        <div className="studio-mode-group" role="group" aria-label={t('practice:interactionMode')}>
          {modes.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={studioMode === id}
              onClick={() => setStudioMode(id)}
            >
              <Icon aria-hidden="true" />
              <span>{t(`practice:modes.${id}`)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
