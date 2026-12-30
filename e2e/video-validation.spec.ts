import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'
import { protocolSetup } from '@/domain/protocols'
import { lab, press, overlay, frame, mark, jump, checkSize } from './video-helpers'

// This independent UI fixture exercises the confirmation flow only in isolated
// Playwright storage. Its motion supplies no physical validation measurements.
const fixture = 'e2e/fixtures/review-test.webm'
const key = 'pool-physics-lab:trials:v1'
const journal = (page: Page) => page.evaluate((key) => localStorage.getItem(key), key)
const purpose = (page: Page) => lab(page).getByLabel('Tujuan rekaman')

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Latihan bebas', exact: true }).click()
  await page.getByLabel('Pilih latihan').selectOption('stop')
  await page.getByRole('button', { name: 'Analisis video', exact: true }).click()
})

async function prepare(page: Page, mobile: boolean, sample: 'calibration' | 'holdout') {
  const button = press(page),
    dialog = lab(page)
  await dialog.locator('input[type=file]').setInputFiles(fixture)
  await jump(page, 15)
  for (const [x, y] of [
    [60, 760],
    [420, 760],
    [420, 40],
    [60, 40],
  ])
    await mark(page, x, y, mobile)
  await expect(purpose(page)).toHaveValue('analysis')
  await purpose(page).selectOption(sample)
  await dialog.getByLabel('Meja & peralatan').fill('Test table')
  await dialog.getByLabel('Kain & kondisi').fill('Test cloth')
  await expect(button('Tetapkan awal pukulan')).toBeDisabled()
  await dialog.getByRole('checkbox').check()
  await checkSize(page)
  await button('Tetapkan awal pukulan').click()
  await button('Lanjut tanpa prediksi').click()
  await expect(purpose(page)).toHaveCount(0)
  await expect(button('Tinjau percobaan')).toBeDisabled()
}
async function point(page: Page, mobile: boolean, at: number, x = 252) {
  await jump(page, at)
  await mark(page, x, 208, mobile)
  await expect(press(page)('Ke frame ' + at)).toBeVisible()
}

