import { useLocale } from '../i18n'

const id = {
  title: 'Sudut rail',
  rail: 'Rail terukur',
  choose: 'Pilih rail dan jeda pada frame terdekat dengan pantulan bola putih.',
  mark: 'Tandai pantulan',
  clear: 'Hapus pantulan',
  points:
    'Tandai pusat putih dua kali sebelum dan dua kali setelah pantulan, masing-masing dalam 0,35 detik dari kontak.',
  sample: 'Contoh · Rail kanan, pantulan F 36. Tandai pusat putih di F 30, 35, 38 dan 43.',
  more: 'Kontak bola putih lainnya',
  order:
    'Tandai semua tumbukan bola putih sebelumnya sesuai urutan. Periksa juga kontak lain di antara empat tanda.',
  other: 'Jenis kontak lain',
  ball: 'Bola 1',
  hole: 'Lubang',
  add: 'Tambah kontak',
  remove: 'Hapus kontak',
  entry: 'Masuk',
  exit: 'Pantul',
  unresolved: 'arah sejajar rail belum pasti',
  toward: 'ke',
  bounds: 'Rentang sudut hanya memperhitungkan ketidakpastian posisi. 0° berarti tegak lurus rail.',
  lock: 'Kunci sudut',
  unlock: 'Edit sudut',
  locked: 'Terkunci',
  pending: 'Kunci sudut agar ikut dibandingkan.',
  confirm:
    'Urutan kontak bola putih sudah lengkap. Empat tanda terlihat jelas dan hanya mengapit satu pantulan.',
  invalid: 'Periksa nomor frame dan posisi pusat bola di dalam meja.',
  window: 'Pilih dua frame berurutan waktu pada tiap sisi, maksimal 0,35 detik dari pantulan.',
  gap: 'Rentang melewati bagian tertutup, frame hilang atau pergantian kamera.',
  contact:
    'Kemungkinan ada kontak lain atau perubahan arah. Periksa urutan dan pilih tanda lebih dekat ke pantulan.',
  speed:
    'Pilih tanda setelah rentang laju. Samakan kontak pertama dengan catatan laju atau pulihkan laju semula.',
  grazing:
    'Terlalu sejajar rail untuk memastikan pantulan. Perbesar jarak antartanda jika lintasan tetap jelas.',
  direction: 'Periksa rail dan urutan tanda. Bola harus mendekat lalu menjauh dari rail itu.',
  pocket: 'Jalur melewati mulut lubang. Pilih pantulan pada bagian rail yang utuh.',
  inconsistent:
    'Kedua lintasan tidak bertemu di rail pada waktu itu. Periksa frame pantulan dan tanda.',
  short: 'Jarak tanda terlalu pendek dibanding galat posisi. Perbesar jarak antartanda.',
  mismatch: 'Urutan kontak berbeda. Model mencapai',
  missing: 'Model tidak mencapai kontak yang dipilih.',
  blocked: 'Rentang model mencakup kontak lain atau data gerak tidak tersedia.',
  opposite: 'Arah gerak model dan rekaman berbeda. Sudut tidak dipasangkan.',
  instant: 'Model saat kontak',
  explain:
    'Model memakai selang waktu yang sama dari kontak. Arah bola bisa berubah setelah memantul karena gesekan kain.',
  delta: 'Δ = terukur − model',
  line: 'Normal',
  neutral: 'netral',
  seek: 'Periksa frame sudut',
  exampleFrame: 'Ke frame contoh',
}
const en: typeof id = {
  title: 'Rail angles',
  rail: 'Measured rail',
  choose: 'Select the rail and pause at the frame closest to the cue ball rebound.',
  mark: 'Mark bounce',
  clear: 'Clear bounce',
  points:
    'Mark the cue center twice before and twice after the bounce, each within 0.35 s of contact.',
  sample: 'Example · Right rail, bounce F 36. Mark the cue center on F 30, 35, 38 and 43.',
  more: 'Other cue ball contacts',
  order:
    'Record all earlier cue ball contacts in order. Check for extra contacts between the four marks.',
  other: 'Other contact type',
  ball: '1 ball',
  hole: 'Pocket',
  add: 'Add contact',
  remove: 'Remove contact',
  entry: 'Entry',
  exit: 'Rebound',
  unresolved: 'along-rail direction uncertain',
  toward: 'toward',
  bounds: 'Ranges account for position uncertainty only. A 0° angle is perpendicular to the rail.',
  lock: 'Lock angles',
  unlock: 'Edit angles',
  locked: 'Locked',
  pending: 'Lock the angles to include them in the comparison.',
  confirm:
    'I checked the full cue ball contact order. The four clear marks bracket just one bounce.',
  invalid: 'Check frame numbers and cue center positions on the table.',
  window: 'Pick two frames in time order on each side, within 0.35 s of the bounce.',
  gap: 'This interval crosses an occlusion, missing frame or camera cut.',
  contact:
    'Possible extra contact or direction change. Check the order and pick marks closer to this bounce.',
  speed:
    'Pick marks after the speed interval. Match the first contact to the speed record or restore the original speed.',
  grazing:
    'Too close to parallel to resolve the bounce. Separate the marks further if the path stays clear.',
  direction: 'Check the rail and order. The cue ball must approach that rail and move away.',
  pocket: 'The path crosses a pocket mouth. Select a bounce on a solid section of cushion.',
  inconsistent:
    'These paths do not meet at the rail at that time. Check the bounce frame and marks.',
  short: 'The marks are too close for this position uncertainty. Increase the separation.',
  mismatch: 'Contact order differs. The model reached',
  missing: 'The model did not reach this contact.',
  blocked: 'The model interval includes another contact or unavailable motion.',
  opposite: 'The model and recording have different directions of travel. Angles are unpaired.',
  instant: 'Model at impact',
  explain:
    'The model uses the same time offsets from contact. Cloth friction can turn the ball after the bounce.',
  delta: 'Δ = observed − model',
  line: 'Normal',
  neutral: 'neutral',
  seek: 'Inspect angle frame',
  exampleFrame: 'Go to example frame',
}
export const useRailCopy = () => (useLocale() === 'id' ? id : en)
