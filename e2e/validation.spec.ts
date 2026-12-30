import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { openPhysicsLab, openStudio } from './nav-helpers'

const button = (page: Page) => (name: string) => page.getByRole('button', { name, exact: true })
const select = (page: Page) => (name: string) =>
  page.getByRole('dialog').getByRole('combobox', { name, exact: true })
const field = (page: Page) => (name: string) =>
  page.getByRole('dialog').getByLabel(name, { exact: true })
const fits = (page: Page) =>
  page.getByRole('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth)
const journalKey = 'pool-physics-lab:trials:v1'

async function open(page: Page) {
  await page.goto('/')
  await openPhysicsLab(page)
  await button(page)('Validasi meja').click()
  await expect(select(page)('Protokol')).toHaveValue('custom')
}

async function setup(page: Page, protocol: string) {
  const input = field(page)
  await select(page)('Protokol').selectOption(protocol)
  await input('Meja & peralatan').fill('Test A')
  await input('Kain & kondisi').fill('Test cloth')
  await input('Ketidakpastian posisi (cm)').fill('0,5')
}

test('record independent trials, switch language, repeat, export and delete without scoring', async ({
  page,
}, info) => {
  const press = button(page),
    input = field(page)
  const dialog = page.getByRole('dialog')
  await open(page)
  await expect(press('Ekspor CSV')).toBeDisabled()
  await setup(page, 'stop')
  await select(page)('Kelompok data').selectOption('holdout')
  await expect(dialog.locator('table')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/record-' + info.project.name + '.png' })
  await input('Bola putih X (cm)').fill('67,5')
  await expect(select(page)('Kelompok data')).toBeDisabled()
  await expect(select(page)('Protokol')).toBeDisabled()
  await press('Simpan & bandingkan').click()
  await expect(dialog.getByRole('alert')).toContainText('berpasangan')
  await press('EN').click()
  await expect(input('Cue ball X (cm)')).toHaveValue('67,5')
  await input('Cue ball Y (cm)').fill('194.5')
  await input('1 ball · Pocketed').check()
  await press('Save & compare').click()
  await expect(dialog).toContainText('Within uncertainty')
  await expect(dialog).toContainText('Series summary · 1')
  await expect(dialog).toContainText('Holdout')
  await expect(dialog.locator('.trial-plan .ice')).toBeVisible()
  await expect(dialog.locator('.trial-plan .chosen')).toBeVisible()
  expect(await fits(page)).toBe(true)
  await page.screenshot({ path: 'test-results/validation-' + info.project.name + '.png' })
  await select(page)('Measurement point').selectOption({ label: '1 ball finish' })
  await expect(dialog).toContainText('Matching outcome')
  await press('Repeat trial').click()
  await expect(input('Cue ball X (cm)')).toHaveValue('')
  await expect(input('1 ball · Pocketed')).not.toBeChecked()
  await expect(select(page)('Dataset')).toHaveValue('holdout')
  await input('Cue ball X (cm)').fill('71')
  await input('Cue ball Y (cm)').fill('194')
  await press('Save & compare').click()
  await expect(dialog).toContainText('Outside uncertainty')
  await expect(dialog).toContainText('Series summary · 2')
  await expect(dialog).toContainText('1 / 2')
  // The measured center is right of and below the prediction. In SVG both
  // coordinates of the zoomed model mark should therefore be negative.
  const modelMark = dialog.locator('.position-detail circle').last()
  expect(Number(await modelMark.getAttribute('cx'))).toBeLessThan(0)
  expect(Number(await modelMark.getAttribute('cy'))).toBeLessThan(0)
  await press('Repeat trial').click()
  await select(page)('Dataset').selectOption('calibration')
  await input('Cue ball · Pocketed').check()
  await press('Save & compare').click()
  await expect(dialog).toContainText('Different contact or outcome')
  await expect(dialog).toContainText('Series summary · 1')
  await press('Close validation').click()
  await openStudio(page)
  await expect(page.getByLabel('Choose drill')).toHaveValue('cut')
  await page.reload()
  await openPhysicsLab(page)
  await press('Table validation').click()
  await press('Results (3)').click()
  await expect(dialog).toContainText('Different contact or outcome')
  const pending = page.waitForEvent('download')
  await press('Export CSV').click()
  const file = await pending
  expect(file.suggestedFilename()).toMatch(/^pool-trials-.*\.csv$/)
  const csv = await readFile(await file.path(), 'utf8')
  const [header, ...rows] = csv.trim().split('\r\n')
  const column = (key: string) => rows.map((row) => row.split(',')[header.split(',').indexOf(key)])
  expect(column('comparison')).toEqual(['mismatch', 'match', 'match', 'match'])
  expect(column('sample')).toEqual(['calibration', 'holdout', 'holdout', 'holdout'])
  expect(column('within_uncertainty')).toEqual(['', '0', '1', ''])
  await press('Delete trial').click()
  await press('Cancel').click()
  await expect(press('Results (3)')).toBeVisible()
  await press('Delete trial').click()
  await press('Confirm delete').click()
  await expect(press('Results (2)')).toBeVisible()
  await expect(dialog).toContainText('Series summary · 2')
  await page.keyboard.press('Escape')
  await press('Progress').click()
  await expect(dialog).toContainText('No guesses yet')
})

test('compare cushion motion, reject divergent sequence and preserve measured values on a narrow screen', async ({
  page,
  isMobile,
}, info) => {
  const press = button(page),
    input = field(page)
  const dialog = page.getByRole('dialog')
  if (isMobile) await page.setViewportSize({ width: 320, height: 660 })
  await open(page)
  await setup(page, 'left')
  await press('Tambah kontak').click()
  await input('Jenis kontak #1').selectOption('cue:rail:right')
  await input('X (cm) #1').fill('124,1425')
  await input('Y (cm) #1').fill('170.49')
  await dialog.locator('summary').click()
  await input('Sudut datang #1').fill('30')
  await input('Sudut pantul #1').fill('37')
  await input('Spin Z #1').fill('12')
  await press('Balik tanda Spin Z #1').click()
  await expect(input('Spin Z #1')).toHaveValue('-12')
  expect(await fits(page)).toBe(true)
  await press('Hasil (0)').click()
  await expect(dialog).toContainText('Belum ada pengukuran')
  await press('Catat percobaan').click()
  await expect(input('Y (cm) #1')).toHaveValue('170.49')
  await press('Simpan & bandingkan').click()
  const rebound = dialog
    .locator('table')
    .first()
    .getByRole('row')
    .filter({ hasText: 'Sudut pantul' })
  await expect(rebound).toContainText('36,08')
  await expect(rebound).toContainText('+0,92')
  await expect(dialog.locator('.trial-series')).toContainText('MAE')
  expect(await fits(page)).toBe(true)
  await page.screenshot({ path: 'test-results/cushion-' + info.project.name + '.png' })
  await press('Ulangi pengukuran').click()
  await press('Tambah kontak').click()
  await input('Jenis kontak #1').selectOption('cue:rail:left')
  await input('X (cm) #1').fill('3')
  await input('Y (cm) #1').fill('170')
  await press('Simpan & bandingkan').click()
  await expect(dialog).toContainText('Jenis kontak atau hasil berbeda')
  await expect(
    dialog
      .locator('table')
      .first()
      .getByRole('row')
      .filter({ hasText: 'X (cm)' })
      .locator('td')
      .last(),
  ).toHaveText('–')
  await expect(dialog.locator('.trial-series')).toContainText('Berbeda 1')
})

test('protect unknown journal formats and keep a temporary export available', async ({ page }) => {
  const press = button(page)
  await page.addInitScript((key) => localStorage.setItem(key, '{"schemaVersion":42}'), journalKey)
  await open(page)
  await expect(page.getByRole('dialog')).toContainText('Data asli tetap utuh')
  await setup(page, 'follow')
  await field(page)('Bola putih · Masuk').check()
  await press('Simpan & bandingkan').click()
  await expect(press('Ekspor CSV')).toBeEnabled()
  await press('Tutup validasi').click()
  await press('Validasi meja').click()
  await expect(press('Hasil (1)')).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), journalKey)).toBe(
    '{"schemaVersion":42}',
  )
})

