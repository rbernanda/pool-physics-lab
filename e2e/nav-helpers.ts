import { expect, type Page } from '@playwright/test'

export async function openStudio(page: Page) {
  await page.getByRole('button', { name: 'Studio', exact: true }).click()
}

export async function openPhysicsLab(page: Page) {
  await page.getByRole('button', { name: 'Lab', exact: true }).click()
}

export async function openCurriculum(page: Page) {
  await page.getByRole('button', { name: /Kurikulum|Curriculum/ }).click()
}

export async function openCurriculumDrillByName(page: Page, pattern: RegExp) {
  const nav = page.getByRole('button', { name: /Kurikulum|Curriculum/ })
  if ((await nav.getAttribute('aria-current')) !== 'page') {
    await nav.click()
  }
  await page.locator('.drill-switcher').click()
  const map = page.getByRole('dialog')
  await map.getByRole('button', { name: pattern }).click()
  await expect(map).toHaveCount(0)
}

export async function openSidespinPrediction(page: Page, railCount: 2 | 3 = 2) {
  const pattern =
    railCount === 3
      ? /Prediksi sidespin rail ke-3|3rd-rail sidespin prediction/
      : /Prediksi sidespin rail ke-2|2nd-rail sidespin prediction/
  await openCurriculumDrillByName(page, pattern)
}

export async function enablePhysicsDebug(page: Page) {
  await openPhysicsLab(page)
  const toggle = page.getByRole('switch')
  if ((await toggle.getAttribute('aria-checked')) !== 'true') {
    await toggle.click()
  }
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
}
