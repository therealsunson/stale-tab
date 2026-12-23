import { test, type Page } from '@playwright/test'
import { expect, field, leftOver, notice, openSite, type, updateTo, waitForVersion } from './site.ts'

const FIELD = '<label>Notes <input name="notes"></label>'
const PASSWORD = '<label>Password <input type="password"></label>'
const box = (page: Page) => page.locator('stale-tab section')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('it speaks through a live region that was there before, and the buttons are not read out with it', async ({
  page,
}) => {
  const site = await openSite(page, FIELD)
  await expect(notice(page)).toHaveText('')
  await expect(notice(page)).toHaveAttribute('aria-live', 'polite')
  await notice(page).evaluate((el) => ((window as any).region = el))
  await site.publish('1.1.0')
  await expect(notice(page)).toHaveText('A new version is ready.')
  expect(await notice(page).evaluate((el) => el === (window as any).region && !el.querySelector('button'))).toBe(true)
})

test('while there is nothing to say it takes no room and catches no clicks', async ({ page }) => {
  await openSite(
    page,
    `${FIELD}<button style="position:fixed; right:0; bottom:0" onclick="this.textContent='Sent'">Send</button>`,
  )
  expect(await box(page).boundingBox()).toMatchObject({ width: 0 })
  await button(page, 'Send').click()
  await expect(button(page, 'Sent')).toBeVisible()
})

