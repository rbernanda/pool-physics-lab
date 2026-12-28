import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Download, Undo2, ArrowRight } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import { downloadCsv } from '@/shared/download'
import { legal, practice, straight, type Setup } from '@/domain/practice'
import { norm, sub, modelVersion, type Point } from '@/physics/model'
import { protocolSetup } from '@/features/validation/protocols'
import { checkRest } from '@/features/validation/video-rest'
import { compareVideo, type Mark } from './analysis'
import { calibrate, onTable } from './projection'
import { exampleCorners, putMark, cutTime } from './frames'
import { SpeedInfo, SpeedPanel, type AppliedSpeed, type Interval } from './speed-panel'
import { initialRail, RailPanel, RailShortcuts, type RailDraft } from './rail-panel'
import { RailReport } from './rail-report'
import { compareRail } from './rail-comparison'
import type { RailReading } from './rail'
import { videoCsv } from './csv'
import { useTransport, Player, FrameRate } from './transport'
import { Stage, steps, type Step } from './stage'
import { FrameLog, Summary } from './report'
import { SetupPanel, type Tool } from './setup-panel'
import { TrialPlan, useClipCheck } from './trial-plan'
import { TrialReview, TrialReceipt, RestStatus, type Receipt } from './trial-review'
import { analysisOnly, readyToMeasure } from './trial'

type Props = {
  file: File | null
  railExample?: boolean
  initial: Setup
  dirty: (value: boolean) => void
  top: () => void
}

