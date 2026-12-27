import { useRef } from 'react'
import {
  ArrowLeftRight,
  MoveUpRight,
  RotateCcw,
  Undo2,
  ArrowUp,
  CircleDot,
  Bookmark,
  SlidersHorizontal,
} from 'lucide-react'
import { vec, add, type Result, type Point, type Id } from './physics/model'
import { railEffect } from './physics/forces'
import { contacts } from './scenarios'
import { tipPoint, type Setup } from './practice'
import { directions, format } from './scoring'
import { useLab, edit, undo, selectDrill, prepare, play, scrub, compare, type Drill } from './store'
import { Timeline } from './Timeline'

const names = {
  cut: 'Cut kiri',
  draw: 'Lurus · Draw',
  stop: 'Lurus · Stop',
  follow: 'Lurus · Follow',
  far: 'Cut kiri · Rail depan dulu',
}
const tips = [
  'Atas kiri',
  'Atas',
  'Atas kanan',
  'Kiri',
  'Tengah',
  'Kanan',
  'Bawah kiri',
  'Bawah',
  'Bawah kanan',
]
const keys: Record<string, Point> = {
  ArrowLeft: vec(-1, 0),
  ArrowRight: vec(1, 0),
  ArrowDown: vec(0, -1),
  ArrowUp: vec(0, 1),
}
function Tip({ tip }: { tip: Point }) {
  const start = useRef(false)
  function point(e: React.PointerEvent<HTMLDivElement>) {
    if (e.type === 'pointerdown') {
      start.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const b = e.currentTarget.getBoundingClientRect()
    const value = tipPoint(
      vec((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height),
    )
    edit({ tip: value }, start.current)
    start.current = false
  }
  return (
    <div className="tip-control">
      <div>
        <div
          className="sphere"
          tabIndex={0}
          role="group"
          aria-label="Titik pukul, gunakan tombol panah"
          onPointerDown={point}
          onPointerMove={point}
          onKeyDown={(e) => {
            if (keys[e.key]) {
              e.preventDefault()
              edit({ tip: tipPoint(add(tip, keys[e.key], 0.025)) })
            }
          }}
        >
          <i style={{ left: (tip.x + 1) * 50 + '%', top: (1 - tip.y) * 50 + '%' }} />
        </div>
        <small>
          {format(tip.x, 2)} · {format(tip.y, 2)} R
        </small>
      </div>
      <div className="tip-grid">
        {tips.map((name, i) => (
          <button
            key={i}
            aria-label={name}
            title={name}
            onClick={() =>
              edit({ tip: tipPoint(vec(((i % 3) - 1) * 0.36, (1 - Math.floor(i / 3)) * 0.36)) })
            }
          >
            {i === 4 ? (
              <CircleDot />
            ) : (
              <ArrowUp
                style={{
                  transform: 'rotate(' + [-45, 0, 45, -90, 0, 90, -135, 180, 135][i] + 'deg)',
                }}
              />
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
function Controls({ setup }: { setup: Setup }) {
  const start = useRef(true)
  function range(
    key: 'angle' | 'speed' | 'slide',
    label: string,
    min: number,
    max: number,
    step: number,
    suffix: string,
    factor = 1,
  ) {
    const value = setup[key] * factor
    return (
      <label>
        <span className="spread">
          {label}
          <b>
            {format(value, key === 'slide' ? 2 : 1)}
            {suffix}
          </b>
        </span>
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          onPointerDown={() => (start.current = true)}
          onPointerUp={() => (start.current = true)}
          onKeyDown={() => (start.current = true)}
          onChange={(e) => {
            edit({ [key]: +e.target.value / factor }, start.current)
            start.current = false
          }}
        />
      </label>
    )
  }
  function nudge(id: Id, e: React.KeyboardEvent) {
    if (!keys[e.key]) return
    e.preventDefault()
    edit({ [id]: add(setup[id], keys[e.key], e.shiftKey ? 0.001 : 0.01) })
  }
  return (
    <section className="panel">
      {range('angle', 'Arah', -180, 180, 0.1, '°', 180 / Math.PI)}
      {range('speed', 'Kekuatan', 0.2, 5, 0.1, ' m/s')}
      {range('slide', 'Gesekan kain', 0.1, 0.35, 0.01, '')}
      <b>Titik pukul</b>
      <Tip tip={setup.tip} />
      <details>
        <summary>Posisi dengan keyboard</summary>
        <p>Fokus pada bola lalu pakai tombol panah untuk menggeser 1 cm. Tahan Shift untuk 1 mm.</p>
        <div className="row">
          {(['cue', 'object'] as const).map((id) => (
            <button key={id} onKeyDown={(e) => nudge(id, e)}>
              {id === 'cue' ? 'Bola putih' : 'Bola 1'}
            </button>
          ))}
        </div>
      </details>
    </section>
  )
}
function outcome(r: Result) {
  const last = r.frames.at(-1)!
  const hit = r.events.some((e) => e.kind === 'ball')
  return [
    r.status !== 'rest' ? 'Simulasi belum tuntas.' : '',
    !hit ? 'Bola putih meleset.' : last.object.gone ? 'Bola 1 masuk.' : 'Bola 1 tidak masuk.',
    last.cue.gone ? 'Scratch — bola putih masuk.' : '',
  ]
    .filter(Boolean)
    .join(' ')
}
function PracticeResult() {
  const { shot, baseline, setup, phase } = useLab()
  const first = contacts(shot)[0]
  const effect = first && railEffect(first.before.cue, first.normal)
  const disabled = phase === 'playing'
  return (
    <div className="results" aria-live="polite">
      <b>{outcome(shot)}</b>
      {setup && (
        <p>
          Spin awal ·{' '}
          {setup.tip.x === 0 ? 'Tanpa sidespin' : directions[setup.tip.x > 0 ? 'right' : 'left']} ·{' '}
          {format(setup.speed)} m/s
        </p>
      )}
      {baseline && (
        <p className="ice">
          Awal · {outcome(baseline)}{' '}
          {baseline.frames[0].cue.w.z !== 0 &&
            'Spin ' + directions[baseline.frames[0].cue.w.z > 0 ? 'right' : 'left'] + '.'}
        </p>
      )}
      {!setup && (
        <p>
          Di rail depan, spin {directions[first.before.cue.w.z > 0 ? 'right' : 'left']} bersifat{' '}
          {effect}.{' '}
          {effect === 'running'
            ? 'Bola memantul lebih lebar ke kanan.'
            : 'Bola memantul lebih lurus ke arah pemain.'}
        </p>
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
        <button disabled={disabled || setup?.tip.x === 0} className="primary" onClick={compare}>
          <ArrowLeftRight />
          Bandingkan spin
        </button>
      </div>
      {setup?.tip.x === 0 && <small>Pilih sidespin untuk membandingkan spin.</small>}
      {setup && (
        <div className="row">
          <button onClick={() => prepare(true)}>
            <Bookmark />
            Simpan acuan
          </button>
          <button onClick={() => prepare()}>
            <SlidersHorizontal />
            Ubah
          </button>
        </div>
      )}
    </div>
  )
}
export function Practice() {
  const { drill, setup, phase, history, baseline, revealed, layout, error } = useLab()
  const ready = phase === 'ready'
  return (
    <>
      <div className="intro">
        <div className="spread">
          <div className="eyebrow">
            <span />
            Latihan bebas
          </div>
          <div className="row">
            {setup && ready && (
              <button aria-label="Urungkan" disabled={!history.length} onClick={undo}>
                <Undo2 />
              </button>
            )}
            <button aria-label="Atur ulang" onClick={() => selectDrill(drill!)}>
              <RotateCcw />
              Atur ulang
            </button>
          </div>
        </div>
        <select
          aria-label="Pilih latihan"
          value={drill}
          onChange={(e) => selectDrill(e.target.value as Drill)}
        >
          {Object.entries(names).map(([key, name]) => (
            <option value={key} key={key}>
              {name}
            </option>
          ))}
        </select>
        <p>
          {!setup
            ? 'Stun · Spin ' +
              directions[layout.side] +
              ' saat kontak. Perhatikan pantulan pertama di rail depan.'
            : ready
              ? 'Geser kedua bola. Ketuk kain untuk membidik.'
              : 'Pilih kontak untuk memeriksa gerak bola.'}
        </p>
      </div>
      <div className="controls">
        {error && <p role="alert">{error}</p>}
        {ready ? (
          <>
            {baseline && <p className="ice">Acuan tersimpan. Menggeser bola menghapus acuan.</p>}
            <button className="primary" disabled={!!error} onClick={play}>
              <MoveUpRight />
              Pukul
            </button>
            {setup && <Controls setup={setup} />}
          </>
        ) : (
          <>
            {revealed && <PracticeResult />}
            <Timeline />
          </>
        )}
      </div>
    </>
  )
}
