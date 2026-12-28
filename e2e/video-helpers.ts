import { expect, type Page } from '@playwright/test'
export const lab = (page: Page) => page.getByRole('dialog')
export const press = (page: Page) => (name: string) =>
  lab(page).getByRole('button', { name, exact: true })
export const overlay = (page: Page) => lab(page).locator('.clip-overlay')
export const frame = (page: Page) =>
  lab(page).getByRole('slider', { name: /Frame video|Video frame/ })

export async function mark(page: Page, x: number, y: number, mobile: boolean) {
  const stage = overlay(page)
  await expect(stage).toHaveAttribute('aria-disabled', 'false')
  await stage.scrollIntoViewIfNeeded()
  const rect = (await stage.boundingBox())!
  const px = rect.x + (rect.width * x) / 480,
    py = rect.y + (rect.height * y) / 800
  if (mobile) await page.touchscreen.tap(px, py)
  else await page.mouse.click(px, py)
}
export async function jump(page: Page, index: number) {
  await frame(page).fill(String(index))
  await expect(frame(page)).toHaveValue(String(index))
  await expect
    .poll(() =>
      lab(page)
        .locator('video')
        .evaluate((el: HTMLVideoElement) => !el.seeking && el.readyState >= 2),
    )
    .toBe(true)
}
export async function checkSize(page: Page) {
  expect(await lab(page).evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
}
