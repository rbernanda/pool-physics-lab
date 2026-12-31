import { expect, test } from '@playwright/test'
import { openSidespinPrediction, openStudio } from './nav-helpers'

test('toggle contact geometry, inspect a shot and reset it without leaking a prediction', async ({
  page,
  isMobile,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const toggle = button('Ghost Ball')
  const note = page.locator('.ghost-note')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(toggle).toHaveCount(0)
  await openStudio(page)
  const table = page.locator('.table canvas')
  await expect(table).toBeVisible()
  const pixels = () => table.evaluate((el) => (el as HTMLCanvasElement).toDataURL())
  const original = await pixels()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  if (isMobile) await toggle.tap()
  else await toggle.click()
  await expect.poll(async () => (await pixels()) !== original).toBe(true)
  await expect(note).toContainText('Cut 42,9° · 1/4 bola')
  await expect(note).toContainText('Garis singgung · 90°')
  await expect(note).not.toContainText('Throw')
  await expect(page.locator('.results, .timeline')).toHaveCount(0)
  await page.screenshot({
    path: 'test-results/ghost-' + info.project.name + '.png',
    fullPage: true,
  })
  await toggle.click()
  await expect.poll(async () => (await pixels()) === original).toBe(true)
  await toggle.click()
  await button('Pukul').click()
  await expect(note).toContainText('Throw')
  await expect(note).toContainText('1,48° ke kanan')
  await page.locator('.language select').selectOption('en')
  await expect(note).toContainText('1.48° right')
  await expect(note).toContainText('Tangent line')
  await page.screenshot({
    path: 'test-results/ghost-result-' + info.project.name + '.png',
    fullPage: true,
  })
  await button('Edit').click()
  await page.getByLabel('Power').press('Home')
  await expect(note).toContainText('misses')
  await expect(note).not.toContainText('90°')
  await button('Undo').click()
  await expect(note).toContainText('Cut 42.9°')
  await page.getByLabel('Choose drill').selectOption('draw')
  await expect(note).toContainText('Full hit')
  await expect(note).toContainText('Residual draw')
  await page.getByLabel('Choose drill').selectOption('follow')
  await expect(note).toContainText('Residual follow')
  await page.setViewportSize({ width: 320, height: 680 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.screenshot({
    path: 'test-results/ghost-narrow-' + info.project.name + '.png',
    fullPage: true,
  })
  await page.getByLabel('Choose drill').selectOption('far')
  await expect(toggle).toHaveCount(0)
  await expect(note).toHaveCount(0)
  await openSidespinPrediction(page, 3)
  await expect(toggle).toHaveCount(0)
  await expect(page.locator('.results,.timeline,.ghost-note')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('a shared kick shot starts with guides off and finds the ball after the far rail', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(
    '/#shot=1~planar-1~free~cut~0.36~2.12~0.767~1.72~0.35~2.6~-0.12~0.05~0.2~0.55~0.81~0.08',
  )
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const toggle = button('Ghost Ball')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.link-notice')).toContainText('siap dimainkan')
  await toggle.click()
  await expect(page.locator('.ghost-note')).toContainText('Kena rail dulu')
  await expect(page.locator('.table canvas')).toBeVisible()
  await page.screenshot({ path: 'test-results/kick-' + info.project.name + '.png', fullPage: true })
  await button('Pukul').click()
  const events = page.locator('.eventrow button')
  await expect(events.nth(0)).toHaveText('Rail depan')
  await expect(events.nth(1)).toHaveText('Kontak')
  await expect(page.locator('.zone-result.hit')).toContainText('Bola 1 masuk, putih di zona')
  await expect(page.locator('.zone-result')).toContainText('0,5 cm')
  await page.screenshot({
    path: 'test-results/kick-result-' + info.project.name + '.png',
    fullPage: true,
  })
  await button('Bandingkan spin').click()
  await expect(page.locator('.zone-result')).toContainText('Bola 1 tidak terkena')
  await expect(page.locator('.ghost-note')).toContainText('tidak akan mengenai')
  await expect(page.locator('.link-notice')).toHaveCount(0)
})
