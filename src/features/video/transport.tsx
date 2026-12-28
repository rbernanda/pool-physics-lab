import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Play, Pause, SkipBack } from 'lucide-react'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import { frameRates, nominal, indexAt, lastFrame, seekTime } from './frames'

/** The player owns its media URL. React only receives changes of controls,
 * coarse playback updates and the paused frame, never a frame buffer. */
export function useTransport(file: File | null, railExample = false) {
  const ref = useRef<HTMLVideoElement>(null)
  const [duration, setDuration] = useState(0)
  const [ratio, setRatio] = useState(0.6)
  const [rate, setRate] = useState(30)
  const fps = nominal(rate)
  const [frame, setFrame] = useState(file ? 0 : 15)
  const [playing, setPlaying] = useState(false)
  const [seeking, setSeeking] = useState(false)
  const [error, setError] = useState<'unsupported' | 'blocked'>()
  const [speed, setSpeed] = useState(1)
  const last = lastFrame(duration, fps)
  useEffect(() => {
    const video = ref.current!
    const controller = new AbortController()
    let url: string | undefined
    function attach(blob: Blob) {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(blob)
      video.src = url
    }
    if (file) attach(file)
    else {
      // A static host may ignore Range. Buffer the small bundled example so
      // frame seeks work even on a server that only sends the whole file.
      const ext = video.canPlayType('video/mp4; codecs="avc1.42E01E"') ? 'mp4' : 'webm'
      const sample =
        import.meta.env.BASE_URL + (railExample ? 'rail-bounce.' : 'straight-stop.') + ext
      fetch(sample, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error('Sample unavailable')
          return response.blob()
        })
        .then(attach)
        .catch(() => {
          if (!controller.signal.aborted) setError('unsupported')
        })
    }
    return () => {
      controller.abort()
      video.pause()
      video.removeAttribute('src')
      video.load()
      if (url) URL.revokeObjectURL(url)
    }
  }, [file, railExample])

  function seek(target: number, frequency = fps, length = duration) {
    const video = ref.current!
    video.pause()
    setPlaying(false)
    const time = seekTime(target, frequency, length)
    setFrame(indexAt(time, frequency, length))
    video.currentTime = time
    setSeeking(video.seeking)
  }
  function sync() {
    const v = ref.current!
    setFrame(indexAt(v.currentTime, fps, duration))
  }
  function toggle() {
    const v = ref.current!
    if (!v.paused) {
      // Commit the selected frame synchronously. A late pause event must
      // never overwrite a scrub or a step made immediately afterwards.
      seek(indexAt(v.currentTime, fps, duration))
      return
    }
    if (frame === last) seek(0)
    setError(undefined)
    setPlaying(true)
    v.play().catch((err) => {
      if (err.name !== 'AbortError') {
        setPlaying(false)
        setError('blocked')
      }
    })
  }
  const media = {
    ref,
    onLoadedMetadata: () => {
      const v = ref.current!
      if (!Number.isFinite(v.duration) || v.duration <= 0 || !v.videoWidth || !v.videoHeight) {
        setError('unsupported')
        return
      }
      setDuration(v.duration)
      setRatio(v.videoWidth / v.videoHeight)
      seek(file ? 0 : 15, fps, v.duration)
    },
    onError: () => setError('unsupported'),
    onSeeked: () => setSeeking(!!ref.current?.seeking),
    onPlay: () => setPlaying(!ref.current?.paused),
    onPause: () => {
      const v = ref.current
      if (!v?.paused || !playing) return
      setPlaying(false)
      if (!v.seeking && duration) seek(indexAt(v.currentTime, fps, duration))
    },
    onTimeUpdate: () => {
      if (ref.current && !ref.current.paused) sync()
    },
  }
  function changeFps(value: number) {
    setRate(value)
    seek(Math.round((frame / fps) * nominal(value)), nominal(value))
  }
  function changeSpeed(value: number) {
    setSpeed(value)
    ref.current!.playbackRate = value
  }
  return {
    media,
    ratio,
    frame,
    fps,
    rate,
    speed,
    playing,
    seeking,
    last,
    seek,
    toggle,
    changeSpeed,
    changeFps,
    error,
    ready: duration > 0 && error !== 'unsupported',
  }
}
export type Transport = ReturnType<typeof useTransport>

export function Player({
  player: p,
  locked,
  start,
}: {
  player: Transport
  locked: boolean
  start?: number
}) {
  const { t } = useTranslation(['video', 'common'])
  const locale = useLocale()
  return (
    <div className="clip-player">
      <div className="spread">
        <b>
          F {p.frame} · {format(p.frame / p.fps, 3, locale)} s
        </b>
        <span>
          {p.last + 1} {t('common:frame', { count: p.last + 1 })}
        </span>
      </div>
      <input
        type="range"
        aria-label={t('timeline')}
        min="0"
        step="1"
        max={p.last}
        disabled={locked}
        value={p.frame}
        onChange={(e) => p.seek(e.target.valueAsNumber)}
      />
      <div className="clip-controls">
        <button
          type="button"
          aria-label={t('previous')}
          disabled={locked || p.frame === 0}
          onClick={() => p.seek(p.frame - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          className="clip-play"
          disabled={locked}
          aria-label={p.playing ? t('pause') : t('play')}
          onClick={p.toggle}
        >
          {p.playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
        <button
          type="button"
          aria-label={t('next')}
          disabled={locked || p.frame === p.last}
          onClick={() => p.seek(p.frame + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
        {start !== undefined && (
          <button
            type="button"
            aria-label={t('beforeTrial')}
            title={t('beforeTrial')}
            disabled={locked}
            onClick={() => p.seek(start)}
          >
            <SkipBack aria-hidden="true" />
          </button>
        )}
        <select
          aria-label={t('rate')}
          value={p.speed}
          onChange={(e) => p.changeSpeed(Number(e.target.value))}
        >
          {[0.25, 0.5, 1].map((v) => (
            <option key={v} value={v}>
              {format(v, v === 1 ? 0 : v === 0.5 ? 1 : 2, locale)}×
            </option>
          ))}
        </select>
      </div>
      {p.error && <p role="alert">{t(p.error)}</p>}
    </div>
  )
}

export function FrameRate({ player: p }: { player: Transport }) {
  const { t } = useTranslation('video')
  return (
    <>
      <label className="spread">
        {t('fps')}
        <select
          value={p.rate}
          disabled={p.playing}
          onChange={(e) => p.changeFps(Number(e.target.value))}
        >
          {frameRates.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <p>{t('fpsHint')}</p>
    </>
  )
}