test('review a holdout offline, save one observed finish and audit the journal after reload', async ({
  page,
  isMobile,
}, info) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 680 })
  await page.context().setOffline(true)
  const button = press(page),
    dialog = lab(page)
  await prepare(page, isMobile, 'holdout')
  await dialog.getByRole('slider', { name: 'Ketidakpastian posisi' }).fill('1.5')
  await point(page, isMobile, 30)
  await point(page, isMobile, 33)
  await point(page, isMobile, 36, 265)
  await expect(dialog).toContainText('Jarak antartanda')
  await expect(button('Tinjau percobaan')).toBeDisabled()
  await point(page, isMobile, 36, 253)
  await button('Tinjau percobaan').click()
  await expect(overlay(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(overlay(page).locator('.video-model')).toHaveCount(0)
  await expect(dialog).toContainText('Uji independen')
  await expect(button('Simpan & bandingkan')).toBeDisabled()
  await button('Tinjau frame 30').click()
  await expect(frame(page)).toHaveValue('30')
  await button('Tinjau frame 36').click()
  await expect(frame(page)).toHaveValue('36')
  await checkSize(page)
  await page.screenshot({ path: 'test-results/trial-review-' + info.project.name + '.png' })
  await dialog.getByRole('checkbox').check()
  expect(await journal(page)).toBeNull()
  await button('Simpan & bandingkan').click()
  await expect(dialog).toContainText('Satu percobaan masuk jurnal')
  await expect(overlay(page).locator('.video-model')).toHaveCount(1)
  await expect(button('Edit tanda')).toHaveCount(0)
  const stored = (await journal(page))!
  expect(stored).not.toMatch(/webm|review-test|blob:/)
  const entries = JSON.parse(stored).entries
  expect(entries).toHaveLength(1)
  const [trial] = entries
  expect(trial).toMatchObject({
    protocol: 'stop',
    sample: 'holdout',
    uncertaintyCm: 1.5,
    contacts: [],
    setup: { speed: 2.1 },
    video: { source: 'user_clip', strikeFrame: 15, fps: 30 },
  })
  expect(trial.objectRest).toBeUndefined()
  expect(trial.cueRest).toEqual(trial.video.frames[2].position)
  await button('EN').click()
  await button('Open journal').click()
  const history = page.locator('dialog.validation')
  await expect(history.locator('.trial-video')).toContainText('1 trial · 3 frames')
  await expect(history).toContainText('Series summary · 1')
  await expect(history).toContainText('Holdout')
  expect(await history.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/trial-journal-' + info.project.name + '.png' })
  const pending = page.waitForEvent('download')
  await history.getByRole('button', { name: 'Export CSV' }).click()
  const csv = await readFile(await (await pending).path(), 'utf8')
  expect(csv).not.toContain(trial.video.clipId)
  expect(csv).not.toContain('review-test')
  const lines = csv.trim().split('\r\n')
  expect(lines).toHaveLength(2)
  const row = lines[1].split(',')
  const col = (name: string) => row[lines[0].split(',').indexOf(name)]
  expect(
    [
      'source',
      'sample',
      'strike_time_s',
      'finish_time_s',
      'marker',
      'supporting_frames',
      'rest_2_frame',
    ].map(col),
  ).toEqual(['user_clip', 'holdout', '0.5', '1.2', 'cueRest', '3', '33'])
  expect(col('observed_x_m')).toBe(col('rest_3_x_m'))
  await history.getByRole('button', { name: 'Close validation' }).click()
  await expect(button('Close analysis')).toBeVisible()
  await button('Close analysis').click()
  await page.context().setOffline(false)
  await page.reload()
  await page.getByRole('button', { name: 'Free practice', exact: true }).click()
  await page.getByRole('button', { name: 'Video analysis', exact: true }).click()
  await lab(page)
    .locator('input[type=file]')
    .setInputFiles({
      name: 'renamed.webm',
      mimeType: 'video/webm',
      buffer: await readFile(fixture),
    })
  await dialog.getByLabel('Clip purpose').selectOption('calibration')
  await expect(dialog).toContainText('already in the journal')
  expect(await journal(page)).toBe(stored)
})

test('blocks the demo and both distributed files even when chosen as personal clips', async ({
  page,
}) => {
  const button = press(page)
  await button('Coba video contoh').click()
  await expect(frame(page)).toHaveValue('15')
  await expect(purpose(page)).toHaveCount(0)
  await button('Ganti video').click()
  for (const path of ['e2e/fixtures/straight-stop.webm', 'public/straight-stop.mp4']) {
    await lab(page).locator('input[type=file]').setInputFiles(path)
    await purpose(page).selectOption('holdout')
    await expect(lab(page)).toContainText('Video contoh hanya untuk latihan')
    await expect(button('Tetapkan awal pukulan')).toBeDisabled()
    await button('Ganti video').click()
  }
  expect(await journal(page)).toBeNull()
})

test('rejects short windows, breaks on gaps, and prevents saving after disclosure', async ({
  page,
  isMobile,
}) => {
  const button = press(page)
  await prepare(page, isMobile, 'calibration')
  for (const f of [30, 31, 32]) await point(page, isMobile, f)
  await expect(lab(page)).toContainText('terlalu singkat')
  await point(page, isMobile, 38)
  await expect(button('Tinjau percobaan')).toBeEnabled()
  await jump(page, 35)
  await button('Tertutup').click()
  await expect(button('Tinjau percobaan')).toBeDisabled()
  await expect(lab(page)).toContainText('tanpa jeda')
  await jump(page, 37)
  await button('Ganti sudut kamera').click()
  await jump(page, 38)
  await expect(overlay(page)).toHaveAttribute('aria-disabled', 'true')
  await button('Bandingkan tanpa menyimpan').click()
  await button('Edit tanda').click()
  await expect(button('Tinjau percobaan')).toHaveCount(0)
  expect(await journal(page)).toBeNull()
})

test('keeps a temporary trial accessible with unknown storage, then returns safely after deletion', async ({
  page,
  isMobile,
}) => {
  const before = '{"schemaVersion":999,"entries":[]}'
  await page.evaluate(({ key, before }) => localStorage.setItem(key, before), { key, before })
  const button = press(page)
  await prepare(page, isMobile, 'calibration')
  for (const at of [36, 40, 44]) await point(page, isMobile, at)
  await button('Tinjau percobaan').click()
  await lab(page).getByRole('checkbox').check()
  await button('Kembali ke tanda').click()
  await button('Tinjau percobaan').click()
  await expect(button('Simpan & bandingkan')).toBeDisabled()
  await lab(page).getByRole('checkbox').check()
  await button('Simpan & bandingkan').click()
  await expect(lab(page)).toContainText('tersimpan sementara')
  await expect(lab(page)).toContainText('Format penyimpanan tidak dikenali')
  expect(await journal(page)).toBe(before)
  await button('Buka jurnal').click()
  const history = page.locator('dialog.validation')
  await expect(history.locator('.trial-video')).toContainText('1 percobaan · 3 frame')
  await history.getByRole('button', { name: 'Hapus percobaan' }).click()
  await history.getByRole('button', { name: 'Ya, hapus' }).click()
  await expect(history).toContainText('Belum ada pengukuran')
  await page.keyboard.press('Escape')
  await expect(button('Buka jurnal')).toHaveCount(0)
  await button('Edit tanda').click()
  await expect(button('Tinjau percobaan')).toHaveCount(0)
  expect(await journal(page)).toBe(before)
})

test('keeps the reviewed launch speed through later rest marks, holdout reload and CSV', async ({
  page,
  isMobile,
}) => {
  const button = press(page),
    dialog = lab(page)
  await prepare(page, isMobile, 'holdout')
  await mark(page, 180, 280, isMobile)
  await jump(page, 18)
  await mark(page, 204, 256, isMobile)
  const speed = dialog.locator('details.clip-speed')
  await speed.locator('summary').click()
  await speed.getByLabel('Frame akhir').selectOption('18')
  await expect(button('Pakai estimasi')).toBeDisabled()
  await speed.getByRole('checkbox').check()
  await button('Pakai estimasi').click()
  for (const at of [30, 33, 36]) await point(page, isMobile, at)
  await button('Tinjau percobaan').click()
  await expect(overlay(page).locator('.video-model')).toHaveCount(0)
  await expect(dialog).toContainText(/1,[1234]\d m\/s · 30 FPS/)
  await dialog.getByRole('checkbox').check()
  await button('Simpan & bandingkan').click()
  await expect(dialog).toContainText('Satu percobaan masuk jurnal')
  const [trial] = JSON.parse((await journal(page))!).entries
  expect(trial).toMatchObject({
    protocol: 'custom',
    sample: 'holdout',
    video: {
      strikeFrame: 15,
      speed: { method: 'cloth-1', originalSpeed: 2.1, endFrame: 18 },
      frames: [{ frame: 30 }, { frame: 33 }, { frame: 36 }],
    },
  })
  const { start, end, average } = trial.video.speed
  expect(average).toBeCloseTo(Math.hypot(end.x - start.x, end.y - start.y) / 0.1, 8)
  expect(trial.setup.speed).toBeGreaterThan(average)
  expect(Math.abs(trial.setup.speed - 1.3)).toBeLessThan(0.15)

  await page.reload()
  await page.getByRole('button', { name: 'Latihan bebas', exact: true }).click()
  await page.getByRole('button', { name: 'Validasi meja', exact: true }).click()
  await button('Hasil (1)').click()
  const evidence = dialog.locator('.trial-video')
  await expect(evidence).toContainText('F 15 → F 18')
  await expect(evidence).toContainText('2,100 m/s')
  await expect(evidence).toContainText(trial.setup.speed.toFixed(3).replace('.', ',') + ' m/s')
  const pending = page.waitForEvent('download')
  await button('Ekspor CSV').click()
  const csv = await readFile(await (await pending).path(), 'utf8')
  const [header, ...rows] = csv.trim().split('\r\n')
  expect(rows).toHaveLength(1)
  const row = rows[0].split(',')
  const col = (name: string) => row[header.split(',').indexOf(name)]
  expect(
    [
      'sample',
      'speed_method',
      'original_speed_m_s',
      'speed_end_frame',
      'average_speed_m_s',
      'start_speed_m_s',
      'supporting_frames',
    ].map(col),
  ).toEqual(['holdout', 'cloth-1', '2.1', '18', String(average), String(trial.setup.speed), '3'])
})

test('preserves the observed rail across holdout review and reload when the model hits a ball first', async ({
  page,
  isMobile,
}) => {
  const button = press(page),
    dialog = lab(page)
  await prepare(page, isMobile, 'holdout')
  const rail = dialog.locator('details.clip-rail')
  await rail.locator('summary').click()
  await rail.getByLabel('Rail terukur').selectOption('right')
  await jump(page, 36)
  await button('Tandai pantulan').click()
  // Deliberately supply the rail-bounce centers to the isolated review fixture.
  // Its straight-stop setup predicts ball contact first, so angles cannot be paired.
  for (const [at, x, y] of [
    [30, 377.5, 296.6],
    [35, 404.3, 281.1],
    [38, 406, 271.9],
    [43, 395.7, 256.6],
  ]) {
    await jump(page, at)
    await mark(page, x, y, isMobile)
  }
  await rail.getByRole('checkbox').check()
  await button('Kunci sudut').click()
  for (const at of [48, 52, 56]) await point(page, isMobile, at)
  await button('Tinjau percobaan').click()
  const comparison = dialog.locator('.rail-comparison')
  await expect(dialog.locator('.rail-report')).toContainText('Rail kanan · F 36')
  await expect(comparison).toHaveCount(0)
  await expect(overlay(page).locator('.video-model')).toHaveCount(0)
  expect(await journal(page)).toBeNull()
  await dialog.getByRole('checkbox').check()
  await button('Simpan & bandingkan').click()
  await expect(comparison).toContainText('Urutan kontak berbeda')
  const entries = JSON.parse((await journal(page))!).entries
  expect(entries).toHaveLength(1)
  expect(entries[0]).toMatchObject({
    contacts: [],
    sample: 'holdout',
    protocol: 'stop',
    video: {
      rail: { rail: 'right', frame: 36, frames: [30, 35, 38, 43] },
      frames: [{ frame: 48 }, { frame: 52 }, { frame: 56 }],
    },
  })

  await page.reload()
  await page.getByRole('button', { name: 'Latihan bebas', exact: true }).click()
  await page.getByRole('button', { name: 'Validasi meja', exact: true }).click()
  await button('Hasil (1)').click()
  await expect(comparison).toContainText('Urutan kontak berbeda')
  await expect(comparison).toContainText('Bola 1')
  await expect(comparison.locator('table')).toHaveCount(0)
  await expect(comparison.locator('.rail-timing')).toHaveCount(0)
  await expect(dialog.locator('.rail-series')).toContainText('Berbeda 1')
  await expect(dialog.locator('.rail-series table')).toHaveCount(0)
  await checkSize(page)
  const pending = page.waitForEvent('download')
  await button('Ekspor CSV').click()
  const csv = await readFile(await (await pending).path(), 'utf8')
  const [header, ...rows] = csv.trim().split('\r\n')
  expect(rows).toHaveLength(1)
  const row = rows[0].split(',')
  const col = (name: string) => row[header.split(',').indexOf(name)]
  expect(
    ['marker', 'rail_status', 'rail_side', 'rail_frame', 'rail_model_actual'].map(col),
  ).toEqual(['cueRest', 'mismatch', 'right', '36', 'ball'])
  for (const side of ['entry', 'exit']) {
    expect(Number(col('rail_' + side + '_deg'))).toBeGreaterThan(0)
    expect(col('rail_model_' + side + '_deg')).toBe('')
    expect(col('rail_model_instant_' + side + '_deg')).toBe('')
    expect(col('rail_delta_' + side + '_deg')).toBe('')
  }
  for (const shift of ['minus_half', 'plus_half']) {
    expect(col('rail_timing_' + shift + '_status')).toBe('')
    expect(col('rail_timing_' + shift + '_model_exit_deg')).toBe('')
    expect(col('rail_timing_' + shift + '_delta_exit_deg')).toBe('')
  }
})

test('reproduces ±0.5 frame timing sensitivity after journal reload and in journal CSV', async ({
  page,
  isMobile,
}) => {
  const button = press(page),
    dialog = lab(page)
  // Seed two saved v1 holdout trials plus one calibration trial to verify reload and series isolation.
  const leftSetup = protocolSetup('left')
  await page.evaluate(
    ({ storageKey, setup }) => {
      const makeEntry = (id: string, clipChar: string, sample: 'holdout' | 'calibration') => ({
        id,
        dateMs: 1700000000000,
        modelVersion: 'planar-1',
        protocol: 'left',
        setup,
        equipment: 'House cue',
        surface: 'Slow cloth',
        sample,
        uncertaintyCm: 1,
        contacts: [],
        cueRest: { x: 0.976, y: 2.186 },
        video: {
          source: 'user_clip',
          clipId: clipChar.repeat(64),
          fps: 30,
          strikeFrame: 15,
          frames: [
            { frame: 121, position: { x: 0.975, y: 2.186 } },
            { frame: 124, position: { x: 0.976, y: 2.185 } },
            { frame: 127, position: { x: 0.976, y: 2.186 } },
          ],
          rail: {
            rail: 'right',
            frame: 36,
            frames: [30, 35, 38, 43],
            points: [
              { x: 1.12, y: 1.635 },
              { x: 1.215, y: 1.689 },
              { x: 1.221, y: 1.722 },
              { x: 1.184, y: 1.776 },
            ],
            previous: [],
          },
        },
      })
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          schemaVersion: 1,
          entries: [
            makeEntry('rail-reload-1', 'd', 'holdout'),
            makeEntry('rail-reload-2', 'e', 'holdout'),
            makeEntry('rail-reload-cal', 'f', 'calibration'),
          ],
        }),
      )
    },
    { storageKey: key, setup: leftSetup },
  )
  if (isMobile) await page.setViewportSize({ width: 320, height: 680 })
  await page.reload()
  await page.getByRole('button', { name: 'Ubah ke mode terang', exact: true }).click()
  await page.getByRole('button', { name: 'Latihan bebas', exact: true }).click()
  await page.getByRole('button', { name: 'Validasi meja', exact: true }).click()
  await button('Hasil (3)').click()
  const timing = dialog.locator('.rail-timing')
  await expect(timing).toBeVisible()
  await expect(timing).toContainText('Sensitivitas waktu kontak (±0,5 frame)')
  await expect(timing.locator('tbody tr')).toHaveCount(3)
  await expect(timing.locator('tr[data-nominal="true"]')).toContainText('58,0°')
  const railSeries = dialog.locator('.rail-series')
  await expect(railSeries).toContainText('Sudut rail video (interval) · 2')
  await expect(railSeries.locator('tbody tr')).toHaveCount(2)
  await button('EN').click()
  await expect(timing).toContainText('Contact timing (±0.5 frame)')
  await expect(timing.locator('tr[data-nominal="true"]')).toContainText('58.0°')
  await expect(railSeries).toContainText('Video rail angles (interval) · 2')
  await expect(railSeries).toContainText('Video rebound (°)')
  await railSeries.scrollIntoViewIfNeeded()
  if (!isMobile) await page.screenshot({ path: 'test-results/rail-series-light-desktop.png' })
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  const pending = page.waitForEvent('download')
  await button('Export CSV').click()
  const csv = await readFile(await (await pending).path(), 'utf8')
  const [header, ...rows] = csv.trim().split('\r\n')
  expect(rows).toHaveLength(3)
  const row = rows[0].split(',')
  const col = (name: string) => row[header.split(',').indexOf(name)]
  expect(col('rail_status')).toBe('match')
  expect(col('rail_timing_minus_half_status')).toBe('match')
  expect(col('rail_timing_plus_half_status')).toBe('match')
  expect(Number(col('rail_timing_plus_half_model_exit_deg'))).toBeLessThan(
    Number(col('rail_model_exit_deg')),
  )
  expect(Number(col('rail_timing_minus_half_model_exit_deg'))).toBeGreaterThan(
    Number(col('rail_model_exit_deg')),
  )
})
