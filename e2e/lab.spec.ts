import { expect, test } from '@playwright/test'
import { openSidespinPrediction, openStudio } from './nav-helpers'

test('predict, reveal once, compare, mirror and reload', async ({ page, isMobile }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/')
  await openSidespinPrediction(page, 2)
  const canvas = page.locator('.table canvas')
  await expect(canvas).toBeVisible()
  await expect(page.getByText(/Bola tiba/)).toHaveCount(0)
  await expect(button('Bandingkan spin')).toHaveCount(0)
  await expect(page.getByRole('slider')).toHaveCount(1)
  const rail = async () => {
    const box = (await canvas.boundingBox())!
    const x = box.x + (box.width * 338) / 1176,
      y = box.y + (box.width * 150) / 1176
    if (isMobile) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
    await expect(page.getByLabel('Tebakan diamond')).toHaveValue('1')
  }
  await page.screenshot({
    path: isMobile ? 'test-results/phone.png' : 'test-results/desktop.png',
    fullPage: true,
  })
  await rail()
  await page.getByLabel('Tebakan diamond').press('ArrowRight')
  await expect(page.getByLabel('Tebakan diamond')).toHaveValue('1.1')
  await button('Pukul').click()
  await expect(page.getByLabel('Tebakan diamond')).toHaveCount(0)
  await expect(page.getByText(/Bola tiba.*reverse/)).toBeVisible()
  await button('Ulangi').click()
  await expect(button('Bandingkan spin')).toBeEnabled()
  await button('Bandingkan spin').click()
  await expect(page.getByText(/Bola tiba.*running/)).toBeVisible()
  await expect(page.getByText(/Perubahan/)).toBeVisible()
  await button('Posisi lain').click()
  await expect(page.getByText(/Setelah kena rail kiri/)).toBeVisible()
  await expect(page.getByText(/Bola tiba/)).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 650 })
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(320)
  await rail()
  await page.reload()
  await button('Progres').click()
  await expect(
    page.getByRole('row').filter({ hasText: 'Semua' }).getByRole('cell').nth(1),
  ).toHaveText('1')
  expect(errors).toEqual([])
})

test('edit, save, compare and scrub free play without grading', async ({ page }, info) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await openStudio(page)
  await expect(page.locator('.full canvas')).toBeVisible()
  await page.screenshot({ path: 'test-results/free-' + info.project.name + '.png', fullPage: true })
  await page.getByRole('slider', { name: 'Kekuatan' }).press('ArrowRight')
  await expect(page.getByText('2,9 m/s')).toBeVisible()
  await button('Urungkan').click()
  await expect(page.getByText('2,8 m/s')).toBeVisible()
  await button('Atas kiri').click()
  await button('Atur ulang').click()
  await button('Pukul').click()
  await expect(page.locator('.results b')).toHaveText('Bola 1 masuk.')
  await button('Bandingkan spin').click()
  await expect(page.locator('.results b')).toContainText('tidak masuk')
  await expect(page.getByText('Awal · Bola 1 masuk.')).toBeVisible()
  await button('Simpan acuan').click()
  await page.getByRole('slider', { name: 'Gesekan kain' }).press('ArrowRight')
  await button('Pukul').click()
  await expect(page.getByText(/Awal · Bola 1/)).toBeVisible()
  await button('Gerak lambat').click()
  await button('Ulangi').click()
  await button('Jeda').click()
  await page.getByLabel('Waktu pukulan').press('ArrowRight')
  await button('Kontak').first().click()
  await page.getByText('Detail kontak').click()
  await expect(page.getByText('Spin samping')).toBeVisible()
  await page.screenshot({
    path: 'test-results/inspect-' + info.project.name + '.png',
    fullPage: true,
  })
  await page.getByLabel('Pilih latihan').selectOption('stop')
  await button('Pukul').click()
  await expect(button('Bandingkan spin')).toBeDisabled()
  await page.getByLabel('Pilih latihan').selectOption('far')
  await button('Pukul').click()
  await expect(page.getByText(/bersifat running/)).toBeVisible()
  await button('Bandingkan spin').click()
  await expect(page.getByText(/bersifat reverse/)).toBeVisible()
  await button('Progres').click()
  await expect(page.getByText(/Belum ada tebakan/)).toBeVisible()
  expect(errors).toEqual([])
})

test('cancel playback, edit ball positions, keep a usable narrow viewport', async ({ page }) => {
  await page.goto('/')
  await openSidespinPrediction(page, 2)
  await page.setViewportSize({ width: 320, height: 680 })
  await page.getByText('Pukul', { exact: true }).click()
  await page.getByText('Posisi lain').click()
  await expect(page.getByLabel('Tebakan diamond')).toHaveValue('2')
  await openStudio(page)
  const canvas = page.locator('.full canvas')
  await expect(canvas).toBeVisible()
  // Switch to explicit Move balls mode so ball dragging is intentional
  await page.getByRole('button', { name: 'Geser bola', exact: true }).click()
  await canvas.scrollIntoViewIfNeeded()
  const box = (await canvas.boundingBox())!
  const move = async (x: number, y: number) =>
    page.mouse.move(box.x + (box.width * x) / 1176, box.y + (box.width * y) / 1176)
  await move(717, 1007)
  await page.mouse.down()
  await move(550, 1200)
  await page.mouse.up()
  await expect(page.getByLabel('Urungkan')).toBeEnabled()
  await page.getByLabel('Urungkan').click()
  await expect(page.getByLabel('Urungkan')).toBeDisabled()
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(320)
  await page.getByRole('button', { name: 'Progres', exact: true }).click()
  await expect(page.getByText(/Belum ada tebakan/)).toBeVisible()
})
