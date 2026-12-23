import { test } from '@playwright/test'
import { expect, field, leftOver, openSite, type, updateTo } from './site.ts'

// How UI kits build their controls, boiled down to what matters here. `bench/` runs the real ones.

/** A slider made of a `<div>`: it follows the mouse, and `moved` runs on every step. */
const slider = (thumb: string, moved = '') => `
  <div id="slider" style="width: 200px; background: #ccc">${thumb}</div>
  <script>
    const thumb = document.querySelector('#slider > *')
    thumb.style.cssText = 'width: 20px; height: 20px; background: #06c; position: relative'
    thumb.onpointerdown = (event) => {
      const from = event.clientX
      onpointermove = (event) => {
        const now = 3 + Math.round((event.clientX - from) / 20)
        const range = thumb.querySelector('input')
        if (range) range.value = now
        else thumb.setAttribute('aria-valuenow', now)
        ${moved}
      }
      onpointerup = () => { onpointermove = null }
    }
  </script>`
const THUMB = '<div role="slider" aria-label="Priority" tabindex="0" aria-valuemax="10" aria-valuenow="3"></div>'
/** Its thumb only holds the real control, which nobody can see or press. */
const WRAPPED = `<div><input type="range" aria-label="Priority" max="10" value="3" style="opacity: 0; pointer-events: none; width: 1px"></div>`

async function drag(page: import('@playwright/test').Page, pause = 0) {
  const box = (await page.locator('#slider > *').boundingBox())!
  await page.mouse.move(box.x + 10, box.y + 10)
  await page.mouse.down()
  await page.waitForTimeout(pause)
  await page.mouse.move(box.x + 90, box.y + 10, { steps: 4 })
  await page.waitForTimeout(pause)
  // Hands drift off a slider while they drag it.
  if (pause > 0) await page.mouse.move(box.x + 90, box.y + 200)
  await page.mouse.up()
}

for (const [how, thumb] of [
  ['is the control', THUMB],
  ['holds the control', WRAPPED],
]) {
  test(`a slider dragged right after typing elsewhere is theirs too (its thumb ${how})`, async ({ page }) => {
    const site = await openSite(page, `<label>City <input></label>${slider(thumb!)}`)
    await type(page, 'City', 'Boston')
    await drag(page)
    await updateTo(page, site)
    await expect(leftOver(page)).toHaveText(/Priority.*7/)
    await expect(field(page, 'City')).toHaveValue('Boston')
  })
}

test('a slow drag is theirs to the end, and what it takes along is not', async ({ page }) => {
  const boxes = '<label>Share <input id="share" readonly value="30%"></label>'
  const site = await openSite(page, boxes + slider(THUMB, "share.value = now + '0%'"))
  await drag(page, 400)
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText([/Priority.*7/])
})

test('the same when the thumb only holds the control', async ({ page }) => {
  const boxes = '<label>Share <input id="share" readonly value="30%"></label>'
  const site = await openSite(page, boxes + slider(WRAPPED, "share.value = now + '0%'"))
  await drag(page)
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText([/Priority.*7/])
})

test('also when the box they came from tidies up what they typed', async ({ page }) => {
  const boxes = `
    <label>Quantity <input onblur="this.value = Number(this.value).toFixed(2)"></label>
    <label>Priority <input id="priority" readonly value="3"></label>`
  const site = await openSite(page, boxes + slider('<div role="img"></div>', 'priority.value = now'))
  await type(page, 'Quantity', '12')
  await drag(page)
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Priority.*7/)
})

test('a widget that takes a moment to change is theirs too', async ({ page }) => {
  const stars = [1, 2, 3].map(
    (n) => `<b onclick="setTimeout(() => stars.setAttribute('aria-valuenow', ${n}), 90)">★</b>`,
  )
  const site = await openSite(
    page,
    `<div id="stars" role="slider" aria-label="Rating" aria-valuenow="0"></div> ${stars.join(' ')}`,
  )
  await page.getByText('★').nth(2).click()
  await page.waitForTimeout(400)
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Rating.*3/)
})

test('a date picked twice from a calendar is the second one', async ({ page }) => {
  const days = [10, 15].map((day) => `<button type="button" onclick="due.value = '2027-01-${day}'">${day}</button>`)
  const site = await openSite(page, `<form><label>Due <input id="due"></label> ${days.join(' ')}</form>`)
  await page.getByRole('button', { name: '10' }).click()
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: '15' }).click()
  await updateTo(page, site)
  await expect(field(page, 'Due')).toHaveValue('2027-01-15')
})