test('distinguish throw from position checks and keep raw data on a model change', async ({
  page,
}) => {
  const press = button(page),
    input = field(page)
  const dialog = page.getByRole('dialog')
  await open(page)
  await setup(page, 'cut')
  await press('Tambah kontak').click()
  await input('Jenis kontak #1').selectOption('cue:pocket:far')
  await input('Bola putih X (cm)').fill('50')
  await input('Bola putih Y (cm)').fill('150')
  await press('Simpan & bandingkan').click()
  await expect(dialog.getByRole('alert')).toContainText('sudah masuk lubang')
  await input('Jenis kontak #1').selectOption('ball')
  await dialog.locator('summary').click()
  await input('Throw bola 1 #1').fill('-3,15')
  await press('Simpan & bandingkan').click()
  await expect(dialog.locator('.trial-outcome')).toHaveText('Kontak sama')
  await expect(dialog).toContainText('-2,86')
  await press('Tutup validasi').click()
  await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key)!)
    data.entries[0].modelVersion = 'previous'
    localStorage.setItem(key, JSON.stringify(data))
  }, journalKey)
  await page.reload()
  await openPhysicsLab(page)
  await press('Validasi meja').click()
  await press('Hasil (1)').click()
  await expect(dialog).toContainText('Versi model berbeda')
  await expect(dialog).toContainText('-3,15')
  await expect(dialog).not.toContainText('-2,86')
  await expect(dialog.locator('.trial-plan polyline')).toHaveCount(0)
  await expect(press('Ulangi pengukuran')).toHaveCount(0)
  await expect(press('Ekspor CSV')).toBeEnabled()
})
