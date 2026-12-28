import { useMemo, useState } from 'react'
import { Check, Download, Undo2, ArrowRight } from 'lucide-react'
import { useLocale } from '../i18n'
import { format } from '../scoring'
import { downloadCsv } from '../download'
import { legal, practice, straight, type Setup } from '../practice'
import { norm, sub, modelVersion, type Point } from '../physics/model'
import { compareVideo, type Mark } from './analysis'
import { calibrate, onTable } from './projection'
import { exampleCorners, putMark, cutTime } from './frames'
import { videoCsv } from './csv'
import { useVideoCopy } from './copy'
import { useTransport, Player, FrameRate } from './Transport'
import { Stage, steps, type Step } from './Stage'
import { FrameLog, Summary } from './Report'
import { SetupPanel, type Tool } from './SetupPanel'

type Props = {
  file: File | null
  initial: Setup
  dirty: (value: boolean) => void
  top: () => void
}

export function Workspace({ file, initial, dirty, top }: Props) {
  const t = useVideoCopy(),
    locale = useLocale()
  const p = useTransport(file)
  const [phase, setPhase] = useState<Step>('calibrate')
  const [baseline] = useState(() => (file ? initial : straight('stop')))
  const [setup, setSetup] = useState(baseline)
  const [corners, setCorners] = useState<Point[]>(() => (file ? [] : exampleCorners))
  const [tool, setTool] = useState<Tool>()
  const [check, setCheck] = useState<Point[]>([])
  const [origin, setOrigin] = useState(0)
  const [prediction, setPrediction] = useState<Point[]>([])
  const [marks, setMarks] = useState<Mark[]>([])
  const [radius, setRadius] = useState(1)
  const [outside, setOutside] = useState(false)
  const [saved, setSaved] = useState(false)
  const projection = useMemo(() => calibrate(corners), [corners])
  const start = origin / p.fps
  const time = p.frame / p.fps
  const end = cutTime(marks)
  const shot = useMemo(() => (phase === 'results' ? practice(setup) : undefined), [phase, setup])
  const result = useMemo(
    () => shot && compareVideo(shot, start, marks, prediction, radius),
    [shot, start, marks, prediction, radius],
  )
  const paused = !p.playing && !p.seeking && p.ready
  const canMark = paused && time >= start && time < end
  const canReview = marks.some((m) => 'position' in m && m.time < end)
  const drawing = prediction.length > 1
  const n = (v: number, d = 2) => format(v, d, locale)
  function choose(value?: Tool) {
    setTool(value)
    setCheck([])
    setOutside(false)
  }
  function changePhase(next: Step) {
    choose()
    setPhase(next)
    top()
  }
  function updateMarks(rows: Mark[]) {
    dirty(!!rows.length || !!prediction.length)
    setSaved(false)
    setMarks(rows)
    setOutside(false)
  }
  function point(image: Point) {
    setOutside(false)
    if (!projection) {
      if (corners.length < 4) setCorners([...corners, image])
      return
    }
    const world = projection.toWorld(image)
    if (!world || !onTable(world)) {
      setOutside(true)
      return
    }
    if (phase === 'calibrate') {
      if (tool === 'check') setCheck(check.length === 2 ? [world] : [...check, world])
      if (tool === 'cue' || tool === 'object') setSetup({ ...setup, [tool]: world })
      if (tool === 'aim') {
        const direction = sub(world, setup.cue)
        if (norm(direction) > 0.001)
          setSetup({ ...setup, angle: Math.atan2(direction.x, direction.y) })
      }
    } else if (phase === 'predict') {
      dirty(true)
      setPrediction((path) => {
        const last = path.at(-1)
        return last && norm(sub(last, world)) < 0.002 ? path : [...path, world]
      })
    } else if (phase === 'track' && canMark) updateMarks(putMark(marks, { time, position: world }))
  }
  function editPath(path: Point[]) {
    setPrediction(path)
    dirty(!!path.length)
    setOutside(false)
  }
  const marking = phase === 'track' && canMark
  const selecting = phase === 'calibrate' && (corners.length < 4 || !!tool)
  const interactive = paused && (selecting || phase === 'predict' || marking)
  function exportData() {
    if (!result || !shot) return
    downloadCsv(
      videoCsv({
        source: file ? 'user_clip' : 'synthetic_sample',
        setup,
        fps: p.fps,
        start,
        corners,
        uncertaintyCm: radius,
        prediction,
        solverStatus: shot.status,
        rows: result.rows,
      }),
      'pool-video-' + modelVersion + '.csv',
    )
    setSaved(true)
    dirty(false)
  }
  if (p.error === 'unsupported')
    return (
      <p className="clip-error" role="alert">
        {t.unsupported}
      </p>
    )
  return (
    <>
      <ol className="clip-steps">
        {steps.map((key, i) => (
          <li key={key} aria-current={phase === key ? 'step' : undefined}>
            <b>{i + 1}</b>
            {t[key]}
          </li>
        ))}
      </ol>
      <div className="clip-layout">
        <section className="clip-view">
          <Stage
            player={p}
            phase={phase}
            projection={projection}
            corners={corners}
            check={check}
            alignment={tool && tool !== 'check' ? setup : undefined}
            prediction={prediction}
            marks={marks}
            start={start}
            shot={shot}
            onPoint={interactive ? point : undefined}
          />
          {!p.ready ? (
            <p role="status">{t.loading}</p>
          ) : (
            <Player
              player={p}
              locked={phase === 'predict'}
              start={phase === 'calibrate' ? undefined : origin}
            />
          )}
          {phase === 'results' && (
            <div className="clip-legend">
              <span>{t.observed}</span>
              <span>{t.model}</span>
              {drawing && <span>{t.drawing}</span>}
            </div>
          )}
          {outside && <p role="alert">{t.outside}</p>}
          {interactive && <p className="clip-keyhint">{t.keyHint}</p>}
        </section>
        <section className="clip-work">
          <div className="clip-id">{file ? file.name : t.sample}</div>
          {phase === 'calibrate' && (
            <>
              {!file && corners === exampleCorners && <p>{t.exampleNote}</p>}
              <h3>
                {projection ? (
                  <>
                    <Check />
                    {t.calibrated}
                  </>
                ) : (
                  t.calibrate + ' · ' + corners.length + ' / 4'
                )}
              </h3>
              {!projection && (
                <>
                  <p>{t.cornerHelp}</p>
                  <div className="clip-corners">
                    {t.corners.map((label, i) => (
                      <span key={label} aria-current={corners.length === i}>
                        {i + 1} · {label}
                      </span>
                    ))}
                  </div>
                  {corners.length === 4 && <p role="alert">{t.invalid}</p>}
                </>
              )}
              {p.playing && <p>{t.pauseFirst}</p>}
              <div className="clip-row">
                {projection ? (
                  <button
                    aria-pressed={tool === 'check'}
                    onClick={() => choose(tool === 'check' ? undefined : 'check')}
                  >
                    {tool === 'check' ? t.checkEnd : t.check}
                  </button>
                ) : (
                  <button
                    disabled={!corners.length}
                    onClick={() => setCorners(corners.slice(0, -1))}
                  >
                    <Undo2 />
                    {t.undo}
                  </button>
                )}
                <button
                  disabled={!corners.length}
                  onClick={() => {
                    choose()
                    setCorners([])
                    // Geometry picked under the old projection is invalid.
                    const { cue, object, angle } = baseline
                    setSetup({ ...setup, cue, object, angle })
                  }}
                >
                  {t.reset}
                </button>
              </div>
              {tool === 'check' && (
                <>
                  <p>{t.checkHint}</p>
                  {check.length === 2 && (
                    <div className="clip-row">
                      <output>{n(100 * norm(sub(check[0], check[1])))} cm</output>
                      <button onClick={() => setCheck([])}>{t.checkAgain}</button>
                    </div>
                  )}
                </>
              )}
              {file ? <FrameRate player={p} /> : <b>{t.fps} · 30</b>}
              {projection && (
                <SetupPanel setup={setup} change={setSetup} tool={tool} choose={choose} />
              )}
              <p>{t.ready}</p>
              <button
                className="primary"
                disabled={!paused || !projection || !legal(setup) || p.frame >= p.last}
                onClick={() => {
                  setOrigin(p.frame)
                  changePhase('predict')
                }}
              >
                {t.start}
                <ArrowRight />
              </button>
            </>
          )}
          {phase !== 'calibrate' && (
            <p>
              {t.startLabel} · F {origin} · {n(start, 3)} s
            </p>
          )}
          {phase === 'predict' && (
            <>
              <h3>
                {t.predict} · {prediction.length} {t.points}
              </h3>
              <p>{t.drawHint}</p>
              <div className="clip-row">
                <button
                  disabled={!prediction.length}
                  onClick={() => editPath(prediction.slice(0, -1))}
                >
                  <Undo2 />
                  {t.undo}
                </button>
                <button disabled={!prediction.length} onClick={() => editPath([])}>
                  {t.clear}
                </button>
              </div>
              {prediction.length === 1 && <p>{t.needLine}</p>}
              <button className="primary" disabled={!drawing} onClick={() => changePhase('track')}>
                {t.begin}
                <ArrowRight />
              </button>
              {!prediction.length && (
                <button className="clip-alt" onClick={() => changePhase('track')}>
                  {t.skip}
                </button>
              )}
              <button
                className="clip-alt"
                onClick={() => {
                  editPath([])
                  changePhase('calibrate')
                }}
              >
                {t.back}
              </button>
            </>
          )}
          {(phase === 'track' || phase === 'results') && (
            <>
              {time < start ? (
                <p role="status">{t.before}</p>
              ) : time >= end ? (
                <p role="status">{t.afterCut}</p>
              ) : null}
              {phase === 'track' && (
                <>
                  <h3>
                    {t.track} · F {p.frame}
                  </h3>
                  <p>{p.playing ? t.pauseFirst : t.markHint}</p>
                  <div className="clip-row">
                    {(['occluded', 'missing', 'cut'] as const).map((gap) => (
                      <button
                        key={gap}
                        disabled={!canMark}
                        onClick={() => updateMarks(putMark(marks, { time, gap }))}
                      >
                        {t[gap]}
                      </button>
                    ))}
                  </div>
                  <p>{t.gapHelp}</p>
                  <label className="clip-slider">
                    <span className="spread">
                      {t.uncertainty}
                      <b>± {n(radius, 1)} cm</b>
                    </span>
                    <input
                      aria-label={t.uncertainty}
                      type="range"
                      min=".1"
                      max="10"
                      step=".1"
                      value={radius}
                      onChange={(e) => {
                        setRadius(e.target.valueAsNumber)
                        setSaved(false)
                        dirty(true)
                      }}
                    />
                  </label>
                  <p>{t.uncertaintyHint}</p>
                  <button
                    className="primary"
                    disabled={!canReview || !paused}
                    onClick={() => changePhase('results')}
                  >
                    {t.review}
                    <ArrowRight />
                  </button>
                </>
              )}
              {result && (
                <>
                  {shot?.status !== 'rest' && <p role="status">{t.incomplete}</p>}
                  <Summary result={result} radius={radius} />
                  <div className="clip-row">
                    <button
                      onClick={() => {
                        if (p.playing) p.toggle()
                        changePhase('track')
                      }}
                    >
                      {t.edit}
                    </button>
                    <button className="primary" onClick={exportData}>
                      <Download />
                      {t.download}
                    </button>
                  </div>
                  {saved && <p role="status">{t.saved}</p>}
                </>
              )}
              <FrameLog
                marks={marks}
                frame={p.frame}
                fps={p.fps}
                seek={p.seek}
                result={result}
                remove={(time) => updateMarks(marks.filter((m) => m.time !== time))}
              />
            </>
          )}
        </section>
      </div>
    </>
  )
}
