import { test, type Page } from '@playwright/test'
import { expect, field, openSite, type, updateTo, waitForVersion } from './site.ts'

/** How the tab gets from the old page to the new one. */

const FIELD = '<label>Notes <input name="notes"></label>'
const ORDER = `<form method="post" action="/order"><label>Quantity <input name="qty"></label><button>Order</button></form>`

/** Send the order form the way old-style sites do: the server's answer is the next page. */
async function order(page: Page, button = 'Order') {
  const site = await openSite(page, ORDER)
  site.pages['/order'] = `<h1>Thank you. Your order is number 123.</h1>`
  await type(page, 'Quantity', '3')
  await page.getByRole('button', { name: button }).click()
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible()
  expect(site.sent).toBe(1)
  return site
}

test('a page that answers a sent form is never reloaded by itself, and never sends the form twice', async ({
  page,
}) => {
  await page.clock.install()
  const site = await order(page)
  await site.publish('1.1.0')
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  for (let i = 0; i < 3; i++) {
    await page.clock.runFor(5 * 60_000)
    await page.waitForTimeout(50)
  }
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible()
  expect(await page.evaluate(() => (window as any).tab.getState().running)).toBe('1.0.0')
  await page.evaluate(() => (location.hash = 'details'))
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(page.getByText('Reloading will clear: this page’s answer to the form you sent.')).toBeVisible()
  await page.getByRole('button', { name: 'Reload anyway' }).click()
  await waitForVersion(page, '1.1.0')
  expect(site.sent).toBe(1)
})

test('a form that a script sends counts as well', async ({ page }) => {
  const site = await openSite(
    page,
    `<form method="post" action="/order"><input name="qty"></form><button onclick="document.forms[0].submit()">Send</button>`,
  )
  site.pages['/order'] = '<h1>Thank you.</h1>'
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible()
  await site.publish('1.1.0')
  expect(await page.evaluate(() => (window as any).tab.reload())).toEqual(['this page’s answer to the form you sent'])
})

test('a page the server sent them on to after the form is an ordinary page', async ({ page }) => {
  const site = await openSite(page, ORDER)
  site.redirects['/order'] = '/orders/123'
  site.pages['/orders/123'] = '<h1>Order 123</h1>'
  await page.getByRole('button', { name: 'Order' }).click()
  await expect(page.getByRole('heading', { name: 'Order 123' })).toBeVisible()
  await updateTo(page, site)
  await expect(page.getByRole('heading', { name: 'Order 123' })).toBeVisible()
  expect(site.sent).toBe(1)
})

test('so is one whose forms are sent by script', async ({ page }) => {
  const site = await openSite(
    page,
    `<form method="post" onsubmit="event.preventDefault(); this.replaceWith('Saved')"><button>Save</button></form><a href="/next">Next</a>`,
  )
  site.pages['/next'] = '<h1>Next</h1>'
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Next' })).toBeVisible()
  await updateTo(page, site)
})

for (const [what, hash] of Object.entries({
  'an ordinary address': '',
  'an empty #': '#',
  'a #route': '#/orders/12',
})) {
  test(`a page the browser may keep for ten minutes is asked for afresh (${what})`, async ({ page }) => {
    const site = await openSite(page, FIELD)
    site.cache = 'max-age=600'
    await page.goto(site.home + hash)
    await page.reload()
    await page.waitForFunction(() => (window as any).tab)
    await type(page, 'Notes', 'Call Lee')
    await updateTo(page, site)
    await expect(field(page, 'Notes')).toHaveValue('Call Lee')
    expect(page.url()).toBe(site.home + hash)
  })
}

for (const status of [502, 'offline'] as const) {
  test(`Reload while the site is away (${status}) keeps the page and says so`, async ({ page }) => {
    const site = await openSite(page, FIELD)
    await type(page, 'Notes', 'Call Lee')
    await site.publish('1.1.0')
    site.status = status
    await page.getByRole('button', { name: 'Reload' }).click()
    await expect(page.getByText('The site isn’t answering. Try again in a moment.')).toBeVisible()
    await expect(field(page, 'Notes')).toHaveValue('Call Lee')
    site.status = 200
    await page.getByRole('button', { name: 'Reload' }).click()
    await waitForVersion(page, '1.1.0')
    await expect(field(page, 'Notes')).toHaveValue('Call Lee')
  })
}

test('Reload on a page that is gone in the new version goes there anyway', async ({ page }) => {
  const site = await openSite(page, FIELD)
  site.status = 404
  site.body = '<h1>Not found</h1>'
  await updateTo(page, site)
  await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible()
})
