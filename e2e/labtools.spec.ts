import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import {
  enablePhysicsDebug,
  openCurriculum,
  openSidespinPrediction,
  openStudio,
} from './nav-helpers'

const libraryKey = 'pool-physics-lab:library:v2'
const button = (page: Page) => (name: string) => page.getByRole('button', { name, exact: true })

async function download(page: Page) {
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: /CSV/ }).click()
  const file = await pending
  expect(file.suggestedFilename()).toMatch(/^pool-.*\.csv$/)
  return readFile(await file.path(), 'utf8')
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('trace both sides of a contact and export identical data across languages and playback speeds', async ({
  page,
  isMobile,
}, info) => {
  const press = button(page)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await enablePhysicsDebug(page)
  await openSidespinPrediction(page, 2)
  await expect(press('Debug fisika')).toHaveCount(0)
  await expect(press('Unduh CSV')).toHaveCount(0)
  await press('Pukul').click()
  const time = await page.getByLabel('Waktu pukulan').inputValue()
  await press('Debug fisika').click()
  await expect(page.locator('.debug canvas')).toBeVisible()
  await expect(page.locator('.contact-metrics h2')).toContainText('Rail kanan')
  await expect(press('Sebelum')).toHaveAttribute('aria-pressed', 'true')
  const stage = page.locator('.frame-count')
  const slider = page.getByRole('slider')
  const before = Number(await slider.inputValue())
  const seconds = await stage.locator('output').last().innerText()
  const spin = page.locator('.meters section').first().locator('output').last()
  const incoming = await spin.innerText()
  await press('Frame berikutnya').click()
  await expect(slider).toHaveValue(String(before + 1))
  await expect(press('Sesudah')).toHaveAttribute('aria-pressed', 'true')
  await expect(stage.locator('output').last()).toHaveText(seconds)
  await expect(spin).not.toHaveText(incoming)
  await press('Frame sebelumnya').click()
  await expect(spin).toHaveText(incoming)
  await page.screenshot({
    path: 'test-results/debug-' + info.project.name + '.png',
    fullPage: true,
  })
  const csv = await download(page)
  const [header, ...data] = csv.trim().split('\r\n')
  const columns = header.split(',')
  const field = (i: number, key: string) => data[i * 2].split(',')[columns.indexOf(key)]
  expect(field(before, 'phase')).toBe('before')
  expect(field(before, 'rail')).toBe('right')
  expect(field(before + 1, 'phase')).toBe('after')
  expect(field(before, 'solver_time_s')).toBe(field(before + 1, 'solver_time_s'))
  expect(field(0, 'solver_time_s')).toBe('')
  await page.locator('.language select').selectOption('en')
  await press('Slow motion').click()
  await expect(slider).toHaveValue(String(before))
  const jump = page.getByLabel('Jump to contact')
  await jump.selectOption({ label: 'Illustration' })
  await expect(press('Previous frame')).toBeDisabled()
  await slider.press('ArrowRight')
  await expect(stage).toContainText('Preset stun')
  await expect(stage).toContainText('0.00000 s')
  await press('Next frame').click()
  await expect(page.locator('.contact-metrics table')).toHaveCount(2)
  await expect(page.locator('.contact-metrics table').first()).toContainText('90.00°')
  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 660 })
    await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(320)
    await page.screenshot({ path: 'test-results/debug-320.png', fullPage: true })
  }
  await press('Play simulation').click()
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(2)
  await press('Pause').click()
  await jump.selectOption({ label: 'Rest' })
  await expect(press('Next frame')).toBeDisabled()
  await expect(stage).toContainText('Rest')
  expect(await download(page)).toBe(csv)
  await press('Back to results').click()
  await expect(page.getByLabel('Shot time')).toHaveValue(time)
  await press('Next layout').click()
  await expect(press('Physics debug')).toHaveCount(0)
  await press('Progress').click()
  await expect(
    page
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name: 'All', exact: true }) })
      .getByRole('cell')
      .nth(1),
  ).toHaveText('1')
  expect(errors).toEqual([])
})

