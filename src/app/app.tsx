import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { useLab } from '@/state/lab-store'
import { Table } from '@/features/table/table'
import { MultiTable } from '@/features/table/multi-table'
import { DebugView } from '@/features/debug/debug-view'
import { LinkNotice } from '@/features/sharing/shot-sharing'
import { Practice } from '@/features/practice/practice-panel'
import { CurriculumView } from '@/features/curriculum/curriculum-view'
import { PhysicsLab } from '@/features/lab/physics-lab'
import { Header } from './header'
import { Legend } from './legend'

export function App() {
  const { t } = useTranslation(['app', 'curriculum'])
  const { workspace, hasSetup, hasMulti, hasMultiStudio, activePreset, hasDebug } = useLab(
    useShallow((s) => ({
      workspace: s.workspace,
      hasSetup: !!s.setup,
      hasMulti: !!s.curriculumSession,
      hasMultiStudio: !!s.multiStudio,
      activePreset:
        s.workspace === 'studio'
          ? s.multiStudio?.setup.preset
          : s.curriculumSession?.currentSetup.preset,
      hasDebug: !!s.debug,
    })),
  )

  return (
    <>
      <Header />
      <LinkNotice />
      {hasDebug ? (
        <DebugView />
      ) : workspace === 'lab' ? (
        <PhysicsLab />
      ) : workspace === 'studio' ? (
        <main id="workspace" className={hasSetup || hasMultiStudio ? 'free' : ''}>
          <div className="board">
            {hasMultiStudio ? <MultiTable /> : <Table />}
            <Legend />
          </div>
          <Practice />
        </main>
      ) : (
        <CurriculumView legend={<Legend />} />
      )}
      <footer>
        {activePreset && activePreset !== '9ft-club'
          ? t(`curriculum:presets.${activePreset}`)
          : t('app:table')}{' '}
        <b aria-hidden="true">◆</b>{' '}
        {hasSetup || hasMulti || hasMultiStudio ? t('app:launch') : t('app:guided')}{' '}
        <b aria-hidden="true">◆</b> {t('app:estimate')}
      </footer>
    </>
  )
}
