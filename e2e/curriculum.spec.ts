import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { enablePhysicsDebug, openCurriculum, openCurriculumDrillByName } from './nav-helpers'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('land on Track 1 starter drill, earn mirror mastery, inspect real-table card, and hand off to Studio', async ({
  page,
  isMobile,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  await page.goto('/')
  await expect(page.locator('h1')).toContainText('Stop shot lurus')
  await expect(page.locator('.table canvas')).toBeVisible()
  await expect(button('Debug fisika')).toHaveCount(0)

  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 680 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }

  // Open real-table setup card and inspect diamond coordinates + SI details
  await button('Di meja nyata').click()
  const realDialog = page.getByRole('dialog', { name: 'Pasang di meja nyata' })
  await expect(realDialog).toBeVisible()
  await expect(realDialog).toContainText('Meja 9 kaki')
  await expect(realDialog).toContainText('Bola putih')
  await realDialog.locator('summary').click()
  await expect(realDialog).toContainText('X (cm)')
  await page.keyboard.press('Escape')
  await expect(realDialog).toHaveCount(0)

  // Solve original side cleanly with the Stop preset (-0.25R)
  await button('Stop').click()
  await button('Pukul').click()
  await expect(page.locator('.results')).toContainText('Lulus bersih')

  // Switch to mirrored side and solve cleanly -> Mastered
  await button('Coba sisi cermin').click()
  await button('Stop').click()
  await button('Pukul').click()
  await expect(page.locator('.results')).toContainText('dikuasai')

  // Reload and verify mastery persists in both Progress dialog and Curriculum Map
  await page.reload()
  await button('Progres').click()
  const progress = page.getByRole('dialog')
  await expect(progress).toContainText('Penguasaan kurikulum')
  await expect(progress.getByRole('row').filter({ hasText: 'Jalur 1' })).toContainText('1 / 1')
  await page.keyboard.press('Escape')

  await page.locator('.drill-switcher').click()
  const map = page.getByRole('dialog')
  await expect(map).toContainText('Dikuasai')
  await expect(map).toContainText('Segera hadir')
  await page.screenshot({ path: 'test-results/curriculum-map-' + info.project.name + '.png' })
  await page.keyboard.press('Escape')

  // Hand off 2-ball drill to Practice Studio
  await button('Buka di Studio').click()
  await expect(page.getByRole('button', { name: 'Studio', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByRole('button', { name: 'Ghost Ball', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(errors).toEqual([])
})

test('run Track 3 multi-shot pattern with retry vs clean run and inspect planar-2 shot in opt-in Physics Debug', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  await page.goto('/')
  await page.locator('.language select').selectOption('en')

  await openCurriculumDrillByName(page, /Far-corner 2-ball runout/)
  await expect(page.locator('h1')).toContainText('Far-corner 2-ball runout')
  await expect(page.locator('.step-pill')).toContainText('Shot 1 of 2')
  // 3-ball drill does not show Open in Studio in Phase 2
  await expect(button('Open in Studio')).toHaveCount(0)

  // Reveal hint and fail Shot 1 on default high follow, then retry from lie
  await button('Show hint').click()
  await expect(page.locator('.drill-hint-box')).toBeVisible()
  await button('Shoot').click()
  await expect(page.locator('.results')).toContainText('Goal not met')
  await button('Retry this shot').click()
  await expect(page.locator('.step-pill')).toContainText('Shot 1 of 2')

  // Restart clean run, apply bottom tip, clear Shot 1 -> advance to Shot 2 -> finish clean run
  await page.locator('.drill-switcher').click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Far-corner 2-ball runout/ })
    .click()
  await page.getByRole('button', { name: 'Bottom', exact: true }).click()
  await button('Shoot').click()
  await expect(page.locator('.results')).toContainText('Shot 1 cleared')

  // Enable opt-in Physics Debug in Lab, return, re-run Shot 1, and inspect planar-2 CSV
  await enablePhysicsDebug(page)
  await openCurriculum(page)
  await page.getByRole('button', { name: 'Bottom', exact: true }).click()
  await button('Shoot').click()
  await expect(button('Physics debug')).toBeVisible()
  await button('Physics debug').click()
  await expect(page.locator('.debug h1')).toContainText('planar-2')
  await page.screenshot({
    path: 'test-results/debug-planar2-' + info.project.name + '.png',
    fullPage: true,
  })

  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: /CSV/ }).click()
  const csv = await readFile(await (await pending).path(), 'utf8')
  expect(csv).toContain('planar-2')
  expect(csv).toContain('9ft-club')

  await button('Back to results').click()
  await button('Continue to Shot 2').click()
  await expect(page.locator('.step-pill')).toContainText('Shot 2 of 2')
  await button('Shoot').click()
  await expect(page.locator('.results')).toContainText('Clean pass')
  expect(errors).toEqual([])
})
