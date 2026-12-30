import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { checkSize, frame, jump, lab, mark, overlay, press } from './video-helpers'

const panel = (page: Page) => lab(page).locator('details.clip-rail')
const comparison = (page: Page) => lab(page).locator('.rail-comparison')
const bounce = 36
// Synthetic right-cushion example, two centers on each side of the bounce.
const centers = [
  [30, 377.5, 296.6],
  [35, 404.3, 281.1],
  [38, 406, 271.9],
  [43, 395.7, 256.6],
] as const

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Latihan bebas', exact: true }).click()
  await page.getByRole('button', { name: 'Analisis video', exact: true }).click()
})

async function measure(page: Page, mobile: boolean) {
  const button = press(page),
    rail = panel(page)
  await button('Coba pantulan rail').click()
  await expect(frame(page)).toHaveValue('15')
  await button('Tetapkan awal pukulan').click()
  await button('Lanjut tanpa prediksi').click()
  await expect(rail.locator('summary')).toContainText('Sudut rail')
  await rail.locator('summary').click()
  await rail.getByLabel('Rail terukur').selectOption('right')
  await button('Ke frame contoh ' + bounce).click()
  await expect(frame(page)).toHaveValue(String(bounce))
  await button('Tandai pantulan').click()
  for (const [at, x, y] of centers) {
    await jump(page, at)
    await mark(page, x, y, mobile)
  }
  await expect(button('Kunci sudut')).toBeDisabled()
}

test('reveal the right-rail comparison only after review and export observed minus model angles', async ({
  page,
  isMobile,
}, info) => {
  const button = press(page)
  await measure(page, isMobile)
  await panel(page).getByRole('checkbox').check()
  await expect(button('Kunci sudut')).toBeEnabled()
  await button('Kunci sudut').click()
  await jump(page, bounce)
  await expect(overlay(page).locator('.video-model')).toHaveCount(0)
  await expect(comparison(page)).toHaveCount(0)
  await expect(lab(page).locator('.rail-timing')).toHaveCount(0)
  await button('Bandingkan').click()
  await expect(overlay(page).locator('.video-model')).toHaveCount(1)
  const result = comparison(page)
  await expect(result).toBeVisible()
  await expect(result.locator('.rail-timing')).toBeVisible()
  await expect(result.locator('.rail-timing-table tbody tr')).toHaveCount(3)
  await expect(result.locator('.rail-timing-table tr[data-nominal="true"]')).toContainText(
    '0 (nominal)',
  )
  expect((await result.locator('svg.rail-diagram').boundingBox())!.height).toBeGreaterThan(90)
  await checkSize(page)
  await result.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await page.screenshot({ path: 'test-results/rail-' + info.project.name + '.png' })
  await button('EN').click()
  await expect(result).toContainText('Rail angles')
  await expect(result.locator('.rail-timing')).toContainText('Contact timing (±0.5 frame)')
  if (isMobile) await page.setViewportSize({ width: 320, height: 680 })
  await checkSize(page)
  const pending = page.waitForEvent('download')
  await button('Export CSV').click()
  const csv = await readFile(await (await pending).path(), 'utf8')
  const [header, ...rows] = csv.trim().split('\r\n')
  expect(rows).toHaveLength(4)
  const column = (name: string) =>
    rows.map((row) => row.split(',')[header.split(',').indexOf(name)])
  expect(column('rail_status')).toEqual(Array(4).fill('match'))
  expect(column('rail_side')).toEqual(Array(4).fill('right'))
  expect(column('rail_frame')).toEqual(Array(4).fill(String(bounce)))
  for (const [i, [at]] of centers.entries())
    expect(column('rail_' + (i + 1) + '_frame')[0]).toBe(String(at))

  // On a vertical cushion the normal is horizontal. Compute each observed
  // angle independently from the actual pointer positions exported in meters.
  const x = column('observed_x_m').map(Number)
  const y = column('observed_y_m').map(Number)
  for (const [phase, i] of [
    ['entry', 0],
    ['exit', 2],
  ] as const) {
    const observed = Number(column('rail_' + phase + '_deg')[0])
    const model = Number(column('rail_model_' + phase + '_deg')[0])
    const delta = Number(column('rail_delta_' + phase + '_deg')[0])
    const radians = Math.atan2(Math.abs(y[i + 1] - y[i]), Math.abs(x[i + 1] - x[i]))
    expect(observed).toBeCloseTo((radians * 180) / Math.PI, 6)
    expect(model).toBeGreaterThan(0)
    expect(model).toBeLessThan(90)
    expect(delta).toBeCloseTo(observed - model, 6)
  }
  expect(Number(column('rail_model_entry_deg')[0])).toBeCloseTo(30, 6)
  // Friction turns the cue ball after impact. This fixture distinguishes
  // the simulated chord from the instantaneous rebound direction and shows ±0.5 frame shift.
  const instant = Number(column('rail_model_instant_exit_deg')[0])
  expect(instant).toBeGreaterThan(0)
  const nominalExit = Number(column('rail_model_exit_deg')[0])
  const observedExit = Number(column('rail_exit_deg')[0])
  expect(nominalExit).not.toBeCloseTo(instant, 1)
  expect(column('rail_timing_minus_half_status')).toEqual(Array(4).fill('match'))
  expect(column('rail_timing_plus_half_status')).toEqual(Array(4).fill('match'))
  const minusHalfExit = Number(column('rail_timing_minus_half_model_exit_deg')[0])
  const plusHalfExit = Number(column('rail_timing_plus_half_model_exit_deg')[0])
  expect(plusHalfExit).toBeLessThan(nominalExit)
  expect(nominalExit).toBeLessThan(minusHalfExit)
  expect(Number(column('rail_timing_minus_half_delta_exit_deg')[0])).toBeCloseTo(
    observedExit - minusHalfExit,
    6,
  )
  expect(Number(column('rail_timing_plus_half_delta_exit_deg')[0])).toBeCloseTo(
    observedExit - plusHalfExit,
    6,
  )
})

