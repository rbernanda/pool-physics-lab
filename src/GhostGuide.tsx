import { CircleDashed } from 'lucide-react'
import { useLab, toggleGuide } from './store'
import { useLocale } from './i18n'
import { format } from './scoring'
import './guide.css'

const id = {
  centers: 'Garis pusat',
  tangent: 'Garis singgung',
  first: 'Kena rail dulu',
  full: 'Tumbukan lurus',
  noCut: 'Pada tumbukan lurus, bola putih datang tegak lurus terhadap garis singgung.',
  miss: 'Bola putih tidak akan mengenai bola 1. Coba ubah arah atau kekuatan pukulan.',
  unknown: 'Simulasi terhenti sebelum kontak bisa dipastikan.',
  stun: 'Saat stun ideal, bola putih bergerak sepanjang garis singgung.',
  follow: 'Dengan sisa follow, gesekan kain mendorong bola putih ke depan.',
  draw: 'Dengan sisa draw, gesekan kain menarik bola putih ke belakang.',
  left: 'ke kiri',
  right: 'ke kanan',
}
const en: typeof id = {
  centers: 'Line of centers',
  tangent: 'Tangent line',
  first: 'Rail first',
  full: 'Full hit',
  noCut: 'On a full hit the cue ball has zero speed along the tangent at contact.',
  miss: 'The cue ball misses the 1 ball. Try changing your aim or power.',
  unknown: 'The simulation stopped before contact could be determined.',
  stun: 'With ideal stun the cue ball leaves along the tangent.',
  follow: 'Residual follow causes cloth friction to push the cue ball forward.',
  draw: 'Residual draw causes cloth friction to pull the cue ball back.',
  left: 'left',
  right: 'right',
}

export function GhostToggle() {
  const enabled = useLab((s) => !!s.guide)
  return (
    <button className="ghost-toggle" aria-pressed={enabled} onClick={toggleGuide}>
      <CircleDashed />
      Ghost Ball
    </button>
  )
}

export function GhostGuide() {
  const locale = useLocale()
  const t = locale === 'id' ? id : en
  const { guide, revealed } = useLab()
  if (!guide) return null
  const hit = guide.contact
  if (!hit)
    return <aside className="ghost-note">{guide.shot.status === 'rest' ? t.miss : t.unknown}</aside>
  const angle = format(Math.abs(hit.throwDeg), 2, locale)
  const direction = hit.throwDeg > 0 ? t.left : t.right
  const shift =
    locale === 'id'
      ? `Throw menggeser arah bola 1 ${angle}° ${direction} dari garis pusat.`
      : `Throw sends the 1 ball ${angle}° ${direction} of the line of centers.`
  return (
    <aside className="ghost-note" aria-label="Ghost Ball">
      <div className="spread">
        <b>{hit.full ? t.full : 'Cut ' + format(hit.cutDeg, 1, locale) + '°'}</b>
        {hit.railFirst && <span>{t.first}</span>}
        <span>{hit.roll}</span>
      </div>
      <div className="guide-key">
        <span>{t.centers}</span>
        <span>{t.tangent} · 90°</span>
      </div>
      <p>
        {hit.full && t.noCut} {(!hit.full || hit.roll !== 'stun') && t[hit.roll]}
        {revealed && Math.abs(hit.throwDeg) >= 0.005 && ' ' + shift}
      </p>
    </aside>
  )
}
