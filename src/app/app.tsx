import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { useLab } from '@/state/lab-store'
import { Table } from '@/features/table/table'
import { DebugView } from '@/features/debug/debug-view'
import { LinkNotice } from '@/features/sharing/shot-sharing'
import { Practice } from '@/features/practice/practice-panel'
import { ChallengePanel } from '@/features/prediction/challenge-panel'
import { Header } from './header'
import { Legend } from './legend'

export function App() {
  const { t } = useTranslation('app')
  const { drill, hasSetup, railCount, hasDebug } = useLab(
    useShallow((s) => ({
      drill: s.drill,
      hasSetup: !!s.setup,
      railCount: s.layout.railCount,
      hasDebug: !!s.debug,
    })),
  )
  return (
    <>
      <Header />
      <LinkNotice />
      {hasDebug ? (
        <DebugView />
      ) : (
        <main
          id="workspace"
          className={hasSetup ? 'free' : !drill && railCount === 3 ? 'multi' : ''}
        >
          <div className="board">
            <Table />
            <Legend />
          </div>
          {drill ? <Practice /> : <ChallengePanel />}
        </main>
      )}
      <footer>
        {t('table')} <b aria-hidden="true">◆</b> {hasSetup ? t('launch') : t('guided')}{' '}
        <b aria-hidden="true">◆</b> {t('estimate')}
      </footer>
    </>
  )
}
