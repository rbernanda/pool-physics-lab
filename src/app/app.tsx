import { useTranslation } from 'react-i18next'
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
