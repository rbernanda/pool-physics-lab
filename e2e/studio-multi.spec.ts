import { expect, test } from '@playwright/test'
import { openCurriculumDrillByName, openStudio } from './nav-helpers'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('build a multi-ball layout in Practice Studio, switch presets, compare Route A vs B, and open Track 2 blocker drill in Studio', async ({
  page,
  isMobile,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  await page.goto('/')
  await page.locator('.language select').selectOption('en')
  await openStudio(page)

  // Explicit Aim / Move balls / Target mode bar + Table preset selector
  await expect(button('Aim')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Table preset')).toHaveValue('9ft-club')

  // Switch to Move balls, add Ball 2 and Blocker 1, verify count & nudge
  await button('Move balls').click()
  await expect(button('Move balls')).toHaveAttribute('aria-pressed', 'true')
  await button('Add target').click()
  await button('Add blocker').click()
  await expect(page.locator('.ball-count')).toHaveText('4 / 8')
  await page.getByRole('button', { name: 'Move selected ball left', exact: true }).click()

  // Switch preset to 7ft Bar box and confirm honest Phase 5 share/save notices + working Real-Table Card
  await page.getByLabel('Table preset').selectOption('7ft-bar')
  await expect(page.locator('.share-trigger')).toBeDisabled()
  await expect(page.locator('.multi-phase-note')).toContainText('Phase 5')

  await button('On real table').click()
  const realDialog = page.getByRole('dialog', { name: 'Set up on a real table' })
  await expect(realDialog).toContainText('7-foot table')
  await expect(realDialog).toContainText('Ball 2')
  await expect(realDialog).toContainText('Blocker')
  await page.keyboard.press('Escape')
  await expect(realDialog).toHaveCount(0)

  // Toggle contextual Ghost Ball + 30-degree follow key
  await button('Ghost Ball').click()
  await expect(page.locator('.ghost-note')).toContainText('30° follow')

  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 680 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }

  await page.screenshot({
    path: 'test-results/phase4-studio-multi-move-' + info.project.name + '.png',
    fullPage: true,
  })

  // Switch to Aim, shoot Route A, pin Route A, adjust tip, shoot Route B, verify A vs B table
  await button('Aim').click()
  await button('Shoot').click()
  await button('Pin as Route A').click()
  await expect(page.locator('.baseline-banner')).toContainText('Route A pinned')
  await page.getByRole('button', { name: 'Bottom', exact: true }).click()
  await button('Shoot').click()
  await expect(page.locator('.route-compare')).toBeVisible()
  await expect(page.locator('.route-compare')).toContainText('Route A vs Route B')
  await expect(page.locator('.route-gap-note')).toContainText('cm')

  await page.screenshot({
    path: 'test-results/phase4-studio-compare-' + info.project.name + '.png',
    fullPage: true,
  })

  // Clear Route A and verify Shot Library keeps saved 2-ball loading with honest Phase 5 save note
  await button('Clear Route A').click()
  await expect(page.locator('.route-compare')).toHaveCount(0)
  await button('Shot library').click()
  await expect(page.getByRole('dialog')).toContainText('Phase 5')
  await page.keyboard.press('Escape')

  // Return to Curriculum, open Track 2 blocker drill, hand off 4-ball layout directly to Studio
  await button('Curriculum').click()
  await openCurriculumDrillByName(page, /2-rail escape around a blocker/)
  await expect(page.locator('h1')).toContainText('2-rail escape around a blocker')
  await button('Open in Studio').click()
  await expect(button('Studio')).toHaveAttribute('aria-current', 'page')
  await button('Move balls').click()
  await expect(page.locator('.ball-count')).toHaveText('4 / 8')
  await expect(page.locator('.ball-chip-list')).toContainText('Blocker 1')
  expect(errors).toEqual([])
})
