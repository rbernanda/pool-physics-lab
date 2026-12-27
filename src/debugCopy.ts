import type { Locale } from './i18n'
import type { Contact } from './physics/model'
import { inspectorCopy } from './inspectorCopy'
import { railName } from './scoring'

const id = {
  back: 'Kembali ke hasil',
  download: 'Unduh CSV',
  earlier: 'Frame sebelumnya',
  later: 'Frame berikutnya',
  jump: 'Lompat ke kontak',
  timeline: 'Frame simulasi',
  time: 'Waktu simulasi',
  angle: 'Sudut',
  normal: 'Sudut diukur dari garis normal putus-putus. Tanda — berarti tidak ada arah gerak.',
  mouth: 'Normal mengikuti bidang mulut lubang. Tidak ada pantulan.',
  guide: 'Gerak awal hanya ilustrasi. Waktu nol dimulai saat kontak stun yang ditentukan.',
  free: 'Waktu nol dimulai tepat setelah stik mengenai bola putih.',
  axes: 'Titik nol di kiri bawah. +X ke kanan, +Y menjauh, +Z ke atas. Spin dalam RPM.',
  play: 'Putar simulasi',
  speed: 'Laju',
  illustration: 'Ilustrasi',
  strike: 'Pukulan',
  prescribed: 'Stun awal',
  sample: 'Gerak',
  before: 'Sebelum',
  after: 'Sesudah',
  rest: 'Berhenti',
  timeout: 'Batas waktu',
  interrupted: 'Terputus',
  incomplete: 'Simulasi belum tuntas. Frame terakhir belum tentu posisi akhir.',
}

const en: typeof id = {
  back: 'Back to results',
  download: 'Download CSV',
  earlier: 'Previous frame',
  later: 'Next frame',
  jump: 'Jump to contact',
  timeline: 'Simulation frame',
  time: 'Simulation time',
  angle: 'Angle',
  normal: 'Angles use the dashed normal as reference. A dash means no direction of motion.',
  mouth: 'The normal is perpendicular to the pocket entrance. There is no rebound.',
  guide: 'The approach is illustrative. Time starts at the prescribed stun contact.',
  free: 'Time starts just after the cue strikes the cue ball.',
  axes: 'Origin at bottom left. +X right, +Y away, +Z up. Spin in RPM.',
  play: 'Play simulation',
  speed: 'Speed',
  illustration: 'Illustration',
  strike: 'Strike',
  prescribed: 'Preset stun',
  sample: 'Motion',
  before: 'Before',
  after: 'After',
  rest: 'Rest',
  timeout: 'Time limit',
  interrupted: 'Interrupted',
  incomplete: 'The simulation did not finish. The last frame may differ from the final position.',
}
export const debugCopy = { id, en }

export function contactName(event: Contact, locale: Locale) {
  const t = inspectorCopy[locale]
  if (event.kind === 'ball') return t.cue + ' × ' + t.object
  return t[event.id] + ' · ' + (event.kind === 'pocket' ? t.pocket : railName(event.rail!, locale))
}
