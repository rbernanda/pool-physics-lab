import { useTranslation } from 'react-i18next'
import { useLocale } from '@/shared/i18n'
import { format } from '@/shared/format'
import { legal, type Setup } from '@/domain/practice'
import { maxTip } from '@/physics/model'

export type Tool = 'check' | 'cue' | 'object' | 'aim'
type Props = {
  setup: Setup
  tool?: Tool
  choose: (tool?: Tool) => void
  change: (s: Setup) => void
}

export function SetupPanel({ setup: s, change, tool, choose }: Props) {
  const { t } = useTranslation('video')
  const locale = useLocale()
  const n = (v: number, d = 2) => format(v, d, locale)
  const names = { cue: t('chooseCue'), object: t('chooseObject'), aim: t('aimHere') }
  const slide = (
    name: string,
    v: number,
    min: number,
    max: number,
    step: number,
    changeValue: (v: number) => void,
    unit: string,
  ) => (
    <label className="clip-slider">
      <span className="spread">
        {name}
        <b>
          {n(v)}
          {unit}
        </b>
      </span>
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        step={step}
        value={v}
        onChange={(e) => changeValue(e.target.valueAsNumber)}
      />
    </label>
  )
  return (
    <>
      {!legal(s) && <p role="alert">{t('badSetup')}</p>}
      <details
        className="clip-setup"
        onToggle={(e) => {
          if (!e.currentTarget.open && tool !== 'check') choose()
        }}
      >
        <summary>
          {t('setup')} · {n(s.speed)} m/s
        </summary>
        <p>{t('setupHint')}</p>
        <b>{t('adjust')}</b>
        {(['cue', 'object', 'aim'] as const).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={tool === key}
            onClick={() => choose(tool === key ? undefined : key)}
          >
            <span>{names[key]}</span>
            <span>
              {key === 'aim'
                ? n((s.angle * 180) / Math.PI) + '°'
                : n(s[key].x * 100) + ' · ' + n(s[key].y * 100) + ' cm'}
            </span>
          </button>
        ))}
        {slide(
          t('aim'),
          (s.angle * 180) / Math.PI,
          -180,
          180,
          0.1,
          (degrees) => change({ ...s, angle: (degrees * Math.PI) / 180 }),
          '°',
        )}
        {slide(t('speed'), s.speed, 0.2, 5, 0.01, (speed) => change({ ...s, speed }), ' m/s')}
        {(['x', 'y'] as const).map((k) => (
          <div key={k}>
            {slide(
              'Tip ' + k.toUpperCase(),
              s.tip[k],
              -maxTip,
              maxTip,
              0.01,
              (value) => change({ ...s, tip: { ...s.tip, [k]: value } }),
              ' R',
            )}
          </div>
        ))}
        {slide(t('friction'), s.slide, 0.1, 0.35, 0.01, (slide) => change({ ...s, slide }), '')}
      </details>
    </>
  )
}
