import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const lab = (page: Page) => page.getByRole('dialog')
const press = (page: Page) => (name: string) => lab(page).getByRole('button', { name, exact: true })
const overlay = (page: Page) => lab(page).locator('.clip-overlay')
const frame = (page: Page) => lab(page).getByRole('slider', { name: /Frame video|Video frame/ })

async function mark(page: Page, x: number, y: number, mobile: boolean) {
  const stage = overlay(page)
  await expect(stage).toHaveAttribute('aria-disabled', 'false')
  await stage.scrollIntoViewIfNeeded()
  const rect = (await stage.boundingBox())!
  const px = rect.x + (rect.width * x) / 480,
    py = rect.y + (rect.height * y) / 800
  if (mobile) await page.touchscreen.tap(px, py)
  else await page.mouse.click(px, py)
}
async function jump(page: Page, index: number) {
  await frame(page).fill(String(index))
  await expect(frame(page)).toHaveValue(String(index))
  await expect
    .poll(() =>
      lab(page)
        .locator('video')
        .evaluate((el: HTMLVideoElement) => !el.seeking && el.readyState >= 2),
    )
    .toBe(true)
}
async function checkSize(page: Page) {
  expect(await lab(page).evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
}
async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download')
  await press(page)(name).click()
  const file = await pending
  expect(file.suggestedFilename()).toMatch(/^pool-video-.*\.csv$/)
  const csv = await readFile(await file.path(), 'utf8')
  const [head, ...rows] = csv.trim().split('\r\n')
  return (column: string) => rows.map((r) => r.split(',')[head.split(',').indexOf(column)])
}
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Latihan bebas', exact: true }).click()
  await page.getByRole('button', { name: 'Analisis video', exact: true }).click()
})

test('freeze and sketch, mark real decoded sample frames, compare and export without scoring', async ({
  page,
  isMobile,
}, info) => {
  const button = press(page)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await button('Coba video contoh').click()
  await expect(frame(page)).toHaveValue('15')
  await expect(button('Tetapkan awal pukulan')).toBeEnabled()
  await page.screenshot({ path: 'test-results/video-start-' + info.project.name + '.png' })
  await button('Tetapkan awal pukulan').click()
  await expect(frame(page)).toBeDisabled()
  await expect(button('Frame berikutnya')).toBeDisabled()
  await expect(button('Kunci prediksi')).toBeDisabled()
  await mark(page, 179, 281, isMobile)
  await mark(page, 262, 205, isMobile)
  await expect(overlay(page).locator('.video-drawing')).toHaveCount(1)
  await expect(overlay(page).locator('.video-model')).toHaveCount(0)
  await button('Kunci prediksi').click()
  await expect(overlay(page).locator('.video-drawing')).toHaveCount(0)
  await mark(page, 179, 281, isMobile)
  await button('Frame berikutnya').click()
  await expect(frame(page)).toHaveValue('16')
  await button('Frame sebelumnya').click()
  await expect(frame(page)).toHaveValue('15')
  await jump(page, 18)
  // Check actual decoded pixels. A seek that silently snaps to the lead-in
  // would pass the time readout but show green cloth here.
  const pixel = await lab(page)
    .locator('video')
    .evaluate((video: HTMLVideoElement) => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(video, 219, 241, 1, 1, 0, 0, 1, 1)
      return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3)
    })
  expect(Math.min(...pixel)).toBeGreaterThan(180)
  await mark(page, 208, 244, isMobile)
  await mark(page, 219, 241, isMobile)
  await jump(page, 24)
  await mark(page, 251, 209, isMobile)
  await expect(lab(page).locator('.clip-log tbody tr')).toHaveCount(3)
  await expect(overlay(page).locator('.video-model')).toHaveCount(0)
  await button('Bandingkan').click()
  await expect(overlay(page).locator('.video-model')).toHaveCount(1)
  await expect(lab(page).locator('.clip-metrics tbody tr').first()).toContainText('3 / 3')
  await checkSize(page)
  await page.screenshot({ path: 'test-results/video-results-' + info.project.name + '.png' })
  await button('EN').click()
  await expect(lab(page)).toContainText('Distance error')
  await button('Go to frame 18').click()
  await expect(frame(page)).toHaveValue('18')
  await expect(lab(page).locator('.clip-delta')).toContainText('ΔX')
  const col = await download(page, 'Export CSV')
  expect(col('clip_source')).toEqual(Array(3).fill('synthetic_sample'))
  expect(col('clip_time_s')).toEqual(['0.5', '0.6', '0.8'])
  expect(col('mark')).toEqual(['position', 'position', 'position'])
  expect(col('drawing_distance_cm').every(Boolean)).toBeTruthy()
  expect(col('model_distance_cm').every((v) => !!v && Number(v) < 1)).toBe(true)
  await button('Close analysis').click()
  await expect(page.getByLabel('Choose drill')).toHaveValue('cut')
  await page.getByRole('button', { name: 'Progress', exact: true }).click()
  await expect(lab(page)).toContainText('No guesses yet')
  expect(errors).toEqual([])
})

