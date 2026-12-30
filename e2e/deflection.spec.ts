import { expect, test, type Page } from '@playwright/test'
import { openPhysicsLab, openStudio } from './nav-helpers'

const button = (page: Page) => (name: string) => page.getByRole('button', { name, exact: true })
const slider = (page: Page) => (name: string) =>
  page.getByRole('dialog').getByRole('slider', { name, exact: true })
const values = (page: Page) => page.locator('.curve-result dd')

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(button(page)('Squirt & Swerve')).toHaveCount(0)
  await openStudio(page)
})

test('separate launch projection from swerve, pin and mirror a stroke across languages', async ({
  page,
  isMobile,
}, info) => {
  const press = button(page),
    field = slider(page)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.getByLabel('Pilih latihan').selectOption('draw')
  await press('Ghost Ball').click()
  await openPhysicsLab(page)
  if (isMobile) await press('Squirt & Swerve').tap()
  else await press('Squirt & Swerve').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveAccessibleName('Squirt & Swerve')
  await expect(values(page)).toHaveText(['-5,21 cm', '+3,36 cm', '-1,85 cm'])
  await expect(page.locator('.curve-info')).toContainText('-1,99°')
  await page.screenshot({ path: 'test-results/curve-' + info.project.name + '.png' })
  await press('Stik datar').click()
  await expect(values(page)).toHaveText(['-5,21 cm', '0,00 cm', '-5,21 cm'])
  await press('Simpan acuan').click()
  await press('Naikkan ke 10°').click()
  await expect(values(page)).toHaveText(['-5,21 cm', '+6,75 cm', '+1,55 cm'])
  await expect(dialog).toContainText('melewati garis bidik')
  await expect(page.locator('.curve-compare')).toContainText('+6,75 cm')
  await dialog.evaluate((d) => d.scrollTo(0, 0))
  await page.screenshot({ path: 'test-results/swerve-comparison-' + info.project.name + '.png' })
  await press('EN').click()
  await expect(field('Cue elevation')).toHaveValue('10')
  await expect(page.locator('.curve-compare')).toContainText('Reference -5.21 cm')
  await press('Reverse spin').click()
  await expect(field('Tip offset')).toHaveValue('-0.35')
  await expect(values(page)).toHaveText(['+5.21 cm', '-6.75 cm', '-1.55 cm'])
  await dialog.getByRole('button', { name: 'Center', exact: true }).click()
  await expect(values(page)).toHaveText(['0.00 cm', '0.00 cm', '0.00 cm'])
  await press('Reset lab').click()
  await expect(press('Pin reference')).toBeVisible()
  await expect(values(page)).toHaveText(['-5.21 cm', '+3.36 cm', '-1.85 cm'])
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await openStudio(page)
  await expect(page.getByLabel('Choose drill')).toHaveValue('draw')
  await expect(press('Ghost Ball')).toHaveAttribute('aria-pressed', 'true')
  await press('Progress').click()
  await expect(dialog).toContainText('No guesses yet')
  expect(errors).toEqual([])
})

test('move the measurement plane on the graph and with keys, respect stopping distance and both scales', async ({
  page,
  isMobile,
}, info) => {
  const press = button(page),
    field = slider(page)
  await page.context().setOffline(true)
  if (isMobile) await page.setViewportSize({ width: 320, height: 660 })
  await openPhysicsLab(page)
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  await press('Squirt & Swerve').click()
  const dialog = page.getByRole('dialog')
  const plot = dialog.getByRole('img')
  await press('Simpan acuan').click()
  await field('Laju awal').press('Home')
  await expect(values(page)).toHaveCount(0)
  await expect(dialog.getByRole('status')).toContainText('49,5 cm')
  await expect(page.locator('.curve-compare')).not.toContainText('Perubahan')
  await expect(page.locator('.curve-plot')).toContainText('Berhenti')
  await plot.scrollIntoViewIfNeeded()
  const point = await plot.evaluate((el) => {
    const matrix = (el as SVGSVGElement).getScreenCTM()!
    const { x, y } = new DOMPoint(188, 272).matrixTransform(matrix)
    return { x, y }
  })
  if (isMobile) await page.touchscreen.tap(point.x, point.y)
  else {
    await page.mouse.move(point.x, point.y - 40)
    await page.mouse.down()
    await page.mouse.move(point.x, point.y, { steps: 4 })
    await page.mouse.up()
  }
  await expect(field('Jarak ukur')).toHaveValue('40')
  await expect(dialog.getByRole('status')).toHaveCount(0)
  const before = await values(page).allTextContents()
  const line = plot.locator('polyline').last()
  const points = await line.getAttribute('points')
  await press('Skala asli').click()
  await expect(press('Skala asli')).toHaveAttribute('aria-pressed', 'true')
  await expect(line).not.toHaveAttribute('points', points!)
  await expect(values(page)).toHaveText(before)
  await field('Jarak ukur').press('ArrowRight')
  await expect(field('Jarak ukur')).toHaveValue('45')
  await field('Jarak ukur').press('End')
  await expect(dialog.getByRole('status')).toBeVisible()
  await field('Laju awal').press('End')
  await expect(dialog.getByRole('status')).toHaveCount(0)
  await press('Lebar ×5').click()
  await press('Naikkan ke 10°').click()
  await dialog.evaluate((d) => d.scrollTo(0, 0))
  await page.screenshot({ path: 'test-results/curve-pinned-' + info.project.name + '.png' })
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  await press('Lepas acuan').click()
  await expect(plot.locator('polyline')).toHaveCount(1)
})

test('change the shaft and cloth independently and leave playback and stored measurements intact', async ({
  page,
  isMobile,
}, info) => {
  const press = button(page),
    field = slider(page)
  await page.getByLabel('Pilih latihan').selectOption('far')
  await press('Pukul').click()
  await openPhysicsLab(page)
  await press('Squirt & Swerve').click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('summary').filter({ hasText: 'Shaft' }).click()
  await field('Panjang pivot alami').press('End')
  await expect(values(page).first()).toHaveText('-3,14 cm')
  const bend = await values(page).nth(1).innerText()
  await field('Gesekan geser').press('Home')
  await expect(values(page).first()).toHaveText('-3,14 cm')
  await expect(values(page).nth(1)).not.toHaveText(bend)
  await dialog.locator('summary').filter({ hasText: 'Cara membaca' }).click()
  await expect(dialog.getByText('deflection-1')).toBeVisible()
  if (isMobile) await page.setViewportSize({ width: 320, height: 660 })
  await dialog.evaluate((d) => d.scrollTo(0, d.scrollHeight))
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/curve-settings-' + info.project.name + '.png' })
  await press('Tutup lab').click()
  await expect(dialog).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('pool-physics-lab:trials:v1'))).toBeNull()
})
