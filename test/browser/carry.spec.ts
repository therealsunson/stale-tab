import { test } from '@playwright/test'
import { expect, field, leftOver, notice, openSite, stored, type, updateTo } from './site.ts'

const FORM = `
  <form>
    <label>Name <input name="name" value="Dana Reyes"></label>
    <label>Notes <textarea name="notes"></textarea></label>
    <label>Color <select name="color"><option>Red</option><option>Green</option></select></label>
    <label><input type="checkbox" name="subscribe"> Subscribe</label>
    <label><input type="radio" name="delivery" value="pickup" checked> Pickup</label>
    <label><input type="radio" name="delivery" value="courier"> Courier</label>
    <label>Due <input type="date" name="due"></label>
  </form>`

test('everything in an ordinary form comes back after Reload', async ({ page }) => {
  const site = await openSite(page, FORM)
  await type(page, 'Name', 'Dana R. Reyes')
  await type(page, 'Notes', 'Call before 3 pm,\nask for Lee')
  await page.getByRole('combobox', { name: 'Color' }).focus()
  await page.keyboard.type('Green')
  await page.getByLabel('Subscribe', { exact: true }).click()
  await page.getByLabel('Courier', { exact: true }).click()
  await page.getByLabel('Due', { exact: true }).focus()
  await page.keyboard.type('01152027')
  await updateTo(page, site)
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Dana R. Reyes')
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Call before 3 pm,\nask for Lee')
  await expect(page.getByRole('combobox', { name: 'Color' })).toHaveValue('Green')
  await expect(page.getByLabel('Subscribe', { exact: true })).toBeChecked()
  await expect(page.getByLabel('Courier', { exact: true })).toBeChecked()
  await expect(page.getByLabel('Due', { exact: true })).toHaveValue('2027-01-15')
  await page.waitForFunction(() => (window as any).tab.getState().after)
  expect(await page.evaluate(() => (window as any).tab.getState().after)).toEqual({
    from: '1.0.0',
    kept: ['Name', 'Notes', 'Color', 'Subscribe', 'Courier', 'Due'],
    left: [],
  })
  await expect(leftOver(page)).toHaveCount(0)
})

test('a field someone else changed meanwhile keeps their change, and the typed text is shown', async ({ page }) => {
  const site = await openSite(page, '<label>Phone <input name="phone" value="555-0100"></label>')
  await type(page, 'Phone', '555-0199')
  site.body = '<label>Phone <input name="phone" value="555-0142"></label>'
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Phone.*555-0199/)
  await expect(page.getByLabel('Phone', { exact: true })).toHaveValue('555-0142')
})

const LATE = (ms: number) => `
  <label>Phone <input name="phone"></label>
  <script>setTimeout(async () => { document.querySelector('input').value = (await (await fetch('/record.json')).json()).phone }, ${ms})</script>`

test('a field that is empty until its record loads still gets its text', async ({ page }) => {
  const site = await openSite(page, LATE(50))
  site.record = { phone: '555-0100' }
  await page.reload()
  await expect(page.getByLabel('Phone', { exact: true })).toHaveValue('555-0100')
  await type(page, 'Phone', '555-0199')
  site.body = LATE(900)
  await updateTo(page, site)
  await page.waitForTimeout(500)
  await expect(page.getByLabel('Phone', { exact: true })).toHaveValue('')
  await expect(page.getByLabel('Phone', { exact: true })).toHaveValue('555-0199')
})

test('text put back early survives the page setting up the same record again', async ({ page }) => {
  const site = await openSite(page, '<label>Notes <input name="notes"></label>')
  await type(page, 'Notes', 'Call Lee')
  site.body = `<label>Notes <input name="notes"></label><script>setTimeout(() => { document.querySelector('input').value = '' }, 700)</script>`
  await updateTo(page, site)
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Call Lee')
  await page.waitForTimeout(1000)
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Call Lee')
})

