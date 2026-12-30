import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { modelVersion } from '@/physics/model'
import { enablePhysicsDebug, openSidespinPrediction, openStudio } from './nav-helpers'

const button = (page: Page) => (name: string) => page.getByRole('button', { name, exact: true })

async function exportCsv(page: Page) {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /CSV/ }).click()
  return readFile(await (await download).path(), 'utf8')
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('share a mirrored third rail without sharing the guess, results or progress', async ({
  page,
  browser,
  isMobile,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => sessionStorage.setItem('clipboard', text) },
    })
  })
  await page.goto('/?private=sender')
  const send = button(page)
  await openSidespinPrediction(page, 3)
  await send('Posisi lain').click()
  await send('Tambah tebakan').click()
  await expect(page.getByLabel('Tebakan diamond')).toHaveValue('4.1')
  await send('Pukul').click()
  const feedback = await page.locator('.results p').innerText()
  await send('Bagikan pukulan').click()
  const dialog = page.getByRole('dialog', { name: 'Bagikan pukulan' })
  const field = dialog.getByRole('textbox', { name: 'Link pukulan' })
  await expect(field).not.toBeEditable()
  await send('Salin link').click()
  await expect(dialog).toContainText('Link tersalin.')
  const link = await page.evaluate(() => sessionStorage.getItem('clipboard'))
  expect(link).toBe(await field.inputValue())
  expect(link).toBe(new URL('/#shot=1~' + modelVersion + '~guided~3~0~1~left', page.url()).href)

  const recipient = await browser.newPage({
    viewport: page.viewportSize(),
    isMobile,
    hasTouch: isMobile,
    reducedMotion: 'reduce',
  })
  try {
    await recipient.goto(link!)
    const receive = button(recipient)
    const slider = recipient.getByLabel('Tebakan diamond')
    await expect(slider).toHaveAttribute('max', '8')
    await expect(slider).toHaveValue('4')
    await expect(recipient.locator('h1')).toContainText(/rail kiri.*rail depan.*rail kanan/)
    await expect(recipient.locator('.results, .timeline')).toHaveCount(0)
    await expect(receive('Debug fisika')).toHaveCount(0)
    await receive('Progres').click()
    await expect(recipient.getByRole('dialog')).toContainText('Belum ada tebakan')
    await receive('Tutup').click()
    await receive('Tambah tebakan').click()
    await receive('Pukul').click()
    await expect(recipient.locator('.results p')).toHaveText(feedback)
  } finally {
    await recipient.close()
  }
})

test('manual copy restores the same free-shot trace via hash navigation across languages', async ({
  page,
  isMobile,
}, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new DOMException('Denied', 'NotAllowedError')
        },
      },
    })
  })
  await page.goto('/')
  const press = button(page)
  const language = page.locator('.language select')
  await language.selectOption('en')
  await enablePhysicsDebug(page)
  await openStudio(page)
  await page.getByLabel('Choose drill').selectOption('follow')
  await page.getByLabel('Cloth friction').press('ArrowRight')
  await page.getByRole('switch', { name: 'Target zone' }).click()
  await press('24 cm').click()
  await press('Move').press('Shift+ArrowLeft')
  await press('Bottom left').click()
  if (isMobile) await page.setViewportSize({ width: 320, height: 680 })
  await press('Share shot').click()
  const dialog = page.getByRole('dialog', { name: 'Share shot' })
  const field = dialog.getByRole('textbox', { name: 'Shot link' })
  await press('Copy link').click()
  await expect(dialog).toContainText('Copy the link manually.')
  await expect
    .poll(() =>
      field.evaluate(
        (el) =>
          (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
          el.selectionStart === 0 &&
          el.selectionEnd === el.value.length,
      ),
    )
    .toBe(true)
  const link = await field.inputValue()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/share-' + info.project.name + '.png' })
  await press('Close').click()
  await press('Shoot').click()
  await press('Physics debug').click()
  const csv = await exportCsv(page)
  await language.selectOption('id')
  await page.goto(link)
  await expect(page.getByLabel('Pilih latihan')).toHaveValue('follow')
  await expect(page.getByLabel('Gesekan kain')).toHaveValue('0.21')
  await expect(press('24 cm')).toHaveAttribute('aria-pressed', 'true')
  await expect(press('Urungkan')).toBeDisabled()
  await expect(page.locator('.results, .timeline, .debug')).toHaveCount(0)
  await press('Pukul').click()
  await press('Debug fisika').click()
  expect(await exportCsv(page)).toBe(csv)
  await press('Progres').click()
  await expect(page.getByRole('dialog')).toContainText('Belum ada tebakan')
})

test('invalid, incompatible and outdated links leave the active setup intact', async ({ page }) => {
  await page.goto('/')
  await openStudio(page)
  const power = page.getByRole('slider', { name: 'Kekuatan' })
  await power.press('ArrowRight')
  const notice = page.getByRole('alert')
  const messages = new Set<string>()
  for (const token of [
    'bad',
    '2~' + modelVersion + '~guided~2~0~0~right',
    '1~obsolete~guided~2~0~0~right',
  ]) {
    await page.goto('/#shot=' + token)
    await expect(notice).toBeVisible()
    await expect
      .poll(async () => {
        const text = await notice.innerText()
        return !!text && !messages.has(text)
      })
      .toBe(true)
    messages.add(await notice.innerText())
    await expect(power).toHaveValue('2.9')
    await expect(button(page)('Urungkan')).toBeEnabled()
  }
})
