import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { enablePhysicsDebug, openCurriculum, openCurriculumDrillByName } from './nav-helpers'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('land on Track 1 Module 1 half-ball cut, inspect Contact Readout & Real-Table Card, earn mirror mastery, and hand off to Studio', async ({
  page,
  isMobile,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  await page.goto('/')
  await expect(page.locator('h1')).toContainText('Potongan setengah bola')
  await expect(page.locator('.table canvas')).toBeVisible()
  await expect(button('Debug fisika')).toHaveCount(0)

  // Contact Readout shows front-view overlap SVG (full 76x36) + arrival state on intro drill
  await expect(page.locator('.contact-readout')).toBeVisible()
  const overlapSvg = page.locator('.contact-readout svg')
  await expect(overlapSvg).toBeVisible()
  const svgBox = await overlapSvg.boundingBox()
  expect(svgBox?.width).toBeGreaterThanOrEqual(70)
  expect(svgBox?.height).toBeGreaterThanOrEqual(32)
  await expect(page.locator('.arrival-pill')).toContainText('Menggelinding')

  // Manual aim slider is scoped to a focused ±25 deg window
  const aimSlider = page.getByRole('slider', { name: 'Arah' })
  const minVal = Number(await aimSlider.getAttribute('min'))
  const maxVal = Number(await aimSlider.getAttribute('max'))
  expect(maxVal - minVal).toBeCloseTo(50, 0)

  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 680 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }

  await page.screenshot({
    path: 'test-results/phase3-aim-intro-' + info.project.name + '.png',
    fullPage: true,
  })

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

  // Switch to Stop Shot and earn mirror mastery (1 / 10 Track 1 mastered)
  await openCurriculumDrillByName(page, /Stop shot lurus/)
  await expect(page.locator('h1')).toContainText('Stop shot lurus')
  await button('Stop').click()
  await expect(page.locator('.arrival-pill')).toContainText('Stun')
  await button('Pukul').click()
  await expect(page.locator('.results')).toContainText('Lulus bersih')

  await button('Coba sisi cermin').click()
  await button('Stop').click()
  await button('Pukul').click()
  await expect(page.locator('.results')).toContainText('dikuasai')

  // Reload and verify mastery persists in both Progress dialog and Curriculum Map
  await page.reload()
  await button('Progres').click()
  const progress = page.getByRole('dialog')
  await expect(progress).toContainText('Penguasaan kurikulum')
  await expect(progress.getByRole('row').filter({ hasText: 'Jalur 1' })).toContainText('1 / 10')
  await page.keyboard.press('Escape')

  await page.locator('.drill-switcher').click()
  const map = page.getByRole('dialog')
  await expect(map).toContainText('Dikuasai')
  await expect(map).toContainText('Kontrol laju & natural roll')
  await expect(map).toContainText('Kick 1 rail')
  await expect(map).toContainText('Bank shot')
  await expect(map).not.toContainText('Segera hadir')
  await page.screenshot({ path: 'test-results/curriculum-map-' + info.project.name + '.png' })
  await page.keyboard.press('Escape')

  // Hand off 2-ball drill to Practice Studio and verify shared cut fraction label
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

test('run predict-cloth 30-degree follow drill and single-ball far-rail lag drill', async ({
  page,
  isMobile,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  await page.goto('/')
  await page.locator('.language select').selectOption('en')

  await openCurriculumDrillByName(page, /Predict the 30° natural follow bend/)
  await expect(page.locator('h1')).toContainText('Predict the 30° natural follow bend')
  await expect(page.locator('.arrival-pill')).toContainText('Rolling')

  // Shoot stays disabled until reticle is placed via cloth tap or keyboard Drop marker
  const shoot = button('Shoot')
  await expect(shoot).toBeDisabled()

  await button('Drop marker').click()
  await expect(shoot).toBeEnabled()
  await expect(page.locator('.predict-coords')).toBeVisible()
  await page.getByRole('button', { name: 'Move marker up', exact: true }).click()

  // Hint reveals the 30-degree natural follow ray and cut overlap diagram
  await button('Show hint').click()
  await expect(page.locator('.drill-hint-box')).toBeVisible()
  await expect(page.locator('.readout-overlap')).toBeVisible()
  await expect(page.locator('.readout-overlap')).toContainText('1/2 ball')

  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 680 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }

  await page.screenshot({
    path: 'test-results/phase3-predict-cloth-' + info.project.name + '.png',
    fullPage: true,
  })

  await shoot.click()
  await expect(page.locator('.results')).toContainText('cm')
  await expect(page.locator('.results')).toContainText('d')
  await expect(page.locator('.slide-roll-note')).toBeVisible()

  // Single-ball lag drill exposes speed slider only (no aim or tip controls) and passes at 2.8 m/s
  await openCurriculumDrillByName(page, /Single-ball lag off the far rail/)
  await expect(page.locator('h1')).toContainText('Single-ball lag off the far rail')
  await expect(page.getByRole('slider', { name: 'Aim' })).toHaveCount(0)
  await expect(button('Open in Studio')).toBeVisible()
  const power = page.getByRole('slider', { name: 'Power' })
  await power.fill('2.8')
  await power.dispatchEvent('input')
  await button('Shoot').click()
  await expect(page.locator('.results')).toContainText('Clean pass')

  // Track 2 throw-gearing drill reveals signed Object throw readout post-shot
  await openCurriculumDrillByName(page, /Cancel throw with gearing outside English/)
  await expect(page.locator('h1')).toContainText('Cancel throw with gearing outside English')
  await button('Shoot').click()
  await expect(page.locator('.results')).toContainText('Goal not met')
  await expect(page.locator('.throw-pill')).toBeVisible()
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
  await expect(button('Open in Studio')).toBeVisible()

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