test('the boxes a widget keeps for itself, which nobody sees, say nothing about the page', async ({ page }) => {
  const site = await openSite(
    page,
    `<form>
      <label>Name <input name="name" value="Dana Reyes"></label>
      ${slider(THUMB, `priority.value = now; due.value = '2027-01-15'`)}
      <input id="priority" name="priority" value="3" style="display: none">
      <input id="due" name="due" hidden>
      <label><input type="checkbox" name="rush"> Rush</label>
    </form>`,
  )
  await drag(page)
  await field(page, 'Rush').click()
  await updateTo(page, site)
  await expect(field(page, 'Rush')).toBeChecked()
  await expect(leftOver(page)).toHaveText(/Priority.*7/)
})

test('a tick box with a hidden copy is ticked, and the copy is left to it', async ({ page }) => {
  const site = await openSite(
    page,
    `<form>
      <button type="button" role="checkbox" aria-checked="false" aria-label="Subscribe" onclick="
        const on = this.getAttribute('aria-checked') === 'false'
        this.setAttribute('aria-checked', on)
        setTimeout(() => { copy.checked = on }, 20)">✓</button>
      <input id="copy" type="checkbox" name="subscribe" aria-hidden="true" tabindex="-1" style="opacity: 0">
    </form>`,
  )
  await page.getByRole('checkbox', { name: 'Subscribe' }).click()
  await updateTo(page, site)
  await expect(page.getByRole('checkbox', { name: 'Subscribe' })).toBeChecked()
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => [...new FormData(document.querySelector('form')!)])).toEqual([['subscribe', 'on']])
})

const RADIOS = `
  <label><input type="radio" name="how" value="1" checked> Pickup</label>
  <label><input type="radio" name="how" value="2"> Courier</label>`
for (const group of [
  `<fieldset><legend>Delivery</legend>${RADIOS}</fieldset>`,
  `<div role="radiogroup" aria-label="Delivery">${RADIOS}</div>`,
  `<label for="g">Delivery</label><div role="radiogroup" id="g">${RADIOS}</div>`,
]) {
  test(`a radio button is listed as its group and its choice: ${group.slice(0, 40)}`, async ({ page }) => {
    const site = await openSite(page, group)
    await field(page, 'Courier').click()
    await updateTo(page, site)
    await expect(leftOver(page)).toHaveText(/Delivery\s*Courier/)
  })
}

test('names a kit makes up anew each time, even without a digit in them, are no names', async ({ page }) => {
  const form = (name: string) => `<form>${RADIOS.replaceAll('"how"', `"mantine-${name}"`)}</form>`
  const site = await openSite(page, form('cyxjuqtwv'))
  await field(page, 'Courier').click()
  site.body = form('bkqpzrhdm')
  await updateTo(page, site)
  await expect(field(page, 'Courier')).toBeChecked()
})

/** A drop-down with a real one hidden beside it, as Radix builds it: neither has a box of its own. */
const dropDown = (customer: string) => `
  <form>
    <h2>${customer}</h2>
    <label for="trigger">Color</label>
    <button type="button" role="combobox" id="trigger" onclick="menu.hidden = false">Red</button>
    <select name="color" aria-hidden="true" tabindex="-1" style="opacity: 0"
      onchange="trigger.textContent = this.value"><option>Red</option><option>Green</option></select>
    <div id="menu" role="listbox" hidden style="position: absolute">
      <div role="option" onclick="
        trigger.textContent = document.querySelector('select').value = 'Green'
        menu.hidden = true">Green</div>
    </div>
    <label><input type="checkbox" name="rush"> Rush</label>
    <label><input type="checkbox" name="gift"> Gift</label>
  </form>`

async function pickGreen(page: import('@playwright/test').Page) {
  await field(page, 'Color').click()
  await page.getByRole('option', { name: 'Green' }).click()
}

test('a drop-down goes back through its hidden field, and its neighbors still go back', async ({ page }) => {
  const site = await openSite(page, dropDown('Dana Reyes'))
  await field(page, 'Rush').click()
  await pickGreen(page)
  await updateTo(page, site)
  await expect(field(page, 'Color')).toHaveText('Green')
  await expect(field(page, 'Rush')).toBeChecked()
  // Nor do they get in each other's way at the next update.
  await field(page, 'Gift').click()
  await updateTo(page, site, '1.2.0')
  await expect(field(page, 'Color')).toHaveText('Green')
  await expect(field(page, 'Rush')).toBeChecked()
  await expect(field(page, 'Gift')).toBeChecked()
  await page.waitForFunction(() => (window as any).tab.getState().after)
  expect(await page.evaluate(() => (window as any).tab.getState().after.kept)).toEqual(['Color', 'Rush', 'Gift'])
})