test('a page that will not have it is not fought over', async ({ page }) => {
  const site = await openSite(page, '<label>Notes <input name="notes"></label>')
  await type(page, 'Notes', 'Call Lee')
  site.body = `<label>Notes <input name="notes" oninput="window.asked = (window.asked ?? 0) + 1; this.value = ''"></label>`
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Notes.*Call Lee/)
  expect(await page.evaluate(() => (window as any).asked)).toBeLessThanOrEqual(3)
})

test('it never guesses between two fields with the same name', async ({ page }) => {
  const rows = '<li><label>Quantity <input value="1"></label></li><li><label>Quantity <input value="1"></label></li>'
  const site = await openSite(page, `<ul>${rows}</ul>`)
  await page.getByLabel('Quantity', { exact: true }).nth(1).click()
  await page.keyboard.type('2')
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Quantity.*12/)
  await expect(page.getByLabel('Quantity', { exact: true }).nth(0)).toHaveValue('1')
  await expect(page.getByLabel('Quantity', { exact: true }).nth(1)).toHaveValue('1')
})

test('nor when only one of the two is left after the update', async ({ page }) => {
  const row = '<li><label>Quantity <input value="1"></label></li>'
  const site = await openSite(page, `<ul>${row}${row}</ul>`)
  await field(page, 'Quantity').nth(1).click()
  await page.keyboard.type('2')
  site.body = `<ul>${row}</ul>`
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Quantity.*12/)
  await expect(field(page, 'Quantity')).toHaveValue('1')
})

test('a row of a list is not filled by its number', async ({ page }) => {
  const site = await openSite(page, '<label>Quantity <input name="items.0.qty" value="1"></label>')
  await type(page, 'Quantity', '12')
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Quantity.*12/)
  await expect(page.getByLabel('Quantity', { exact: true })).toHaveValue('1')
})

const COMMENT = `
  <button onclick="this.insertAdjacentHTML('afterend', '<label>Comment <textarea></textarea></label>')">Add comment</button>`

for (const pause of [0, 400]) {
  test(`a box that only appeared after a click is shown, never filled in for you (after ${pause} ms)`, async ({
    page,
  }) => {
    const site = await openSite(page, COMMENT)
    await page.getByRole('button', { name: 'Add comment' }).click()
    await page.waitForTimeout(pause)
    await type(page, 'Comment', 'Looks good to me')
    // Even if the new version opens with the box already there.
    site.body = COMMENT + '<label>Comment <textarea></textarea></label>'
    await updateTo(page, site)
    await expect(leftOver(page)).toHaveText(/Comment.*Looks good to me/)
    await expect(field(page, 'Comment')).toHaveValue('')
  })
}

test('nor when the click comes after the update', async ({ page }) => {
  const site = await openSite(page, COMMENT + '<label>Comment <textarea></textarea></label>')
  await type(page, 'Comment', 'Looks good to me')
  site.body = COMMENT
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Comment.*Looks good to me/)
  await page.getByRole('button', { name: 'Add comment' }).click()
  await page.waitForTimeout(400)
  await expect(field(page, 'Comment')).toHaveValue('')
})

test('the text of a rich text editor is shown', async ({ page }) => {
  const site = await openSite(
    page,
    '<div contenteditable="true" aria-label="Body" role="textbox"><p>Dear Lee,</p></div>',
  )
  await page.getByLabel('Body', { exact: true }).click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.type(' thanks')
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Body.*Dear Lee, thanks/)
})

const COPYING: [where: string, host: string, allowed: boolean][] = [
  ['without https', 'site.test', false],
  ['with https', 'localhost', true],
  ['with https, where the browser says no', 'localhost', false],
]
for (const [where, host, allowed] of COPYING) {
  test(`shown text can be copied ${where}, and leaves the list once it is in its box`, async ({ page, context }) => {
    if (allowed) await context.grantPermissions(['clipboard-write'])
    const site = await openSite(page, COMMENT, '{}', host)
    expect(await page.evaluate(() => 'clipboard' in navigator)).toBe(host === 'localhost')
    await page.getByRole('button', { name: 'Add comment' }).click()
    await type(page, 'Comment', 'Looks good')
    await updateTo(page, site)
    await page.getByRole('button', { name: 'Copy Comment' }).click()
    await expect(page.getByRole('button', { name: /Copied/ })).toBeVisible()
    await page.getByRole('button', { name: 'Add comment' }).click()
    await field(page, 'Comment').focus()
    await page.keyboard.press('ControlOrMeta+V')
    await expect(field(page, 'Comment')).toHaveValue('Looks good')
    await expect(leftOver(page)).toHaveCount(0)
  })
}

