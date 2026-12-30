import { expect, test } from '@playwright/test'
import { openSidespinPrediction } from './nav-helpers'

test('third rail supports both long rails, comparison, replay and independent progress', async ({
  page,
  isMobile,
}, info) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const stats = page.getByRole('dialog')
  const count = stats.getByRole('row').filter({ hasText: 'Semua' }).getByRole('cell').nth(1)
  const slider = page.getByLabel('Tebakan diamond')
  const choose = async (side: 'left' | 'right', guess: number) => {
    const canvas = page.locator('.multi-table canvas')
    await expect(canvas).toBeVisible()
    await canvas.scrollIntoViewIfNeeded()
    const box = (await canvas.boundingBox())!
    const x = box.x + box.width * (side === 'left' ? 0.05 : 0.95),
      y = box.y + (box.width * (150 + 250 * guess)) / 1176
    if (isMobile) await page.touchscreen.tap(x, y)
    else {
      await page.mouse.move(x, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 5 })
      await page.mouse.up()
    }
    await expect(slider).toHaveValue(String(guess))
  }
  await page.goto('/')
  await openSidespinPrediction(page, 3)
  await expect(slider).toHaveAttribute('max', '8')
  await expect(page.locator('h1')).toContainText(/rail kanan.*rail depan.*rail kiri/)
  await choose('left', 5.5)
  await slider.press('ArrowRight')
  await expect(slider).toHaveValue('5.6')
  await expect(page.locator('.results')).toHaveCount(0)
  await expect(page.getByLabel('Waktu pukulan')).toHaveCount(0)
  await page.screenshot({
    path: 'test-results/multi-' + info.project.name + '.png',
    fullPage: true,
  })
  await button('Pukul').click()
  await expect(page.locator('.results')).toContainText('lebih jauh')
  await expect(page.locator('.timeline .chosen')).toHaveText('Rail depan')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button('Bandingkan spin').click()
  await expect(page.locator('.results')).toContainText('Perubahan')
  await page.screenshot({
    path: 'test-results/multi-result-' + info.project.name + '.png',
    fullPage: true,
  })
  await button('Ulangi').click()
  await button('Posisi lain').click()
  await expect(page.locator('h1')).toContainText(/rail kiri.*rail depan.*rail kanan/)
  await expect(slider).toHaveValue('4')
  await expect(page.locator('.results')).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 680 })
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.querySelector('.multi-table canvas')?.getBoundingClientRect()
        const heading = document.querySelector('h1')?.getBoundingClientRect()
        return (
          window.innerWidth === 320 &&
          document.documentElement.scrollWidth === 320 &&
          Boolean(canvas && heading && heading.bottom <= canvas.top)
        )
      }),
    )
    .toBe(true)
  await choose('right', 1)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await button('Pukul').click()
  await expect(page.locator('.results')).toContainText('lebih dekat')
  await button('Progres').click()
  await expect(count).toHaveText('2')
  await stats.getByRole('button', { name: 'Rail ke-2' }).click()
  await expect(count).toHaveText('0')
  await button('Tutup').click()
  await button('Rail ke-2').click()
  await expect(slider).toHaveValue('2')
  await expect(slider).toHaveAttribute('max', '4')
  await button('Pukul').click()
  await expect(page.locator('.results')).toBeVisible()
  await page.reload()
  await button('Progres').click()
  await expect(count).toHaveText('1')
  await stats.getByRole('button', { name: 'Rail ke-3' }).click()
  await expect(count).toHaveText('2')
  await button('Tutup').click()
  await page.locator('.language select').selectOption('en')
  await button('3rd rail').click()
  await expect(page.getByLabel('Diamond guess')).toHaveValue('4')
  await button('Shoot').click()
  await expect(page.locator('.results')).toContainText('farther from you')
  await expect(page.locator('.timeline .chosen')).toHaveText('Far rail')
})
