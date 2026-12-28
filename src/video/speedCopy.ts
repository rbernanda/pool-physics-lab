import { useLocale } from '../i18n'

const id = {
  manual: 'Manual',
  source: 'Dari video',
  select: 'Frame akhir',
  jump: 'Lihat frame pengukuran',
  clear: 'Hapus batas kontak',
  cutoff:
    'Opsional · Pilih frame saat bola putih pertama kali mengenai bola lain, rail atau lubang.',
  start: 'Tandai pusat bola putih pada frame awal pukulan.',
  end: 'Tandai lagi sebelum kontak pertama, minimal dua frame setelah awal pukulan.',
  window: 'Pilih tanda minimal dua frame setelah pukulan dan paling lambat 0,25 detik.',
  gap: 'Ada bagian tertutup, frame hilang atau pergantian kamera. Pilih akhir sebelum jeda.',
  contact:
    'Ada kemungkinan kontak. Pilih frame lebih awal, sebelum menyentuh bola lain, rail atau lubang.',
  alignment: 'Periksa posisi awal dan arah bidik. Keduanya harus sesuai dengan tanda.',
  path: 'Lintasan berbelok atau berbalik. Periksa tanda atau pilih rentang yang lebih pendek.',
  invalid: 'Periksa posisi, waktu dan setelan pukulan.',
  position: 'Galat posisi',
  timing: 'Waktu ±1 frame',
  bounds: 'Rentang laju rata-rata jika hanya satu sumber galat yang berubah.',
  faster: 'Topspin kuat membuat gesekan kain mempercepat bola setelah pukulan.',
  slower: 'Gesekan kain memperlambat bola setelah pukulan.',
  model: 'Estimasi memakai setelan tip dan kain saat ini.',
  tiny: 'Jarak belum melebihi dua kali radius galat. Coba tanda yang lebih jauh.',
  range: 'Tidak ada laju awal yang cocok dalam rentang 0,2–5 m/s. Periksa FPS, skala dan tanda.',
  confirm: 'Saya memeriksa seluruh rentang. Bola terlihat, bergerak lurus, tanpa jeda atau kontak.',
  apply: 'Pakai estimasi',
  restore: 'Pulihkan laju',
  applied:
    'Dipakai untuk video ini. Mengubah tanda dalam rentang atau ketidakpastian posisi akan memulihkan laju semula.',
  independent:
    'Statistik model hanya memakai tanda setelah rentang estimasi. Semua tanda tetap ada di catatan frame.',
  review: 'Tiga tanda posisi diam harus terpisah dari rentang estimasi.',
}

const en: typeof id = {
  manual: 'Manual',
  source: 'From video',
  select: 'End frame',
  jump: 'Inspect measurement frame',
  clear: 'Clear contact limit',
  cutoff:
    'Optional · Select the frame when the cue ball first touches another ball, a cushion or a pocket.',
  start: 'Mark the cue ball center on the strike frame.',
  end: 'Mark it again before first contact, at least two frames after the strike.',
  window: 'Pick a mark at least two frames after the strike and within 0.25 seconds.',
  gap: 'There is an occlusion, missing frame or camera cut. End the interval before the gap.',
  contact:
    'Possible contact. Pick an earlier frame before the cue ball reaches another ball, a cushion or a pocket.',
  alignment: 'Check the starting position and aim against your marks.',
  path: 'The path bends or reverses. Check your marks or choose a shorter interval.',
  invalid: 'Check your positions, timing and shot setup.',
  position: 'Position error',
  timing: 'Timing ±1 frame',
  bounds: 'Each range varies one source of error at a time for the average speed.',
  faster: 'With strong topspin, cloth friction speeds the ball up after the strike.',
  slower: 'Cloth friction slows the ball after the strike.',
  model: 'The estimate uses your current tip and cloth settings.',
  tiny: 'Displacement is within two marking radii. Try a more distant mark.',
  range: 'No launch speed fits within 0.2–5 m/s. Check the FPS, scale and marks.',
  confirm:
    'I checked the whole interval. The ball stayed visible and moved straight with no gaps or contacts.',
  apply: 'Apply estimate',
  restore: 'Restore speed',
  applied:
    'Applied to this clip. Editing marks in the interval or changing position uncertainty restores the original speed.',
  independent:
    'Model statistics only use marks after the estimate interval. All marks remain in the frame log.',
  review: 'The three rest marks must be separate from the estimate interval.',
}

export const useSpeedCopy = () => (useLocale() === 'id' ? id : en)