export function Workspace({ file, initial, dirty, top, railExample = false }: Props) {
  const { t } = useTranslation('video')
  const { t: j } = useTranslation('video', { keyPrefix: 'trial' })
  const { t: v } = useTranslation('validation')
  const locale = useLocale()
  const cornerLabels = t('corners', { returnObjects: true })
  const p = useTransport(file, railExample)
  const [plan, setPlan] = useState(analysisOnly)
  const measuring = plan.purpose !== 'analysis'
  const clip = useClipCheck(file, measuring)
  const [reviewing, setReviewing] = useState(false)
  const [receipt, setReceipt] = useState<Receipt>()
  const [phase, setPhase] = useState<Step>('calibrate')
  const [baseline] = useState(() =>
    file ? initial : railExample ? protocolSetup('left') : straight('stop'),
  )
  const [setup, setSetup] = useState(baseline)
  const [corners, setCorners] = useState<Point[]>(() => (file ? [] : exampleCorners))
  const [tool, setTool] = useState<Tool>()
  const [check, setCheck] = useState<Point[]>([])
  const [origin, setOrigin] = useState(0)
  const [prediction, setPrediction] = useState<Point[]>([])
  const [marks, setMarks] = useState<Mark[]>([])
  const [interval, setIntervalSelection] = useState<Interval>({})
  const [railDraft, setRailDraft] = useState<RailDraft>(initialRail)
  const [rail, setRail] = useState<RailReading>()
  const [applied, setApplied] = useState<AppliedSpeed>()
  const effective = useMemo(
    () => (applied ? { ...setup, speed: applied.speed } : setup),
    [setup, applied],
  )
  const restAfter = rail?.frames[3] ?? applied?.evidence.endFrame ?? origin
  const firstContact = rail ? undefined : applied?.evidence.firstContactFrame
  const fitEnd = applied && applied.evidence.endFrame / p.fps
  const [radius, setRadius] = useState(1)
  const [outside, setOutside] = useState(false)
  const [saved, setSaved] = useState(false)
  const projection = useMemo(() => calibrate(corners), [corners])
  const start = origin / p.fps
  const time = p.frame / p.fps
  const end = cutTime(marks)
  const rest = useMemo(
    () => (measuring ? checkRest(marks, restAfter, p.fps, radius, firstContact) : undefined),
    [measuring, marks, restAfter, p.fps, radius, firstContact],
  )
  const shot = useMemo(
    () => (phase === 'results' ? practice(effective) : undefined),
    [phase, effective],
  )
  const railComparison = useMemo(
    () => (rail && shot ? compareRail(rail, shot, p.fps) : undefined),
    [rail, shot, p.fps],
  )
  const result = useMemo(
    () => shot && compareVideo(shot, start, marks, prediction, radius, fitEnd),
    [shot, start, marks, prediction, radius, fitEnd],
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
  function lockRail(next?: RailReading) {
    setRail(next)
    setSaved(false)
    dirty(true)
  }
  function changeSpeed(next?: AppliedSpeed) {
    setRail(undefined)
    setApplied(next)
    setSaved(false)
    dirty(true)
  }
  function updateMarks(rows: Mark[], changedTime = time) {
    if (rail && changedTime <= rail.frames[3] / p.fps) setRail(undefined)
    if (fitEnd !== undefined && changedTime <= fitEnd) setApplied(undefined)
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
  const marking = phase === 'track' && canMark && !reviewing
  const selecting = phase === 'calibrate' && (corners.length < 4 || !!tool)
  const interactive = paused && (selecting || phase === 'predict' || marking)
  function exportData() {
    if (!result || !shot) return
    downloadCsv(
      videoCsv({
        source: file ? 'user_clip' : 'synthetic_sample',
        setup: effective,
        speed: applied?.evidence,
        rail,
        railComparison,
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
        {t('unsupported')}
      </p>
    )
  return (
    <>
      <ol className="clip-steps">
        {steps.map((key, i) => (
          <li key={key} aria-current={phase === key ? 'step' : undefined}>
            <b>{i + 1}</b>
            {t(key)}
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
            <p role="status">{t('loading')}</p>
          ) : (
            <Player
              player={p}
              locked={phase === 'predict'}
              start={phase === 'calibrate' ? undefined : origin}
            />
          )}
          {railExample && phase === 'track' && !reviewing && (
            <RailShortcuts player={p} marks={marks} frame={railDraft.frame} />
          )}
          {phase === 'results' && (
            <div className="clip-legend">
              <span>{t('observed')}</span>
              <span>{t('model')}</span>
              {drawing && <span>{t('drawing')}</span>}
            </div>
          )}
          {outside && <p role="alert">{t('outside')}</p>}
          {interactive && <p className="clip-keyhint">{t('keyHint')}</p>}
        </section>
        <section className="clip-work">
          <div className="clip-id">
            {file ? file.name : railExample ? t('railSample') : t('sample')}
          </div>
          {phase === 'calibrate' && (
            <>
              {!file && corners === exampleCorners && (
                <p>{railExample ? t('railNote') : t('exampleNote')}</p>
              )}
              <h3>
                {projection ? (
                  <>
                    <Check />
                    {t('calibrated')}
                  </>
                ) : (
                  t('calibrate') + ' · ' + corners.length + ' / 4'
                )}
              </h3>
              {!projection && (
                <>
                  <p>{t('cornerHelp')}</p>
                  <div className="clip-corners">
                    {cornerLabels.map((label, i) => (
                      <span key={label} aria-current={corners.length === i}>
                        {i + 1} · {label}
                      </span>
                    ))}
                  </div>
                  {corners.length === 4 && <p role="alert">{t('invalid')}</p>}
                </>
              )}
              {p.playing && <p>{t('pauseFirst')}</p>}
              <div className="clip-row">
                {projection ? (
                  <button
                    aria-pressed={tool === 'check'}
                    onClick={() => choose(tool === 'check' ? undefined : 'check')}
                  >
                    {tool === 'check' ? t('checkEnd') : t('check')}
                  </button>
                ) : (
                  <button
                    disabled={!corners.length}
                    onClick={() => setCorners(corners.slice(0, -1))}
                  >
                    <Undo2 />
                    {t('undo')}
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
                  {t('reset')}
                </button>
              </div>
              {tool === 'check' && (
                <>
                  <p>{t('checkHint')}</p>
                  {check.length === 2 && (
                    <div className="clip-row">
                      <output>{n(100 * norm(sub(check[0], check[1])))} cm</output>
                      <button onClick={() => setCheck([])}>{t('checkAgain')}</button>
                    </div>
                  )}
                </>
              )}
              {file ? <FrameRate player={p} /> : <b>{t('fps')} · 30</b>}
              {projection && (
                <SetupPanel setup={setup} change={setSetup} tool={tool} choose={choose} />
              )}
              {file && <TrialPlan plan={plan} check={clip} change={setPlan} />}
              <p>{t('ready')}</p>
              <button
                className="primary"
                disabled={
                  !paused ||
                  !projection ||
                  !legal(setup) ||
                  p.frame >= p.last ||
                  !readyToMeasure(plan, clip.id)
                }
                onClick={() => {
                  setOrigin(p.frame)
                  changePhase('predict')
                }}
              >
                {t('start')}
                <ArrowRight />
              </button>
            </>
          )}
          {phase !== 'calibrate' && (
            <p>
              {plan.purpose !== 'analysis' && <b>{v(plan.purpose)} · </b>}
              {t('startLabel')} · F {origin} · {n(start, 3)} s
            </p>
          )}
          {phase === 'predict' && (
            <>
              <h3>
                {t('predict')} · {prediction.length} {t('points')}
              </h3>
              <p>{t('drawHint')}</p>
              <div className="clip-row">
                <button
                  disabled={!prediction.length}
                  onClick={() => editPath(prediction.slice(0, -1))}
                >
                  <Undo2 />
                  {t('undo')}
                </button>
                <button disabled={!prediction.length} onClick={() => editPath([])}>
                  {t('clear')}
                </button>
              </div>
              {prediction.length === 1 && <p>{t('needLine')}</p>}
              <button className="primary" disabled={!drawing} onClick={() => changePhase('track')}>
                {t('begin')}
                <ArrowRight />
              </button>
              {!prediction.length && (
                <button className="clip-alt" onClick={() => changePhase('track')}>
                  {t('skip')}
                </button>
              )}
              <button
                className="clip-alt"
                onClick={() => {
                  editPath([])
                  changePhase('calibrate')
                }}
              >
                {t('back')}
              </button>
            </>
          )}
          {(phase === 'track' || phase === 'results') && (
            <>
              {time < start ? (
                <p role="status">{t('before')}</p>
              ) : time >= end ? (
                <p role="status">{t('afterCut')}</p>
              ) : null}
              {reviewing && rest?.ok && (
                <TrialReview
                  plan={plan}
                  clipId={clip.id}
                  origin={origin}
                  radius={radius}
                  setup={effective}
                  speed={applied?.evidence}
                  rail={rail}
                  player={p}
                  check={rest}
                  top={top}
                  back={() => {
                    setReviewing(false)
                    top()
                  }}
                  done={(data) => {
                    setReceipt(data)
                    setReviewing(false)
                    dirty(drawing || marks.length > 3 + (applied ? 2 : 0) + (rail ? 4 : 0))
                    changePhase('results')
                  }}
                />
              )}
              {phase === 'track' && !reviewing && (
                <>
                  <h3>
                    {t('track')} · F {p.frame}
                  </h3>
                  <p>{p.playing ? t('pauseFirst') : t('markHint')}</p>
                  <div className="clip-row">
                    {(['occluded', 'missing', 'cut'] as const).map((gap) => (
                      <button
                        key={gap}
                        disabled={!canMark}
                        onClick={() => updateMarks(putMark(marks, { time, gap }))}
                      >
                        {t(gap)}
                      </button>
                    ))}
                  </div>
                  <p>{t('gapHelp')}</p>
                  <label className="clip-slider">
                    <span className="spread">
                      {t('uncertainty')}
                      <b>± {n(radius, 1)} cm</b>
                    </span>
                    <input
                      aria-label={t('uncertainty')}
                      type="range"
                      min=".1"
                      max="10"
                      step=".1"
                      value={radius}
                      onChange={(e) => {
                        setApplied(undefined)
                        setRail(undefined)
                        setRadius(e.target.valueAsNumber)
                        setSaved(false)
                        dirty(true)
                      }}
                    />
                  </label>
                  <p>{t('uncertaintyHint')}</p>
                  <SpeedPanel
                    setup={setup}
                    marks={marks}
                    strikeFrame={origin}
                    uncertaintyCm={radius}
                    player={p}
                    top={top}
                    canMark={canMark}
                    interval={interval}
                    select={(next) => {
                      if (rail && next.firstContactFrame !== interval.firstContactFrame) lockRail()
                      setIntervalSelection(next)
                    }}
                    applied={applied}
                    change={changeSpeed}
                  />
                  <RailPanel
                    player={p}
                    top={top}
                    canMark={canMark}
                    example={railExample}
                    fps={p.fps}
                    strikeFrame={origin}
                    uncertaintyCm={radius}
                    object={setup.object}
                    marks={marks}
                    draft={railDraft}
                    select={setRailDraft}
                    locked={rail}
                    lock={lockRail}
                    firstContact={interval.firstContactFrame}
                    speed={applied?.evidence}
                  />
                  {rest && (
                    <>
                      <RestStatus check={rest} fps={p.fps} />
                      <button
                        className="primary"
                        disabled={!rest.ok || !paused}
                        onClick={() => {
                          if (!rest.ok) return
                          p.seek(rest.frames[2].frame)
                          setReviewing(true)
                          top()
                        }}
                      >
                        {j('review')}
                        <ArrowRight />
                      </button>
                      <p>{j('bypassHint')}</p>
                    </>
                  )}
                  <button
                    className={measuring ? 'clip-alt' : 'primary'}
                    disabled={!canReview || !paused}
                    onClick={() => {
                      setPlan(analysisOnly)
                      changePhase('results')
                    }}
                  >
                    {measuring ? j('bypass') : t('review')}
                    <ArrowRight />
                  </button>
                </>
              )}
              {result && (
                <>
                  {shot?.status !== 'rest' && <p role="status">{t('incomplete')}</p>}
                  {receipt && shot && (
                    <TrialReceipt
                      data={receipt}
                      shot={shot}
                      player={p}
                      onRemoved={() => {
                        setReceipt(undefined)
                        setPlan(analysisOnly)
                        dirty(!saved)
                      }}
                    />
                  )}
                  {applied && <SpeedInfo {...applied} origin={origin} />}
                  {rail && <RailReport reading={rail} comparison={railComparison} />}
                  <Summary result={result} radius={radius} />
                  <div className="clip-row">
                    {!receipt && (
                      <button
                        onClick={() => {
                          if (p.playing) p.toggle()
                          changePhase('track')
                        }}
                      >
                        {t('edit')}
                      </button>
                    )}
                    <button className="primary" onClick={exportData}>
                      <Download />
                      {t('download')}
                    </button>
                  </div>
                  {saved && <p role="status">{t('saved')}</p>}
                </>
              )}
              {!reviewing && (
                <FrameLog
                  marks={marks}
                  frame={p.frame}
                  fps={p.fps}
                  seek={p.seek}
                  result={result}
                  remove={(time) =>
                    updateMarks(
                      marks.filter((m) => m.time !== time),
                      time,
                    )
                  }
                />
              )}
            </>
          )}
        </section>
      </div>
    </>
  )
}
