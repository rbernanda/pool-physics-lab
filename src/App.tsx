import { useRef, useState } from 'react'
import {
  Globe,
  Target,
  SlidersHorizontal,
  ChartNoAxesColumn,
  CircleHelp,
  X,
  Shuffle,
  Minus,
  Plus,
  RotateCcw,
  ArrowLeftRight,
  MousePointerClick,
  MoveUpRight,
  ArrowUpLeft,
  ArrowUpRight,
  Info,
} from 'lucide-react'
import { Table } from './table/Table'
import {
  useLab,
  setGuess,
  play,
  compare,
  nextLayout,
  changeLayout,
  closeDebug,
  scrub,
  selectDrill,
} from './store'
import { summarize, attemptsFor } from './progress'
import { question, grade, signed, format, spinName, validationMessage, flip } from './scoring'
import { Timeline } from './Timeline'
import { DebugView } from './DebugView'
import { ShareShot, LinkNotice } from './ShotSharing'
import { Practice } from './PracticePanel'
import { useLocale, setLocale } from './i18n'
import { copy, diamondUnit } from './copy'
import { initial, rangeFor, type RailCount } from './scenarios'

function Logo() {
  return (
    <div className="logo">
      <svg viewBox="0 0 48 44" width="41" height="38" aria-hidden="true">
        <path
          d="M3 13H31M2 22H24M7 31H22"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="27" cy="22" r="19" fill="currentColor" />
        <circle cx="27" cy="22" r="11" fill="#131519" />
        <text
          x="27"
          y="28"
          fontSize="18"
          fontWeight="900"
          textAnchor="middle"
          fill="currentColor"
          transform="rotate(17 27 22)"
        >
          8
        </text>
      </svg>
      Pool Physics Lab
    </div>
  )
}
function RailPicker({ value, onChange }: { value: RailCount; onChange: (n: RailCount) => void }) {
  const t = copy[useLocale()]
  return (
    <div className="rail-picker" role="group" aria-label={t.mode}>
      {([2, 3] as const).map((n) => (
        <button
          key={n}
          aria-pressed={n === value}
          onClick={() => {
            if (n !== value) onChange(n)
          }}
        >
          {n === 2 ? t.second : t.third}
        </button>
      ))}
    </div>
  )
}
function Progress() {
  const locale = useLocale()
  const t = copy[locale]
  const [count, setCount] = useState<RailCount>(() => useLab.getState().layout.railCount ?? 2)
  const rows = attemptsFor(
    useLab((s) => s.attempts),
    count,
  )
  return (
    <>
      <h2>{t.progressTitle}</h2>
      <RailPicker value={count} onChange={setCount} />
      <p>{count === 3 ? t.longIntro : t.progressIntro}</p>
      <table>
        <thead>
          <tr>
            <th>Spin</th>
            <th>{t.attempts}</th>
            <th>{t.error}</th>
            <th>Bias</th>
          </tr>
        </thead>
        <tbody>
          {(['all', 'right', 'left'] as const).map((type) => {
            const { mae, count, bias } = summarize(
              rows.filter((r) => type === 'all' || r.spin === type),
            )
            return (
              <tr key={type}>
                <td>{type === 'all' ? t.all : t[type]}</td>
                <td>{count}</td>
                <td>{count ? format(mae, 2, locale) : '—'}</td>
                <td>{count ? signed(bias, 2, locale) : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>
        {rows.length ? t.counted : t.noGuesses} {t.local}
      </p>
    </>
  )
}
function Help() {
  const locale = useLocale()
  const t = copy[locale]
  return (
    <>
      <h2>{t.help}</h2>
      <p>{t.goal}</p>
      <p>{t.multiHelp}</p>
      <p>{t.steps}</p>
      <h3>{t.contact}</h3>
      <p>{t.stun}</p>
      <p>{t.spinHelp}</p>
      <p>{t.limits}</p>
      <h3>Ghost Ball</h3>
      <p>{t.ghostHelp}</p>
      <p>{t.shareHelp}</p>
      <h3>{t.debug}</h3>
      <p>{t.debugHelp}</p>
    </>
  )
}
function Header() {
  const locale = useLocale()
  const t = copy[locale]
  const drill = useLab((s) => s.drill)
  const dialog = useRef<HTMLDialogElement>(null)
  const [progress, setProgress] = useState(false)
  const [session, setSession] = useState(0)
  function open(stats: boolean) {
    setSession((s) => s + 1)
    setProgress(stats)
    dialog.current?.showModal()
  }
  return (
    <header>
      <div className="bar">
        <Logo />
        <nav>
          <button
            className={!drill ? 'active' : ''}
            onClick={() => {
              if (drill) changeLayout(initial)
              else closeDebug()
            }}
          >
            <Target />
            {t.predict}
          </button>
          <button
            className={drill ? 'active' : ''}
            onClick={() => {
              if (!drill) selectDrill('cut')
              else closeDebug()
            }}
          >
            <SlidersHorizontal />
            {t.practice}
          </button>
          <ShareShot />
        </nav>
        <div className="actions">
          <button aria-label={t.progress} onClick={() => open(true)}>
            <ChartNoAxesColumn />
            <span>{t.progress}</span>
          </button>
          <label className="language">
            <Globe aria-hidden="true" />
            <span>{locale.toUpperCase()}</span>
            <select
              aria-label={t.language}
              value={locale}
              onChange={(e) => setLocale(e.target.value === 'en' ? 'en' : 'id')}
            >
              <option lang="id" value="id">
                Bahasa Indonesia
              </option>
              <option lang="en" value="en">
                English
              </option>
            </select>
          </label>
          <button aria-label={t.help} onClick={() => open(false)}>
            <CircleHelp />
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
        }}
      >
        <article>
          <button aria-label={t.close} className="close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
          {progress ? <Progress key={session} /> : <Help />}
        </article>
      </dialog>
    </header>
  )
}
function Prediction() {
  const locale = useLocale()
  const t = copy[locale]
  const { guess, error, layout } = useLab()
  const max = rangeFor(layout)
  return (
    <div className="prediction">
      <div className="spread">
        <b>{t.guess}</b>
        <div className="reading">
          <strong>{format(guess, 1, locale)}</strong> {diamondUnit(guess, locale)}
        </div>
      </div>
      <div className="adjust">
        <button aria-label={t.less} disabled={!guess} onClick={() => setGuess(guess - 0.1)}>
          <Minus />
        </button>
        <div className="track">
          <input
            type="range"
            aria-label={t.slider}
            aria-valuetext={format(guess, 1, locale) + ' ' + diamondUnit(guess, locale)}
            min={0}
            max={max}
            step={0.1}
            value={guess}
            onChange={(e) => setGuess(+e.target.value)}
            style={{ '--fill': (100 * guess) / max + '%' } as React.CSSProperties}
          />
          <div className="spread">
            {Array.from({ length: max + 1 }, (_, i) => i).map((i) => (
              <span key={i}>{i}</span>
            ))}
          </div>
        </div>
        <button aria-label={t.more} disabled={guess === max} onClick={() => setGuess(guess + 0.1)}>
          <Plus />
        </button>
      </div>
      <button className="primary" disabled={!!error} onClick={play}>
        <MoveUpRight strokeWidth={2.7} />
        {t.shoot}
      </button>
    </div>
  )
}
function ResultPanel() {
  const locale = useLocale()
  const t = copy[locale]
  const { shot, guess, layout, baseline, phase } = useLab()
  const g = grade(shot, layout, guess, locale)
  const prev = baseline && grade(baseline, { ...layout, side: flip(layout.side) }, guess, locale)
  return (
    <section className="results" aria-live="polite">
      {g.result !== undefined && (
        <>
          <div className="spread">
            <b>{baseline ? spinName(layout.side, locale) : t.result}</b>
            <strong>
              {signed(g.delta, 2, locale)} {diamondUnit(g.delta, locale)}
            </strong>
          </div>
          <p>
            {g.feedback} {g.reason}
          </p>
          {prev?.result !== undefined && (
            <p className="ice">
              {spinName(flip(layout.side), locale)} {t.arrived} {format(prev.result, 2, locale)}.{' '}
              {t.change} {signed(g.result - prev.result, 2, locale)}{' '}
              {diamondUnit(g.result - prev.result, locale)}.
            </p>
          )}
        </>
      )}
      <div className="row">
        <button
          onClick={() => {
            scrub(0)
            play()
          }}
        >
          <RotateCcw />
          {t.replay}
        </button>
        <button disabled={phase === 'playing'} className="primary" onClick={compare}>
          <ArrowLeftRight />
          {t.compare}
        </button>
      </div>
    </section>
  )
}
function Challenge() {
  const locale = useLocale()
  const t = copy[locale]
  const { layout, phase, revealed, error } = useLab()
  const { index, mirror, side, railCount = 2 } = layout
  const inside = mirror === (side === 'right')
  return (
    <>
      <div className="intro">
        <div className="spread">
          <RailPicker
            value={railCount}
            onChange={(count) => changeLayout({ ...layout, railCount: count })}
          />
          <span className="round-num" aria-label={t.challenge}>
            {String(2 * index + 1 + Number(mirror)).padStart(2, '0')} / 10
          </span>
          <button className="shuffle" onClick={nextLayout}>
            <Shuffle />
            {t.next}
          </button>
        </div>
        <h1>{question(layout, locale)}</h1>
        <div className="tags">
          <span>
            {mirror ? <ArrowUpRight /> : <ArrowUpLeft />}
            {mirror ? t.rightCut : t.leftCut}
          </span>
          <span>
            <i className="ball" />
            Stun
          </span>
          <button
            className="spin"
            aria-label={t.swap}
            disabled={phase !== 'ready'}
            onClick={() => changeLayout({ ...layout, side: flip(side) })}
          >
            <i className={'ball ' + side} />
            {spinName(side, locale)} <small>· {inside ? 'inside' : 'outside'}</small>
            {phase === 'ready' && <ArrowLeftRight />}
          </button>
        </div>
      </div>
      <div className="controls">
        {error && <p role="alert">{validationMessage(error, locale)}</p>}
        {phase === 'ready' ? (
          <Prediction />
        ) : (
          <>
            {revealed && <ResultPanel />}
            <Timeline />
          </>
        )}
        <p className="hint">
          {phase === 'ready' ? (
            <>
              <MousePointerClick />
              {railCount === 3 ? t.longHint : t.guessHint}
            </>
          ) : (
            <>
              <Info />
              {t.eventHint}
            </>
          )}
        </p>
      </div>
    </>
  )
}
function Legend() {
  const locale = useLocale()
  const t = copy[locale]
  const { baseline, phase, drill, setup } = useLab()
  return (
    <div className="legend">
      <span>
        <i />
        {phase === 'ready' ? t.path : t.cue}
      </span>
      <span>
        <i />
        {t.object}
      </span>
      {!drill && (
        <span>
          <i />
          {t.guess}
        </span>
      )}
      {baseline && (
        <span>
          <i />
          {setup ? t.baseCue : t.previous}
        </span>
      )}
      {baseline && setup && (
        <span>
          <i />
          {t.baseObject}
        </span>
      )}
    </div>
  )
}
export function App() {
  const locale = useLocale()
  const t = copy[locale]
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
          {drill ? <Practice /> : <Challenge />}
        </main>
      )}
      <footer>
        {t.table} <b>·</b> {setup ? t.launch : t.guided} <b>·</b> {t.estimate}
      </footer>
    </>
  )
}