test('the hidden field of a drop-down is not filled in for another customer', async ({ page }) => {
  const site = await openSite(page, dropDown('Dana Reyes'))
  await pickGreen(page)
  site.body = dropDown('Sam Okafor')
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText(/Color.*Green/)
  await expect(field(page, 'Color')).toHaveText('Red')
})

test('pressing the label of a hidden tick box is ticking the widget beside it', async ({ page }) => {
  const site = await openSite(
    page,
    `<form><label>
      <span role="checkbox" tabindex="0" aria-checked="false" aria-label="Subscribe">✓</span>
      <input type="checkbox" name="subscribe" aria-hidden="true" tabindex="-1" style="opacity: 0"
        onchange="this.previousElementSibling.setAttribute('aria-checked', this.checked)">
      <i>Subscribe</i>
    </label></form>
    <script>document.querySelector('span').onclick = (event) => { event.preventDefault(); document.querySelector('input').click() }</script>`,
  )
  await page.locator('i').click()
  await updateTo(page, site)
  await expect(page.getByRole('checkbox', { name: 'Subscribe' })).toBeChecked()
})

test('a radio button chosen by pressing a picture beside it goes back once', async ({ page }) => {
  const choice = (name: string, on: boolean) => `
    <i onclick="pick('${name}')">picture of ${name}</i>
    <span role="radio" tabindex="0" aria-checked="${on}" aria-label="${name}" onclick="pick('${name}')">o</span>`
  const site = await openSite(
    page,
    `<form><div role="radiogroup" aria-label="Delivery">${choice('Pickup', true)} ${choice('Courier', false)}</div></form>
     <script>
       const pick = (name) => {
         for (const el of document.querySelectorAll('[role=radio]')) el.setAttribute('aria-checked', el.ariaLabel === name)
       }
     </script>`,
  )
  await page.getByText('picture of Courier').click()
  await page.waitForTimeout(300)
  await updateTo(page, site)
  await expect(page.getByRole('radio', { name: 'Courier' })).toBeChecked()
  await page.waitForFunction(() => (window as any).tab.getState().after)
  expect(await page.evaluate(() => (window as any).tab.getState().after)).toMatchObject({
    kept: ['Delivery'],
    left: [],
  })
})

/** Number boxes of UI kits: one only listens once it has been entered, the other only takes what was typed when it is left. */
const NUMBER_BOXES: [what: string, code: string][] = [
  [
    'only listens once it has been entered',
    `let isIn = false
     box.addEventListener('focusin', () => { isIn = true })
     box.addEventListener('focusout', () => { isIn = false })
     box.addEventListener('input', () => { if (isIn) held.value = box.value; else box.value = held.value })`,
  ],
  ['only takes what was typed when it is left', `box.addEventListener('blur', () => { held.value = box.value })`],
  [
    'does so in the way React hears about it',
    `document.addEventListener('focusout', () => { held.value = box.value })`,
  ],
]
for (const [what, code] of NUMBER_BOXES) {
  test(`a number box that ${what}`, async ({ page }) => {
    const site = await openSite(
      page,
      `<label>Quantity <input id="box" role="spinbutton" value="1"></label> <output id="held">1</output> <button>Next</button>
       <script>${code}</script>`,
    )
    await page.getByRole('spinbutton').click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('12')
    await page.keyboard.press('Tab')
    await expect(page.locator('output')).toHaveText('12')
    await updateTo(page, site)
    await expect(page.getByRole('spinbutton')).toHaveValue('12')
    await expect(page.locator('output')).toHaveText('12')
  })
}

test('a drop-down waits for its choices to load', async ({ page }) => {
  const site = await openSite(
    page,
    `<form><label>Customer <select name="customer"><option value="">Choose…</option></select></label></form>
     <script>
       setTimeout(() => {
         for (const name of ['Dana', 'Lee']) document.querySelector('select').add(new Option(name, name))
       }, 700)
     </script>`,
  )
  await expect(page.getByRole('option', { name: 'Lee' })).toBeAttached()
  await page.getByRole('combobox').focus()
  await page.keyboard.type('Lee')
  await updateTo(page, site)
  await page.waitForTimeout(400)
  await expect(page.getByRole('combobox')).toHaveValue('')
  await expect(page.getByRole('combobox')).toHaveValue('Lee')
  await expect(leftOver(page)).toHaveCount(0)
})
