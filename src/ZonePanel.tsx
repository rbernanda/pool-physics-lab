import { CheckCircle2, Crosshair, Move, Target } from 'lucide-react'
import { type Locale, useLocale } from './i18n'
import { W, add, vec, type Point, type Result } from './physics/model'
import { diamondUnit } from './copy'
import { format } from './scoring'
import { useLab, toggleZone, placeZone, adjustZone } from './store'
import { evaluateZone, type Zone } from './zone'

const labels = {
  id: {
    title: 'Zona target',
    move: 'Pindah',
    cancel: 'Batal',
    radius: 'Radius',
    place: 'Ketuk meja untuk menempatkan zona. Gunakan tombol panah untuk menggesernya.',
    aim: 'Masukkan bola 1 dan hentikan pusat bola putih di dalam lingkaran.',
    instructions: 'Tombol panah menggeser zona 1 cm. Tahan Shift untuk 1 mm.',
    center: 'Pusat zona dari kiri dan belakang',
    success: 'Bola 1 masuk, putih di zona',
    outside: 'Bola 1 masuk, putih di luar zona',
    miss: 'Bola 1 tidak terkena',
    noPot: 'Bola 1 belum masuk',
    scratch: 'Scratch',
    incomplete: 'Posisi akhir belum diketahui',
    distance: 'dari pusat zona',
    closer: 'lebih dekat dari acuan',
    farther: 'lebih jauh dari acuan',
    same: 'Jarak sama dengan acuan',
  },
  en: {
    title: 'Target zone',
    move: 'Move',
    cancel: 'Cancel',
    radius: 'Radius',
    place: 'Tap the table to place the zone or use the arrow keys to move it.',
    aim: 'Pocket the 1 ball and stop the center of the cue ball inside the circle.',
    instructions: 'Arrow keys move the zone 1 cm. Hold Shift for 1 mm.',
    center: 'Zone center from left and near rails',
    success: '1 ball in, cue ball in the zone',
    outside: '1 ball in, cue ball outside',
    miss: 'Missed the 1 ball',
    noPot: 'The 1 ball stayed up',
    scratch: 'Scratch',
    incomplete: 'Final position unknown',
    distance: 'from target center',
    closer: 'closer than baseline',
    farther: 'farther than baseline',
    same: 'Same distance as baseline',
  },
}

const steps: Record<string, Point> = {
  ArrowRight: vec(1, 0),
  ArrowLeft: vec(-1, 0),
  ArrowUp: vec(0, 1),
  ArrowDown: vec(0, -1),
}

export function ZoneControls() {
  const locale = useLocale()
  const text = labels[locale]
  const { zone, placing } = useLab()
  return (
    <div className="zone-picker">
      <div className="spread">
        <button role="switch" aria-checked={!!zone} onClick={toggleZone}>
          <Target />
          {text.title}
          <i aria-hidden="true" />
        </button>
        {zone && (
          <button
            className="move-target"
            aria-pressed={placing}
            aria-describedby="zone-key"
            onClick={() => placeZone(!placing)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') placeZone(false)
              if (steps[e.key]) {
                e.preventDefault()
                adjustZone(add(zone.center, steps[e.key], e.shiftKey ? 0.001 : 0.01))
              }
            }}
          >
            <Move />
            {placing ? text.cancel : text.move}
          </button>
        )}
      </div>
      {zone && (
        <>
          <div className="spread sizes" role="group" aria-label={text.radius}>
            <span>{text.radius}</span>
            {[8, 16, 24].map((cm) => (
              <button
                key={cm}
                aria-pressed={zone.radius === cm / 100}
                onClick={() => adjustZone(zone.center, cm / 100)}
              >
                {cm} cm
              </button>
            ))}
          </div>
          <p>{placing ? text.place : text.aim}</p>
          <span className="zone-description" id="zone-key" aria-live="polite">
            {text.instructions} {text.center} {format(zone.center.x * 100, 1, locale)} cm,{' '}
            {format(zone.center.y * 100, 1, locale)} cm.
          </span>
        </>
      )}
    </div>
  )
}

function difference(current: number, base: number, locale: Locale) {
  const delta = current - base
  const t = labels[locale]
  if (Math.abs(delta) < 0.0005) return t.same
  return format(Math.abs(delta) * 100, 1, locale) + ' cm ' + (delta < 0 ? t.closer : t.farther)
}

export function ZoneFeedback({
  zone,
  shot,
  baseline,
}: {
  zone: Zone
  shot: Result
  baseline?: Result
}) {
  const locale = useLocale()
  const text = labels[locale]
  const { distance, status } = evaluateZone(shot, zone)
  const previous = baseline && evaluateZone(baseline, zone)
  const success = status === 'success'
  return (
    <section className={'zone-result ' + (success ? 'hit' : '')}>
      <div className="spread">
        <b>
          {success ? <CheckCircle2 /> : <Crosshair />}
          {text[status]}
        </b>
        <span>
          {text.radius} {Math.round(zone.radius * 100)} cm
        </span>
      </div>
      {distance !== undefined && (
        <>
          <div>
            {format(distance * 100, 1, locale)} cm {text.distance} ·{' '}
            {format((4 * distance) / W, 2, locale)}{' '}
            {diamondUnit(Number(((4 * distance) / W).toFixed(2)), locale)}
          </div>
          {previous?.distance !== undefined && (
            <div className="ice">{difference(distance, previous.distance, locale)}</div>
          )}
        </>
      )}
    </section>
  )
}
