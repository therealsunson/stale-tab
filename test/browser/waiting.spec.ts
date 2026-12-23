import { test, type Page } from '@playwright/test'
import { expect, field, leftOver, openSite, stored, type, updateTo, waitForVersion } from './site.ts'

/** What was typed waits, in this tab, until the person is back where they typed it, or has seen it and closed the list. */

const FIELD = '<label>Notes <input name="notes"></label>'
const SIGN_IN = '<h1>Sign in</h1><a href="/customers/5">Go on</a>'

test('signed out by the server: the text is shown there, and goes back in after signing in', async ({ page }) => {
  const site = await openSite(page, FIELD)
  site.pages['/sign-in'] = SIGN_IN
  await type(page, 'Notes', 'Call Lee')
  site.redirects['/customers/5'] = '/sign-in'
  await updateTo(page, site)
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect(leftOver(page)).toHaveText([/Notes.*Call Lee/])
  delete site.redirects['/customers/5']
  await page.getByRole('link', { name: 'Go on' }).click()
  await expect(field(page, 'Notes')).toHaveValue('Call Lee')
  await expect(leftOver(page)).toHaveCount(0)
  expect(await stored(page)).not.toContain('Call Lee')
})

test('with an owner, the sign-in page says nothing, and even a second release loses nothing', async ({ page }) => {
  const site = await openSite(page, FIELD, `{ owner: () => (location.pathname === '/sign-in' ? null : 'lee') }`)
  site.pages['/sign-in'] = SIGN_IN
  await type(page, 'Notes', 'Call Dana')
  site.redirects['/customers/5'] = '/sign-in'
  await updateTo(page, site, '1.1.0')
  await updateTo(page, site, '1.2.0')
  await page.waitForTimeout(2800)
  await expect(page.getByText('Call Dana')).toHaveCount(0)
  delete site.redirects['/customers/5']
  await page.getByRole('link', { name: 'Go on' }).click()
  await expect(field(page, 'Notes')).toHaveValue('Call Dana')
})

test('a page that has moved to another address shows the text instead of dropping it', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await type(page, 'Notes', 'Call Lee')
  site.body = `<script>history.replaceState(null, '', '/accounts/5')</script>${FIELD}`
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText([/Notes.*Call Lee/])
  await expect(field(page, 'Notes')).toHaveValue('')
})

test('what was not put back stays listed, through links and releases, until the person closes it', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await type(page, 'Notes', 'Call Lee')
  site.body = '<label>Remarks <input name="remarks"></label> <a href="/customers">All customers</a>'
  site.pages['/customers'] = '<h1>Customers</h1>'
  await updateTo(page, site, '1.1.0')
  await expect(leftOver(page)).toHaveText([/Notes.*Call Lee/])
  await page.evaluate(() => (window as any).tab.reload())
  await waitForVersion(page, '1.1.0')
  await expect(leftOver(page)).toHaveText([/Notes.*Call Lee/])
  await page.getByRole('link', { name: 'All customers' }).click()
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible()
  await expect(leftOver(page)).toHaveText([/Notes.*Call Lee/])
  await page.getByRole('button', { name: 'Close' }).click()
  await page.goto(site.home)
  await page.waitForTimeout(2800)
  await expect(leftOver(page)).toHaveCount(0)
  expect(await stored(page)).not.toContain('Call Lee')
})

test('text still waiting for its record when the page reloads again is not dropped', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await type(page, 'Notes', 'Call Lee')
  site.body = '<p>Loading</p>'
  await updateTo(page, site, '1.1.0')
  site.body = FIELD
  await page.evaluate(() => (window as any).tab.reload())
  await expect(field(page, 'Notes')).toHaveValue('Call Lee')
})

/** Do something that makes the browser ask "Leave site?", and answer it. */
async function answer(page: Page, how: 'accept' | 'dismiss', act: () => Promise<void>) {
  const asked = page.waitForEvent('dialog')
  const done = act()
  await (await asked)[how]()
  await done
}

const GUARD = `${FIELD}<script>addEventListener('beforeunload', (event) => { if (document.querySelector('input').value) event.preventDefault() })</script>`

test('"Leave site?": staying keeps everything, and Reload works the next time', async ({ page }) => {
  await page.clock.install()
  const site = await openSite(page, GUARD)
  await type(page, 'Notes', 'Call Lee')
  await page.clock.runFor(1000)
  await site.publish('1.1.0')
  await answer(page, 'dismiss', () => page.getByRole('button', { name: 'Reload' }).click())
  await page.clock.runFor(11_000)
  await expect(field(page, 'Notes')).toHaveValue('Call Lee')
  await answer(page, 'accept', () => page.getByRole('button', { name: 'Reload' }).click())
  await waitForVersion(page, '1.1.0')
  await page.clock.runFor(1000)
  await expect(field(page, 'Notes')).toHaveValue('Call Lee')
})

test('"Leave site?": who stays, and later leaves by a link, leaves nothing behind', async ({ page }) => {
  await page.clock.install()
  const site = await openSite(page, `${GUARD}<a href="/customers">All customers</a>`)
  site.pages['/customers'] = '<h1>Customers</h1>'
  await type(page, 'Notes', 'Call Lee')
  await page.clock.runFor(1000)
  await site.publish('1.1.0')
  await answer(page, 'dismiss', () => page.getByRole('button', { name: 'Reload' }).click())
  await page.clock.runFor(1000)
  await answer(page, 'accept', () => page.getByRole('link', { name: 'All customers' }).click())
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible()
  expect(await stored(page)).not.toContain('Call Lee')
})
