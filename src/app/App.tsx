import { useTranslation } from 'react-i18next'
import { useLab } from '@/state/labStore'
import { Table } from '@/features/table/Table'
import { DebugView } from '@/features/debug/DebugView'
import { LinkNotice } from '@/features/sharing/ShotSharing'
import { Practice } from '@/features/practice/PracticePanel'
import { ChallengePanel } from '@/features/prediction/ChallengePanel'
import { Header } from './Header'
import { Legend } from './Legend'

export function App() {
  const { t } = useTranslation('app')
  const { drill, setup, layout, debug } = useLab()
  return (
    <>
      <Header />
      <LinkNotice />
      {debug ? (
        <DebugView />
      ) : (
        <main className={setup ? 'free' : !drill && layout.railCount === 3 ? 'multi' : ''}>
          <div className="board">
            <Table />
            <Legend />
          </div>
          {drill ? <Practice /> : <ChallengePanel />}
        </main>
      )}
      <footer>
        {t('table')} <b>·</b> {setup ? t('launch') : t('guided')} <b>·</b> {t('estimate')}
      </footer>
    </>
  )
}