test('a password is never stored, and Reload asks first', async ({ page }) => {
  const site = await openSite(
    page,
    `<label>Password <input type="password" name="pw"></label><button onclick="document.querySelector('input').type='text'">Show</button>`,
  )
  await type(page, 'Password', 'hunter2-secret')
  await page.getByRole('button', { name: 'Show' }).click()
  await page.getByLabel('Password', { exact: true }).focus()
  await page.keyboard.type('!')
  await site.publish('1.1.0')
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(notice(page)).toContainText('Password')
  expect(await stored(page)).not.toContain('hunter2')
  expect(await page.evaluate(() => (window as any).tab.getState().running)).toBe('1.0.0')
  await page.evaluate(() =>
    addEventListener('pagehide', () => localStorage.setItem('seen', JSON.stringify({ ...sessionStorage }))),
  )
  await page.getByRole('button', { name: 'Reload anyway' }).click()
  await page.waitForFunction(() => (window as any).tab?.getState().running === '1.1.0')
  expect(await page.evaluate(() => localStorage.getItem('seen'))).not.toContain('hunter2')
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('')
})

for (const field of [
  'name="card" autocomplete="cc-number"',
  'name="code" autocomplete="one-time-code"',
  'name="cvv"',
  'id="ssn"',
]) {
  test(`never stored: <input ${field}>`, async ({ page }) => {
    const site = await openSite(page, `<label>Field <input ${field}></label>`)
    await type(page, 'Field', '4111-1111')
    await site.publish('1.1.0')
    expect(await page.evaluate(() => (window as any).tab.reload())).toEqual(['Field'])
    expect(await stored(page)).not.toContain('4111')
  })
}

test('a chosen file is asked about by name', async ({ page }) => {
  const site = await openSite(page, '<label>Photo <input type="file"></label>')
  await page
    .getByLabel('Photo', { exact: true })
    .setInputFiles({ name: 'drive.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') })
  await site.publish('1.1.0')
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(notice(page)).toContainText('Photo')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: 'Reload', exact: true })).toBeVisible()
})

test('a field marked data-stale-tab="off" is left alone', async ({ page }) => {
  const site = await openSite(page, '<div data-stale-tab="off"><label>Scratch <input name="scratch"></label></div>')
  await type(page, 'Scratch', 'nothing to see')
  await updateTo(page, site)
  await page.waitForFunction(() => (window as any).tab.getState().after)
  await expect(page.getByLabel('Scratch', { exact: true })).toHaveValue('')
  await expect(leftOver(page)).toHaveCount(0)
})

test('a tick outside a form is not pressed again; it is shown when it did not stick', async ({ page }) => {
  const site = await openSite(page, '<label><input type="checkbox" name="alarm"> Alarm</label>')
  await page.getByLabel('Alarm', { exact: true }).click()
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Alarm.*on/)
  await expect(page.getByLabel('Alarm', { exact: true })).not.toBeChecked()
})

test('after signing in again, the text is waiting where it was typed', async ({ page }) => {
  const field = '<label>Notes <input name="notes"></label>'
  const site = await openSite(page, field)
  await type(page, 'Notes', 'For customer 5')
  site.body = `<script>history.replaceState(null, '', '/sign-in')</script><main>${field}</main>`
  await updateTo(page, site)
  await page.waitForTimeout(700)
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('')
  await expect(leftOver(page)).toHaveCount(0)
  await page.evaluate(() => {
    history.pushState(null, '', '/customers/5')
    document.querySelector('main')!.innerHTML = '<label>Notes <input name="notes"></label>'
  })
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('For customer 5')
})

