import { expect, test } from '@playwright/test'
import {
  enablePhysicsDebug,
  openPhysicsLab,
  openSidespinPrediction,
  openStudio,
} from './nav-helpers'

test('switch between dark and light themes, persist across reload, and keep all views legible without overflow', async ({
  page,
  isMobile,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const canvas = page.locator('.table canvas')
  await expect(canvas).toBeVisible()
  const darkPixels = await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())

  // Switch to light mode and verify table numerals repaint cleanly.
  await page.getByRole('button', { name: 'Ubah ke mode terang', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect
    .poll(
      async () =>
        (await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())) !== darkPixels,
    )
    .toBe(true)

  // Verify persistence across reload and zero horizontal overflow.
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true)

  await page.locator('.language select').selectOption('en')
  await page.screenshot({
    path: 'test-results/light-prediction-' + info.project.name + '.png',
    fullPage: true,
  })

  // Open Help and Progress dialogs in light mode and verify Escape closes them.
  await page.getByRole('button', { name: 'How to play', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('button', { name: 'Progress', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Switch to Studio in light mode, test Ghost Ball and shoot, then test Physics Lab and Debug.
  await enablePhysicsDebug(page)
  await page.getByRole('button', { name: 'Squirt & Swerve', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.screenshot({
    path: 'test-results/light-deflection-' + info.project.name + '.png',
  })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await openStudio(page)
  await page.getByRole('button', { name: 'Ghost Ball', exact: true }).click()
  await page.screenshot({
    path: 'test-results/light-free-' + info.project.name + '.png',
    fullPage: true,
  })

  await page.getByRole('button', { name: 'Shoot', exact: true }).click()
  await page.getByText('Contact details').click()
  await expect(page.locator('.inspector .incoming-col')).toBeVisible()
  await page.getByRole('button', { name: 'Physics debug', exact: true }).click()
  await expect(page.locator('.debug canvas')).toBeVisible()
  await page.screenshot({
    path: 'test-results/light-debug-' + info.project.name + '.png',
    fullPage: true,
  })

  // Verify intermediate tablet breakpoint (820px) on desktop and 320px narrow mobile on phone.
  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 680 })
  } else {
    await page.setViewportSize({ width: 820, height: 960 })
    await openSidespinPrediction(page, 2)
    await page.screenshot({
      path: 'test-results/light-tablet-820.png',
      fullPage: true,
    })
  }
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true)

  // Verify Physics Lab fits cleanly too.
  await openPhysicsLab(page)
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true)

  // Toggle back to dark mode.
  await page.getByRole('button', { name: 'Switch to dark mode', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(errors).toEqual([])
})
