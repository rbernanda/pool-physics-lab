import { useRef, useState } from 'react'
import {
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
  scrub,
  selectDrill,
} from './store'
import { summarize } from './progress'
import { question, grade, signed, format, directions, flip } from './scoring'
import { Timeline } from './Timeline'
import { Practice } from './PracticePanel'
import { initial } from './scenarios'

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
function Progress() {
  const rows = useLab((s) => s.attempts)
  return (
    <>
      <h2>Progres latihan</h2>
      <p>
        Rata-rata selisih absolut dan bias dalam diamond. Bias positif berarti bola tiba di kanan
        tebakan.
      </p>
      <table>
        <thead>
          <tr>
            <th>Spin</th>
            <th>Upaya</th>
            <th>Galat</th>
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
                <td>{type === 'all' ? 'Semua' : directions[type]}</td>
                <td>{count}</td>
                <td>{count ? format(mae, 2) : '—'}</td>
                <td>{count ? signed(bias) : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>
        {rows.length
          ? 'Hanya tebakan pertama tiap putaran yang dihitung.'
          : 'Belum ada tebakan. Selesaikan tantangan pertamamu.'}{' '}
        Data tersimpan di perangkat ini jika penyimpanan diizinkan.
      </p>
    </>
  )
}
function Help() {
  return (
    <>
      <h2>Cara bermain</h2>
      <p>
        Bola 1 menuju lubang kuning. Ikuti garis putih sampai rail pertama. Tebak titik sentuh
        berikutnya dengan mengetuk rail depan atau menggeser slider. Satu diamond adalah jarak
        antara dua tanda berurutan.
      </p>
      <p>
        Tekan Pukul. Bandingkan garis putus-putus dengan titik tiba pusat bola. Coba spin lawan dari
        posisi yang sama.
      </p>
      <h3>Spin saat kontak</h3>
      <p>
        Dalam prediksi, gerakan awal hanya ilustrasi. Bola putih mengenai bola 1 dalam keadaan stun,
        tanpa draw atau follow. Tumbukan antarbola ideal tanpa gesekan. Gesekan kain dan rail tetap
        aktif.
      </p>
      <p>
        Inside dan outside mengikuti arah cut. Running dan reverse mengikuti arah datang ke tiap
        rail. Label bisa berubah dalam satu pukulan.
      </p>
      <p>
        Jarak adalah estimasi model 9 kaki. Defleksi stik, swerve, massé, lompatan dan bentuk detail
        bibir lubang belum dimodelkan.
      </p>
    </>
  )
}
function Header() {
  const drill = useLab((s) => s.drill)
  const dialog = useRef<HTMLDialogElement>(null)
  const [progress, setProgress] = useState(false)
  function open(stats: boolean) {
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
            }}
          >
            <Target />
            Prediksi
          </button>
          <button
            className={drill ? 'active' : ''}
            onClick={() => {
              if (!drill) selectDrill('cut')
            }}
          >
            <SlidersHorizontal />
            Latihan bebas
          </button>
        </nav>
        <div className="actions">
          <button onClick={() => open(true)}>
            <ChartNoAxesColumn />
            Progres
          </button>
          <button aria-label="Cara bermain" onClick={() => open(false)}>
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
          <button aria-label="Tutup" className="close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
          {progress ? <Progress /> : <Help />}
        </article>
      </dialog>
    </header>
  )
}
function Prediction() {
  const { guess, error } = useLab()
  return (
    <div className="prediction">
      <div className="spread">
        <b>Tebakanmu</b>
        <div className="reading">
          <strong>{format(guess)}</strong> diamond
        </div>
      </div>
      <div className="adjust">
        <button
          aria-label="Kurangi tebakan"
          disabled={!guess}
          onClick={() => setGuess(guess - 0.1)}
        >
          <Minus />
        </button>
        <div className="track">
          <input
            type="range"
            aria-label="Tebakan diamond"
            min={0}
            max={4}
            step={0.1}
            value={guess}
            onChange={(e) => setGuess(+e.target.value)}
            style={{ '--fill': guess * 25 + '%' } as React.CSSProperties}
          />
          <div className="spread">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i}>{i}</span>
            ))}
          </div>
        </div>
        <button
          aria-label="Tambah tebakan"
          disabled={guess === 4}
          onClick={() => setGuess(guess + 0.1)}
        >
          <Plus />
        </button>
      </div>
      <button className="primary" disabled={!!error} onClick={play}>
        <MoveUpRight strokeWidth={2.7} />
        Pukul
      </button>
    </div>
  )
}
function ResultPanel() {
  const { shot, guess, layout, baseline, phase } = useLab()
  const g = grade(shot, layout, guess)
  const prev = baseline && grade(baseline, { ...layout, side: flip(layout.side) }, guess)
  return (
    <section className="results" aria-live="polite">
      {g.result !== undefined && (
        <>
          <div className="spread">
            <b>{baseline ? 'Spin ' + directions[layout.side] : 'Hasil prediksi'}</b>
            <strong>{signed(g.delta)} diamond</strong>
          </div>
          <p>
            {g.feedback} {g.reason}
          </p>
          {prev?.result !== undefined && (
            <p className="ice">
              Spin {directions[flip(layout.side)]} tiba di {format(prev.result, 2)}. Perubahan{' '}
              {signed(g.result - prev.result)} diamond.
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
          Ulangi
        </button>
        <button disabled={phase === 'playing'} className="primary" onClick={compare}>
          <ArrowLeftRight />
          Bandingkan spin
        </button>
      </div>
    </section>
  )
}
function Challenge() {
  const { layout, phase, revealed, error } = useLab()
  const { index, mirror, side } = layout
  const inside = mirror === (side === 'right')
  return (
    <>
      <div className="intro">
        <div className="spread">
          <div className="eyebrow">
            <span /> Tantangan {String(2 * index + 1 + Number(mirror)).padStart(2, '0')}{' '}
            <em>/ 10</em>
          </div>
          <button className="shuffle" onClick={nextLayout}>
            <Shuffle />
            Posisi lain
          </button>
        </div>
        <h1>{question(layout)}</h1>
        <div className="tags">
          <span>
            {mirror ? <ArrowUpRight /> : <ArrowUpLeft />}Cut {mirror ? 'kanan' : 'kiri'}
          </span>
          <span>
            <i className="ball" />
            Stun
          </span>
          <button
            className="spin"
            aria-label="Balik spin"
            disabled={phase !== 'ready'}
            onClick={() => changeLayout({ ...layout, side: flip(side) })}
          >
            <i className={'ball ' + side} />
            Spin {directions[side]} <small>· {inside ? 'inside' : 'outside'}</small>
            {phase === 'ready' && <ArrowLeftRight />}
          </button>
        </div>
      </div>
      <div className="controls">
        {error && <p role="alert">{error}</p>}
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
              Ketuk rail depan atau geser penanda.
            </>
          ) : (
            <>
              <Info />
              Pilih kontak untuk melihat perubahan gerak.
            </>
          )}
        </p>
      </div>
    </>
  )
}
function Legend() {
  const { baseline, phase, drill, setup } = useLab()
  return (
    <div className="legend">
      <span>
        <i />
        {phase === 'ready' ? 'Jalur putih' : 'Bola putih'}
      </span>
      <span>
        <i />
        Bola 1
      </span>
      {!drill && (
        <span>
          <i />
          Tebakanmu
        </span>
      )}
      {baseline && (
        <span>
          <i />
          {setup ? 'Putih awal' : 'Sebelumnya'}
        </span>
      )}
      {baseline && setup && (
        <span>
          <i />
          Bola 1 awal
        </span>
      )}
    </div>
  )
}
export function App() {
  const { drill, setup } = useLab()
  return (
    <>
      <Header />
      <main className={setup ? 'free' : ''}>
        <div className="board">
          <Table />
          <Legend />
        </div>
        {drill ? <Practice /> : <Challenge />}
      </main>
      <footer>
        Meja 9 kaki <b>·</b>{' '}
        {setup ? 'Dari pukulan' : 'Spin saat kontak · Tumbukan antarbola ideal'} <b>·</b> Estimasi
        model
      </footer>
    </>
  )
}