test('by keyboard: the focus follows what it says, and goes back to where the person was', async ({ page }) => {
  const site = await openSite(page, PASSWORD + FIELD)
  await type(page, 'Password', 'hunter2')
  await field(page, 'Notes').focus()
  await site.publish('1.1.0')
  await page.keyboard.press('Tab')
  await expect(button(page, 'Reload')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(notice(page)).toHaveText('Reloading will clear: Password.')
  await expect(button(page, 'Reload anyway')).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(button(page, 'Reload')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Later')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(notice(page)).toHaveText('')
  await expect(field(page, 'Notes')).toBeFocused()
})

test('after Reload with the mouse, the cursor is back in the field they were typing in', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await type(page, 'Notes', 'Call Lee')
  await page.keyboard.press('ArrowLeft')
  await updateTo(page, site)
  await expect(field(page, 'Notes')).toBeFocused()
  await page.keyboard.type('X')
  await expect(field(page, 'Notes')).toHaveValue('Call LeXe')
})

test('the same with an update button of your own, which keeps the focus', async ({ page }) => {
  const site = await openSite(page, `${FIELD}<button onclick="tab.reload()">Update</button>`, '{ notice: false }')
  await type(page, 'Notes', 'Call Lee')
  await page.keyboard.press('ArrowLeft')
  await site.publish('1.1.0')
  await button(page, 'Update').click()
  await waitForVersion(page, '1.1.0')
  await expect(field(page, 'Notes')).toBeFocused()
  await page.keyboard.type('X')
  await expect(field(page, 'Notes')).toHaveValue('Call LeXe')
})

test('it works under the strictest content policy, and still looks right', async ({ page }) => {
  const refused: string[] = []
  page.on('console', (message) => refused.push(message.text()))
  const site = await openSite(page, FIELD)
  site.csp = `default-src 'none'; script-src 'nonce-n' 'self'; connect-src 'self'; require-trusted-types-for 'script'`
  await page.goto(site.home)
  await page.waitForFunction(() => (window as any).tab)
  await type(page, 'Notes', 'Call Lee')
  await updateTo(page, site, '1.1.0')
  await expect(field(page, 'Notes')).toHaveValue('Call Lee')
  await site.publish('1.2.0')
  expect(await box(page).evaluate((el) => getComputedStyle(el).position)).toBe('fixed')
  expect(refused.filter((text) => !text.includes('favicon'))).toEqual([])
})

test('the styles of the page do not reach it', async ({ page }) => {
  const site = await openSite(
    page,
    `${FIELD}<style>
       * { font-size: 50px !important; text-transform: uppercase; letter-spacing: 9px; text-align: right }
       div, section, p, button { display: none !important }
     </style>`,
  )
  await site.publish('1.1.0')
  await expect(button(page, 'Reload')).toBeVisible()
  const looks = (el: Element) => {
    const { fontSize, textTransform, letterSpacing, textAlign } = getComputedStyle(el)
    return { fontSize, textTransform, letterSpacing, textAlign }
  }
  const plain = { fontSize: '14px', textTransform: 'none', letterSpacing: 'normal', textAlign: 'start' }
  expect(await notice(page).evaluate(looks)).toEqual(plain)
})

const LIGHT = 'rgb(255, 255, 255)'
const DARK = 'rgb(29, 33, 38)'
const LOOKS: [page: string, computer: 'light' | 'dark', css: string, background: string][] = [
  ['a page that is only light, on a dark computer', 'dark', '', LIGHT],
  ['a dark page, on a light computer', 'light', ':root { color-scheme: dark }', DARK],
  ['a page that follows the computer', 'dark', ':root { color-scheme: light dark }', DARK],
  ['a page that sets it for the notice alone', 'light', 'stale-tab { color-scheme: dark }', DARK],
]
for (const [what, colorScheme, css, background] of LOOKS) {
  test(`light or dark: ${what}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    const site = await openSite(page, `<style>${css}</style>${FIELD}`)
    await site.publish('1.1.0')
    expect(await box(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(background)
  })
}

test('it can be moved and restyled from the outside, and mirrors for languages read from the right', async ({
  page,
}) => {
  const site = await openSite(
    page,
    `<style>stale-tab::part(notice) { inset-block: 8px auto } stale-tab::part(main) { background: rgb(200, 0, 0) }</style>${FIELD}`,
  )
  await page.evaluate(() => (document.documentElement.dir = 'rtl'))
  await site.publish('1.1.0')
  expect(await box(page).boundingBox()).toMatchObject({ x: 16, y: 8 })
  expect(await button(page, 'Reload').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(200, 0, 0)')
})

test('every word can be another one', async ({ page }) => {
  const words = `{ words: {
    ready: 'Neue Version.', reload: 'Neu laden', losing: (names) => 'Verloren geht: ' + names.join(' und '), anyway: 'Trotzdem',
    left: 'Nicht wieder da:', leftList: 'Rest', unnamed: 'etwas Getipptes', on: 'an', close: 'Schließen',
  } }`
  const site = await openSite(page, `<input type="password"><label><input type="checkbox"> Alarm</label>`, words)
  await field(page, 'Alarm').click()
  await page.locator('[type=password]').click()
  await page.keyboard.type('hunter2')
  await site.publish('1.1.0')
  await expect(notice(page)).toHaveText('Neue Version.')
  await button(page, 'Neu laden').click()
  await expect(notice(page)).toHaveText('Verloren geht: etwas Getipptes')
  await button(page, 'Trotzdem').click()
  await waitForVersion(page, '1.1.0')
  await expect(notice(page)).toHaveText('Nicht wieder da:')
  await expect(page.getByRole('list', { name: 'Rest' }).getByRole('listitem')).toHaveText(/Alarm\s*an/)
  await button(page, 'Schließen').click()
  await expect(notice(page)).toHaveText('')
})

test('called twice it is still one tab, with one notice, and both have their say', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await page.evaluate(async () => {
    const { staleTab } = await import('/stale-tab/index.js' as string)
    staleTab({ beforeReload: () => localStorage.setItem('ready', 'yes') })
  })
  await type(page, 'Notes', 'Call Lee')
  await updateTo(page, site)
  await expect(field(page, 'Notes')).toHaveValue('Call Lee')
  expect(await page.evaluate(() => localStorage.getItem('ready'))).toBe('yes')
})

test('once stopped it says nothing any more, and can be started again', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await site.publish('1.1.0')
  await expect(notice(page)).toContainText('A new version is ready')
  await page.evaluate(() => (window as any).tab.stop())
  await expect(notice(page)).toHaveText('')
  await page.evaluate(async () => (await import('/stale-tab/index.js' as string)).staleTab())
  await type(page, 'Notes', 'Call Lee')
  await page.getByRole('button', { name: 'Reload' }).click()
  await waitForVersion(page, '1.1.0')
  await expect(field(page, 'Notes')).toHaveValue('Call Lee')
})

test('with `notice: false` there is nothing on the page', async ({ page }) => {
  const site = await openSite(page, FIELD, '{ notice: false }')
  await site.publish('1.1.0')
  await expect(page.locator('stale-tab')).toHaveCount(0)
})

test('long text and many fields stay inside the screen of a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 })
  const many = Array.from({ length: 12 }, (_, i) => `<div contenteditable="true" aria-label="Box ${i}"></div>`).join('')
  const site = await openSite(page, many)
  for (let i = 0; i < 12; i++) await type(page, `Box ${i}`, 'Averylongwordwithoutanyspaces'.repeat(3))
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveCount(12)
  const size = (await box(page).boundingBox())!
  expect(size.x).toBeGreaterThanOrEqual(0)
  expect(size.x + size.width).toBeLessThanOrEqual(320)
  expect(size.y).toBeGreaterThanOrEqual(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