test('calibrate a local clip offline, check scale, handle gaps, correct and release the media URL', async ({
  page,
  isMobile,
}, info) => {
  const button = press(page)
  if (isMobile) await page.setViewportSize({ width: 320, height: 680 })
  await page.context().setOffline(true)
  await lab(page).locator('input[type=file]').setInputFiles('e2e/fixtures/straight-stop.webm')
  await expect(frame(page)).toHaveValue('0')
  const url = await lab(page)
    .locator('video')
    .evaluate((v: HTMLVideoElement) => v.currentSrc)
  expect(url.startsWith('blob:')).toBe(true)
  await button('Putar video').click()
  await expect.poll(async () => Number(await frame(page).inputValue())).toBeGreaterThan(0)
  await button('Jeda video').click()
  await expect(button('Putar video')).toBeVisible()
  await jump(page, 15)
  for (const [x, y] of [
    [60, 760],
    [420, 760],
    [60, 40],
    [420, 40],
  ])
    await mark(page, x, y, isMobile)
  await expect(button('Tetapkan awal pukulan')).toBeDisabled()
  await expect(lab(page).getByRole('alert')).toContainText('Sudut')
  await button('Urungkan titik').click()
  await button('Urungkan titik').click()
  await mark(page, 420, 40, isMobile)
  await mark(page, 60, 40, isMobile)
  await button('Cek skala').click()
  await mark(page, 150, 400, isMobile)
  await mark(page, 330, 400, isMobile)
  const cm = await lab(page).locator('output').innerText()
  expect(Math.abs(parseFloat(cm.replace(',', '.')) - 63.5)).toBeLessThan(1.5)
  await checkSize(page)
  await page.screenshot({ path: 'test-results/video-scale-' + info.project.name + '.png' })
  await button('Selesai mengukur').click()
  await button('Tetapkan awal pukulan').click()
  await button('Lanjut tanpa prediksi').click()
  await expect(lab(page)).toContainText('Awal pukulan · F 15')
  await mark(page, 179, 281, isMobile)
  await jump(page, 16)
  await button('Tertutup').click()
  await jump(page, 17)
  await button('Frame hilang').click()
  await jump(page, 18)
  await mark(page, 219, 241, isMobile)
  await jump(page, 19)
  await button('Ganti sudut kamera').click()
  await jump(page, 20)
  await expect(overlay(page)).toHaveAttribute('aria-disabled', 'true')
  await button('Bandingkan').click()
  await expect(overlay(page).locator('.video-model')).toHaveCount(0)
  const col = await download(page, 'Ekspor CSV')
  expect(col('clip_source')).toEqual(Array(5).fill('user_clip'))
  expect(col('model_status')).toEqual(['paired', 'gap', 'gap', 'paired', 'camera_cut'])
  expect(col('mark')).toEqual(['position', 'occluded', 'missing', 'position', 'cut'])
  expect(col('model_distance_cm').map(Boolean)).toEqual([true, false, false, true, false])
  expect(col('drawing_distance_cm').every((v) => v === '')).toBe(true)
  await button('Edit tanda').click()
  await button('Hapus tanda 19').click()
  await expect(overlay(page)).toHaveAttribute('aria-disabled', 'false')
  await button('Bandingkan').click()
  await checkSize(page)
  await download(page, 'Ekspor CSV')
  await button('Ganti video').click()
  await expect(button('Pilih video')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(async (uri) => {
        try {
          await fetch(uri)
          return false
        } catch {
          return true
        }
      }, url),
    )
    .toBe(true)
})

test('recover from invalid clips, use keyboard to predict, cancel discard and replace clip', async ({
  page,
}) => {
  const button = press(page)
  await lab(page)
    .locator('input[type=file]')
    .setInputFiles({ name: 'bad.mp4', mimeType: 'video/mp4', buffer: Buffer.from('invalid') })
  await expect(lab(page).getByRole('alert')).toContainText('tidak bisa dibuka')
  await button('Ganti video').click()
  await button('Coba video contoh').click()
  await button('Tetapkan awal pukulan').click()
  const layer = overlay(page)
  await layer.press('Enter')
  await layer.press('Shift+ArrowRight')
  await layer.press('Enter')
  await expect(button('Kunci prediksi')).toBeEnabled()
  page.once('dialog', (d) => d.dismiss())
  await button('Tutup analisis').click()
  await expect(lab(page)).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await button('Ganti video').click()
  await button('Coba video contoh').click()
  await expect(lab(page).locator('.video-drawing')).toHaveCount(0)
  await expect(frame(page)).toHaveValue('15')
})

test('recalibration drops stale positions and aim while retaining speed and clip timing', async ({
  page,
  isMobile,
}) => {
  const button = press(page)
  await lab(page).locator('input[type=file]').setInputFiles('e2e/fixtures/straight-stop.webm')
  await jump(page, 15)
  const fps = lab(page).getByLabel('FPS rekaman')
  await fps.selectOption('60')
  await expect(frame(page)).toHaveValue('30')
  await fps.selectOption('30')
  await expect(frame(page)).toHaveValue('15')
  const calibrate = async () => {
    for (const [x, y] of [
      [60, 760],
      [420, 760],
      [420, 40],
      [60, 40],
    ])
      await mark(page, x, y, isMobile)
    await lab(page).locator('summary').click()
  }
  await calibrate()
  const setup = lab(page).locator('.clip-setup')
  const cue = setup.getByRole('button', { name: /Ketuk pusat putih/ })
  const aim = setup.getByRole('slider', { name: 'Arah' })
  const speed = setup.getByRole('slider', { name: 'Laju' })
  const original = (await cue.textContent())!
  await cue.click()
  await mark(page, 179, 281, isMobile)
  await expect(cue).not.toHaveText(original)
  await aim.fill('45')
  await speed.fill('2.1')
  await button('Kalibrasi ulang').click()
  await calibrate()
  await expect(cue).toHaveText(original)
  await expect(aim).toHaveValue('0')
  await expect(speed).toHaveValue('2.1')
  await button('Tetapkan awal pukulan').click()
  await expect(lab(page)).toContainText('Awal pukulan · F 15 · 0,500 s')
})