test('store a free shot with a target, manage copies and reproduce its exact CSV after reload', async ({
  page,
  isMobile,
}, info) => {
  const press = button(page)
  await page.goto('/')
  await enablePhysicsDebug(page)
  await openStudio(page)
  await page.getByLabel('Pilih latihan').selectOption('draw')
  await page.getByRole('switch').click()
  await press('8 cm').click()
  await press('Pindah').press('ArrowRight')
  await page.getByLabel('Gesekan kain').press('ArrowRight')
  await press('Koleksi pukulan').click()
  await expect(press('Simpan')).toBeDisabled()
  await expect(press('Simpan')).toHaveCSS('white-space', 'nowrap')
  await page.getByLabel('Nama pukulan').fill('Draw 01')
  await press('Simpan').click()
  await press('Duplikat Draw 01').click()
  await press('Ganti nama Salinan Draw 01').click()
  await page.getByLabel('Nama baru').fill('Draw 02')
  await press('Perbarui').click()
  await expect(press('Buka Draw 02')).toBeVisible()
  await page.screenshot({
    path: 'test-results/library-' + info.project.name + '.png',
    fullPage: false,
  })
  await press('Hapus Draw 01').click()
  await press('Konfirmasi hapus').click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await press('Tutup').click()
  await press('Pukul').click()
  await press('Debug fisika').click()
  const csv = await download(page)
  expect(csv).not.toContain('Draw 02')
  await page.reload()
  await page.locator('.language select').selectOption('en')
  await openStudio(page)
  await page.getByLabel('Choose drill').selectOption('far')
  if (isMobile) await page.setViewportSize({ width: 320, height: 680 })
  await press('Shot library').click()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toContainText('Target zone 8 cm')
  expect(await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  )
  await press('Load Draw 02').click()
  await expect(page.getByLabel('Choose drill')).toHaveValue('draw')
  await expect(page.getByLabel('Cloth friction')).toHaveValue('0.21')
  await expect(press('8 cm')).toHaveAttribute('aria-pressed', 'true')
  await expect(press('Undo')).toBeDisabled()
  await expect(press('Physics debug')).toHaveCount(0)
  await press('Shoot').click()
  await press('Physics debug').click()
  await page.getByLabel('Jump to contact').selectOption({ label: 'Strike' })
  await expect(page.locator('.frame-count')).toContainText('0.00000 s')
  expect(await download(page)).toBe(csv)
  await press('Back to results').click()
  await press('Progress').click()
  await expect(page.getByRole('dialog')).toContainText('No guesses yet')
})

test('reject corrupt entries and ask before recalculating on a different model', async ({
  page,
}) => {
  const press = button(page)
  await page.goto('/')
  await openStudio(page)
  await press('Koleksi pukulan').click()
  await page.getByLabel('Nama pukulan').fill('Earlier model')
  await press('Simpan').click()
  await press('Tutup').click()
  await page.evaluate((key) => {
    const value = JSON.parse(localStorage.getItem(key)!)
    value.entries[0].modelVersion = 'previous'
    value.entries.push(null)
    localStorage.setItem(key, JSON.stringify(value))
  }, libraryKey)
  await press('Koleksi pukulan').click()
  await expect(page.getByRole('alert')).toContainText('data')
  await press('Buka Earlier model').click()
  await expect(page.getByRole('dialog')).toContainText('model lain')
  await press('Tetap buka').click()
  await expect(press('Pukul')).toBeEnabled()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('retain session shots with storage disabled', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    })
  })
  const press = button(page)
  await page.goto('/')
  await openStudio(page)
  await press('Koleksi pukulan').click()
  await expect(page.getByRole('alert')).toContainText('hilang')
  await page.getByLabel('Nama pukulan').fill('Local')
  await press('Simpan').click()
  await press('Tutup').click()
  await openCurriculum(page)
  await openStudio(page)
  await press('Koleksi pukulan').click()
  await press('Buka Local').click()
  await expect(press('Pukul')).toBeEnabled()
})