test('block an inconsistent rail or missing frame and unlock the angles after an edit', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 680 })
  const button = press(page),
    rail = panel(page)
  await measure(page, isMobile)
  await checkSize(page)
  const side = rail.getByLabel('Rail terukur')
  await side.selectOption('left')
  await expect(rail.getByRole('status')).toBeVisible()
  await expect(button('Kunci sudut')).toHaveCount(0)
  await side.selectOption('right')
  await expect(button('Kunci sudut')).toBeDisabled()
  await jump(page, 32)
  await button('Frame hilang').click()
  await expect(rail.getByRole('status')).toBeVisible()
  await expect(button('Kunci sudut')).toHaveCount(0)
  await button('Hapus tanda 32').click()
  const consent = rail.getByRole('checkbox')
  await consent.check()
  await button('Kunci sudut').click()
  await expect(consent).toHaveCount(0)
  await jump(page, 30)
  await mark(page, 376, 297, isMobile)
  await expect(consent).not.toBeChecked()
  await expect(button('Kunci sudut')).toBeDisabled()
  await checkSize(page)
})

test('exclude both distributed rail clips from journal trials even after renaming', async ({
  page,
}) => {
  const dialog = lab(page)
  for (const [path, type] of [
    ['e2e/fixtures/rail-bounce.webm', 'webm'],
    ['public/rail-bounce.mp4', 'mp4'],
  ]) {
    await dialog.locator('input[type=file]').setInputFiles({
      name: 'my-table.' + type,
      mimeType: 'video/' + type,
      buffer: await readFile(path),
    })
    await dialog.getByLabel('Tujuan rekaman').selectOption('holdout')
    await expect(dialog).toContainText('Video contoh hanya untuk latihan')
    await expect(press(page)('Tetapkan awal pukulan')).toBeDisabled()
    await press(page)('Ganti video').click()
  }
})
