import { expect, test } from '@playwright/test'
import { modelVersion } from '@/physics/model'
import { multiModelVersion } from '@/physics/multi-model'
import { freeStart } from '@/domain/practice'
import { openCurriculumDrillByName, openStudio } from './nav-helpers'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('run Track 3 Corner-5 kick with diamond overlay, 7ft Bar bank shot, and Ball-in-Hand runout', async ({
  page,
  isMobile,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  await page.goto('/')
  await page.locator('.language select').selectOption('en')

  // Verify all 12 curriculum modules are active (zero Coming soon labels)
  await page.locator('.drill-switcher').click()
  const map = page.getByRole('dialog')
  await expect(map).not.toContainText('Coming soon')
  await expect(map).toContainText('1-rail kicks')
  await expect(map).toContainText('2-3 rail kicks')
  await expect(map).toContainText('Bank shots')
  await map.getByRole('button', { name: /3-rail Corner-5 diamond kick/ }).click()

  // Corner-5 kick drill: reveal diamond hint overlay, inspect, screenshot dark mode
  await expect(page.locator('h1')).toContainText('3-rail Corner-5 diamond kick')
  await expect(page.locator('.contact-readout')).toHaveCount(0)
  await button('Show hint').click()
  await expect(page.locator('.drill-hint-box')).toContainText('Corner-5')

  if (isMobile) {
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  }
  await page.screenshot({
    path: 'test-results/phase5-corner5-dark-' + info.project.name + '.png',
    fullPage: true,
  })

  // Open 7ft Bar-box bank shot: verify preset pill + dynamic footer + passing shot
  await openCurriculumDrillByName(page, /7ft Bar-box cross-corner bank/)
  await expect(page.locator('.preset-pill')).toContainText('7-foot table')
  await expect(page.locator('footer')).toContainText('7-foot table')
  const aim = page.getByRole('slider', { name: 'Aim' })
  await aim.fill('-60.4')
  await aim.dispatchEvent('input')
  await button('Shoot').click()
  await expect(page.locator('.results')).toContainText('Clean pass')

  // Open Ball-in-Hand 2-ball runout, switch to light theme, nudge cue ball, switch to Aim, screenshot
  await openCurriculumDrillByName(page, /Ball-in-hand 2-ball pattern/)
  await expect(page.locator('.bih-panel')).toBeVisible()
  await expect(button('Place cue')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Move cue ball right', exact: true }).click()
  await page.getByRole('button', { name: 'Move cue ball up', exact: true }).click()
  await button('Aim shot').click()
  await expect(button('Aim shot')).toHaveAttribute('aria-pressed', 'true')

  // Toggle light theme to verify light-mode contrast and visual fidelity
  await button('Switch to light mode').click()
  await page.screenshot({
    path: 'test-results/phase5-bih-light-' + info.project.name + '.png',
    fullPage: true,
  })

  expect(errors).toEqual([])
})

test('use Practice Studio Diamond lines, share a #shot=2 multi-ball link, and migrate v1 into v2 Shot Library', async ({
  page,
  browser,
  isMobile,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  // Seed a legacy v1 library entry before opening the app to prove lossless migration into v2
  const legacySetup = freeStart()
  await page.addInitScript(
    ({ mv, setup }) => {
      localStorage.setItem(
        'pool-physics-lab:library:v1',
        JSON.stringify({
          schemaVersion: 1,
          entries: [
            {
              id: 'legacy-e2e',
              name: 'Legacy v1 cut',
              drill: 'cut',
              modelVersion: mv,
              setup,
            },
          ],
        }),
      )
    },
    { mv: modelVersion, setup: legacySetup },
  )

  await page.goto('/')
  await page.locator('.language select').selectOption('en')
  await openStudio(page)

  // Toggle Diamond lines beside Ghost Ball on 2-ball and multi-ball layouts
  await button('Diamond lines').click()
  await expect(button('Diamond lines')).toHaveAttribute('aria-pressed', 'true')

  // Build a 7ft-bar 4-ball layout with target zone
  await button('Move balls').click()
  await button('Add target').click()
  await button('Add blocker').click()
  await page.getByLabel('Table preset').selectOption('7ft-bar')
  await page.getByRole('switch', { name: 'Target zone' }).click()

  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 680 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
  await page.screenshot({
    path: 'test-results/phase5-studio-diamonds-' + info.project.name + '.png',
    fullPage: true,
  })

  // Open Shot Library: verify legacy v1 shot migrated cleanly, save the new 7ft-bar multi-ball shot
  await button('Shot library').click()
  const libDialog = page.getByRole('dialog')
  await expect(libDialog).toContainText('Legacy v1 cut')
  await libDialog.getByLabel('Shot name').fill('Bar 4-ball kick')
  await button('Save').click()
  await expect(libDialog).toContainText('Bar 4-ball kick')
  await expect(libDialog).toContainText('4 balls')
  await expect(libDialog).toContainText('7-foot table')
  await expect(libDialog).toContainText(multiModelVersion)
  await page.screenshot({
    path: 'test-results/phase5-library-v2-' + info.project.name + '.png',
  })
  await page.keyboard.press('Escape')

  // Generate #shot=2 share link and open it in a clean recipient page
  await page.locator('.share-trigger').click()
  const shareDialog = page.getByRole('dialog', { name: 'Share shot' })
  const link = await shareDialog.getByRole('textbox', { name: 'Shot link' }).inputValue()
  expect(link).toContain(`#shot=2~${multiModelVersion}~multi~7ft-bar~`)
  await page.keyboard.press('Escape')

  const recipient = await browser.newPage({
    viewport: page.viewportSize(),
    isMobile,
    hasTouch: isMobile,
    reducedMotion: 'reduce',
  })
  try {
    await recipient.goto(link)
    await recipient.locator('.language select').selectOption('en')
    await expect(recipient.getByRole('status').first()).toContainText('Shared shot ready to play.')
    await expect(recipient.getByLabel('Table preset')).toHaveValue('7ft-bar')
    await recipient.getByRole('button', { name: 'Move balls', exact: true }).click()
    await expect(recipient.locator('.ball-count')).toHaveText('4 / 8')
    await expect(recipient.locator('.ball-chip-list')).toContainText('Blocker 1')
    await expect(recipient.getByRole('switch', { name: 'Target zone' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  } finally {
    await recipient.close()
  }

  expect(errors).toEqual([])
})
