import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { useLab } from '@/state/lab-store'
import { Table } from '@/features/table/table'
import { DebugView } from '@/features/debug/debug-view'
import { LinkNotice } from '@/features/sharing/shot-sharing'
import { Practice } from '@/features/practice/practice-panel'
import { CurriculumView } from '@/features/curriculum/curriculum-view'
import { PhysicsLab } from '@/features/lab/physics-lab'
import { Header } from './header'
import { Legend } from './legend'

export function App() {
  const { t } = useTranslation('app')
  const { workspace, hasSetup, hasMulti, hasDebug } = useLab(
    useShallow((s) => ({
      workspace: s.workspace,
      hasSetup: !!s.setup,
      hasMulti: !!s.curriculumSession,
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
        <main id="workspace" className={hasSetup ? 'free' : ''}>
          <div className="board">
            <Table />
            <Legend />
          </div>
          <Practice />
        </main>
      ) : (
        <CurriculumView legend={<Legend />} />
      )}
      <footer>
        {t('table')} <b aria-hidden="true">◆</b> {hasSetup || hasMulti ? t('launch') : t('guided')}{' '}
        <b aria-hidden="true">◆</b> {t('estimate')}
      </footer>
    </>
  )
}