test('text that came back is carried by the next update as well', async ({ page }) => {
  const site = await openSite(page, '<label>Notes <input name="notes"></label>')
  await type(page, 'Notes', 'Call Lee')
  await updateTo(page, site, '1.1.0')
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Call Lee')
  await updateTo(page, site, '1.2.0')
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Call Lee')
})

test('the text is used once: refreshing again starts clean', async ({ page }) => {
  const site = await openSite(page, '<label>Notes <input name="notes"></label>')
  await type(page, 'Notes', 'Call Lee')
  await updateTo(page, site)
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Call Lee')
  expect(await stored(page)).not.toContain('Call Lee')
  await page.reload()
  await page.waitForTimeout(400)
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('')
})

test('what is typed while a slow server answers the reload is kept too', async ({ page }) => {
  const site = await openSite(page, '<label>Notes <input name="notes"></label>')
  await type(page, 'Notes', 'Call')
  site.pageDelay = 1200
  await site.publish('1.1.0')
  await page.evaluate(() => {
    ;(window as any).tab.reload()
  })
  await page.keyboard.type(' Lee back')
  await page.waitForFunction(() => (window as any).tab?.getState().running === '1.1.0')
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Call Lee back')
})

test('someone else signing in sees none of it', async ({ page }) => {
  const body = (who: string) => `<script>window.who = ${who}</script><label>Notes <input name="notes"></label>`
  const site = await openSite(page, body(`'dana'`), '{ owner: () => window.who }')
  await type(page, 'Notes', 'Private to Dana')
  site.body = body('undefined')
  await updateTo(page, site)
  await page.waitForTimeout(300)
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('')
  await page.evaluate(() => ((window as any).who = 'lee'))
  await page.waitForTimeout(3200)
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('')
  await expect(page.getByText('Private to Dana')).toHaveCount(0)
})

test('the scroll position, a scrolled box and the caret come back', async ({ page }) => {
  const lines = Array.from({ length: 80 }, (_, i) => `<p>Line ${i}</p>`).join('')
  const site = await openSite(
    page,
    `<div id="log" style="height:120px;overflow:auto">${lines}</div>${lines}<label>Notes <textarea name="notes"></textarea></label>${lines}`,
  )
  await page.evaluate(() => (document.getElementById('log')!.scrollTop = 700))
  await type(page, 'Notes', 'Call Lee today')
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
  const y = await page.evaluate(() => scrollY)
  expect(y).toBeGreaterThan(500)
  await site.publish('1.1.0')
  await page.evaluate(() => {
    ;(window as any).tab.reload()
  })
  await page.waitForFunction(() => (window as any).tab?.getState().running === '1.1.0')
  await expect(page.getByLabel('Notes', { exact: true })).toBeFocused()
  await page.keyboard.type('back ')
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('Call Lee back today')
  expect(await page.evaluate(() => document.getElementById('log')!.scrollTop)).toBe(700)
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(3)
})

test('the page does not jump once the person is reading on', async ({ page }) => {
  const site = await openSite(
    page,
    `<h1>Log</h1><script>
       setTimeout(() => { document.body.append(...Array.from({ length: 200 }, (_, i) => Object.assign(document.createElement('p'), { textContent: 'Line ' + i }))) }, 600)
     </script>`,
  )
  await page.getByText('Line 199').scrollIntoViewIfNeeded()
  await updateTo(page, site)
  await page.getByRole('heading').click()
  await expect(page.getByText('Line 199')).toBeAttached()
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('names made up by code are no row numbers, and an autofill trick is no password', async ({ page }) => {
  const site = await openSite(
    page,
    `<form><label><input type="radio" name="kit-_r_13_" value="a" checked> Pickup</label>
     <label><input type="radio" name="kit-_r_13_" value="b"> Courier</label>
     <label>City <input name="city" autocomplete="new-password"></label></form>`,
  )
  await field(page, 'Courier').click()
  await type(page, 'City', 'Boston')
  await updateTo(page, site)
  await expect(field(page, 'Courier')).toBeChecked()
  await expect(field(page, 'City')).toHaveValue('Boston')
})
