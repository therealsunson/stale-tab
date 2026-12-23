import { test } from '@playwright/test'
import { expect, field, leftOver, openSite, type, updateTo } from './site.ts'

/** Text may only go back to the thing it was typed for. One address can show many things, and people move on. */

/** A list of customers and one form. The address does not say who is picked, and after a load it is the first one. */
const customers = (pick: string) => `
  <nav><button type="button" onclick="pick(0)">Dana Ash</button> <button type="button" onclick="pick(1)">Lee Birch</button></nav>
  <form>
    <label>Name <input name="name"></label> <label>Phone <input name="phone"></label> <label>Notes <input name="notes"></label>
  </form>
  <script>
    const people = [
      { name: 'Dana Ash', phone: '555-0100', notes: '' },
      { name: 'Lee Birch', phone: '555-0155', notes: '' },
    ]
    const show = (person) => { for (const key in person) document.forms[0][key].value = person[key] }
    const pick = ${pick}
    show(people[0])
  </script>`

const PICKS: [how: string, pick: string][] = [
  ['at once', '(i) => show(people[i])'],
  ['after a moment', '(i) => setTimeout(() => show(people[i]), 300)'],
]
for (const [how, pick] of PICKS) {
  test(`text typed for one customer never lands on another (the page shows them ${how})`, async ({ page }) => {
    const site = await openSite(page, customers(pick))
    await page.getByRole('button', { name: 'Lee Birch' }).click()
    await expect(field(page, 'Name')).toHaveValue('Lee Birch')
    await type(page, 'Notes', 'Owes us money')
    await updateTo(page, site)
    await expect(leftOver(page)).toHaveText([/Notes.*Owes us money/])
    await expect(field(page, 'Name')).toHaveValue('Dana Ash')
    await expect(field(page, 'Phone')).toHaveValue('555-0100')
    await expect(field(page, 'Notes')).toHaveValue('')
  })
}

/** Two customers whose pages are nearly the same. After a load it is Dana's, once her record has arrived. */
const NEARLY_THE_SAME: [what: string, body: string][] = [
  [
    'only the name differs',
    `<main></main>
     <script>
       const main = document.querySelector('main')
       const show = (name) => {
         main.innerHTML = '<h2>' + name + '</h2><p>Customer since 2019</p><p>Net 30</p><label>Notes <input></label>'
       }
       show('Dana Ash')
     </script>`,
  ],
  [
    'most fields hold the same, and the rest is empty until the record arrives',
    `<form><label>Name <input name="name"></label> <label>Phone <input name="phone"></label>
       <label>Country <input name="country" value="US"></label> <label>Terms <input name="terms" value="Net 30"></label>
       <label>Notes <input name="notes"></label></form>
     <script>
       const show = (name) => { const f = document.forms[0]; f.name.value = name; f.phone.value = name + ' phone' }
       setTimeout(() => show('Dana Ash'), 600)
     </script>`,
  ],
  [
    'the same with drop-downs',
    `<form>${['Name', 'Owner', 'Country', 'Terms'].map((label) => `<label for="${label}">${label}</label> <select id="${label}"><option></option></select> `).join('')}
       <label>Notes <input name="notes"></label></form>
     <script>
       const pick = (id, value) => { document.getElementById(id).add(new Option(value, value, true, true)) }
       const show = (name) => { pick('Name', name); pick('Owner', name + "'s owner") }
       pick('Country', 'US')
       pick('Terms', 'Net 30')
       setTimeout(() => show('Dana Ash'), 600)
     </script>`,
  ],
  [
    'a list beside it names everyone, and the heading is empty until the record arrives',
    `<aside>${['Dana Ash', 'Lee Birch', 'Kim', 'Sam', 'Ali', 'Mo', 'Jo'].map((name) => `<p>${name}</p>`).join('')}</aside>
     <main><h2></h2><label>Notes <input></label></main>
     <script>
       const show = (name) => { document.querySelector('h2').textContent = name }
       setTimeout(() => show('Dana Ash'), 600)
     </script>`,
  ],
  [
    'nobody is picked yet, and a list names everyone',
    `<aside>${['Dana Ash', 'Lee Birch', 'Kim', 'Sam', 'Ali', 'Mo', 'Jo'].map((name) => `<p>${name}</p>`).join('')}</aside>
     <main><h2></h2><label>Notes <input></label></main>
     <script>
       const show = (name) => { document.querySelector('aside').remove(); document.querySelector('h2').textContent = name }
     </script>`,
  ],
  [
    'what is nearest says the same about both',
    `<h2></h2><section><p>Net 30</p><label>Notes <input></label></section>
     <script>const show = (name) => { document.querySelector('h2').textContent = name }; show('Dana Ash')</script>`,
  ],
  [
    'the other one is named elsewhere on the page',
    `<main><h2></h2><label>Notes <input></label></main> <footer><p>Opened last:</p> <p>Lee Birch</p></footer>
     <script>const show = (name) => { document.querySelector('h2').textContent = name }; show('Dana Ash')</script>`,
  ],
  [
    'a heading over a long form that is still empty',
    `<h2></h2><form>${['Phone', 'Email', 'Street', 'City', 'State', 'ZIP', 'Country', 'Notes'].map((label) => `<label>${label} <input></label>`).join(' ')}</form>
     <script>const show = (name) => { document.querySelector('h2').textContent = name }; show('Dana Ash')</script>`,
  ],
]
for (const [what, body] of NEARLY_THE_SAME) {
  test(`text typed for one customer never lands on another: ${what}`, async ({ page }) => {
    const button = `<nav><button type="button" onclick="show('Lee Birch')">Next</button></nav>`
    const site = await openSite(page, button + body)
    await page.waitForTimeout(700)
    await page.getByRole('button', { name: 'Next' }).click()
    await type(page, 'Notes', 'Owes us money')
    await updateTo(page, site)
    await expect(leftOver(page)).toHaveText([/Notes.*Owes us money/])
    await expect(field(page, 'Notes')).toHaveValue('')
  })
}

test('looking at another customer is not a change', async ({ page }) => {
  const site = await openSite(page, customers('(i) => show(people[i])'))
  await page.getByRole('button', { name: 'Lee Birch' }).click()
  await updateTo(page, site)
  await page.waitForFunction(() => (window as any).tab.getState().after)
  expect(await page.evaluate(() => (window as any).tab.getState().after)).toMatchObject({ kept: [], left: [] })
  await expect(field(page, 'Name')).toHaveValue('Dana Ash')
})

for (const typed of [['Phone'], ['Name', 'Phone']]) {
  test(`what the next customer holds is not taken for what was typed for this one: ${typed}`, async ({ page }) => {
    const site = await openSite(page, customers('(i) => show(people[i])'))
    for (const label of typed) await type(page, label, 'something else')
    await page.getByRole('button', { name: 'Lee Birch' }).click()
    await expect(field(page, 'Phone')).toHaveValue('555-0155')
    await updateTo(page, site)
    await page.waitForFunction(() => (window as any).tab.getState().after)
    await expect(field(page, 'Name')).toHaveValue('Dana Ash')
    await expect(field(page, 'Phone')).toHaveValue('555-0100')
    await expect(leftOver(page)).toHaveCount(0)
  })
}

/** Two chats and one box to type in. `onSwitch` is what happens to the box when the other chat is opened. */
const chats = (onSwitch: string) => `
  <nav><button type="button" onclick="open_(0)">Dana</button> <button type="button" onclick="open_(1)">Lee</button></nav>
  <main><div id="chat"></div><textarea aria-label="Message"></textarea></main>
  <script>
    const chats = [['Dana', 'Lunch?', 'Sure, noon'], ['Lee', 'Any news on the raise?']]
    const drafts = ['', 'Hi Lee'], box = document.querySelector('textarea')
    let now = 0
    const open_ = (i) => {
      const from = now
      now = i
      chat.innerHTML = chats[i].map((line) => '<p>' + line + '</p>').join('')
      ${onSwitch}
    }
    open_(0)
  </script>`

test('the draft of another chat is not taken for what was typed in this one', async ({ page }) => {
  const site = await openSite(page, chats('drafts[from] = box.value; box.value = drafts[i]'))
  await type(page, 'Message', 'At the gate')
  await page.getByRole('button', { name: 'Lee' }).click()
  await expect(field(page, 'Message')).toHaveValue('Hi Lee')
  await updateTo(page, site)
  await page.waitForFunction(() => (window as any).tab.getState().after)
  await expect(field(page, 'Message')).toHaveValue('')
  await expect(leftOver(page)).toHaveCount(0)
})

test('text that stays in the box while the chat changes belongs to the chat it was typed for', async ({ page }) => {
  const site = await openSite(page, chats(''))
  await type(page, 'Message', 'At the gate')
  await page.getByRole('button', { name: 'Lee' }).click()
  await updateTo(page, site)
  await expect(field(page, 'Message')).toHaveValue('At the gate')
  // And once they type on, to the one that is open now.
  await page.getByRole('button', { name: 'Lee' }).click()
  await field(page, 'Message').click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.type(' in five')
  await updateTo(page, site, '1.2.0')
  await expect(leftOver(page)).toHaveText([/Message.*At the gate in five/])
  await expect(field(page, 'Message')).toHaveValue('')
})

test('what a button fills in is left to the page; what they typed goes back, tidied up as it was', async ({ page }) => {
  const site = await openSite(
    page,
    `<form><label>ZIP <input name="zip"></label> <label>Street <input name="street"></label> <label>City <input name="city"></label>
     <button type="button" onclick="
       const { zip, street, city } = this.form
       zip.value += '-1234'; street.value = '12 Elm St'; city.value = 'Redlands'">Look up</button></form>`,
  )
  await type(page, 'ZIP', '92374')
  await page.getByRole('button', { name: 'Look up' }).click()
  await updateTo(page, site)
  await expect(field(page, 'ZIP')).toHaveValue('92374-1234')
  await expect(field(page, 'Street')).toHaveValue('')
  await page.getByRole('button', { name: 'Look up' }).click()
  await expect(field(page, 'City')).toHaveValue('Redlands')
})

test('a form that the page draws anew while they are in it', async ({ page }) => {
  const site = await openSite(
    page,
    `<h1>Dana Ash</h1><main></main>
     <script>
       const record = { Phone: '555-0100', Notes: '' }
       const main = document.querySelector('main')
       const draw = () => {
         main.innerHTML = Object.keys(record).map((key) => '<label>' + key + ' <input value="' + record[key] + '"></label>').join(' ')
         for (const input of main.querySelectorAll('input'))
           input.onchange = () => { record[input.labels[0].innerText.trim()] = input.value; setTimeout(draw, 300) }
       }
       draw()
     </script>`,
  )
  await type(page, 'Phone', '555-0111')
  await page.keyboard.press('Tab')
  await page.waitForTimeout(600)
  await type(page, 'Notes', 'Call Lee')
  await page.keyboard.press('Tab')
  await page.waitForTimeout(600)
  await updateTo(page, site)
  await expect(field(page, 'Phone')).toHaveValue('555-0111')
  await expect(field(page, 'Notes')).toHaveValue('Call Lee')
})

test('what a script types is the page, not the person', async ({ page }) => {
  const record = (phone: string) => `<label>Phone <input name="phone"></label>
     <script>
       setTimeout(() => {
         const box = document.querySelector('input')
         box.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
         box.value = '${phone}'
         box.dispatchEvent(new InputEvent('input', { bubbles: true }))
       }, 200)
     </script>`
  const site = await openSite(page, record('555-0100'))
  await expect(field(page, 'Phone')).toHaveValue('555-0100')
  site.body = record('555-0142')
  await updateTo(page, site)
  await page.waitForTimeout(2800)
  await expect(field(page, 'Phone')).toHaveValue('555-0142')
  expect(await page.evaluate(() => (window as any).tab.getState().after)).toMatchObject({ kept: [], left: [] })
})

test('a message never lands in another chat', async ({ page }) => {
  const site = await openSite(
    page,
    `<nav><button type="button" onclick="open_(0)">Dana</button> <button type="button" onclick="open_(1)">Lee</button></nav>
     <main><div id="chat"></div><textarea aria-label="Message"></textarea></main>
     <script>
       const chats = [['Dana', 'Lunch?', 'Sure, noon'], ['Lee', 'Any news on the raise?']]
       const open_ = (i) => { document.getElementById('chat').innerHTML = chats[i].map((line) => '<p>' + line + '</p>').join('') }
       open_(0)
     </script>`,
  )
  await page.getByRole('button', { name: 'Lee' }).click()
  await type(page, 'Message', 'Yes, from January')
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText([/Message.*Yes, from January/])
  await expect(field(page, 'Message')).toHaveValue('')
})

test('text does not follow the person to the next customer', async ({ page }) => {
  const site = await openSite(
    page,
    `<label>Notes <input name="notes"></label>
     <button type="button" onclick="history.pushState(null, '', '/customers/6'); document.querySelector('input').value = ''">Next customer</button>`,
  )
  await type(page, 'Notes', 'Only for customer 5')
  await updateTo(page, site)
  await expect(field(page, 'Notes')).toHaveValue('Only for customer 5')
  await page.getByRole('button', { name: 'Next customer' }).click()
  await page.waitForTimeout(700)
  await expect(field(page, 'Notes')).toHaveValue('')
})

/** The same customer before and after a colleague changed the phone number. */
const withPhone = (phone: string, attributes = '', name = 'Lee Birch') =>
  `<h1>${name}</h1><form ${attributes}><label>Name <input name="name" value="${name}"></label>
   <label>Phone <input name="phone" value="${phone}"></label> <label>Notes <input name="notes"></label></form>`

test('when a colleague changed something else meanwhile, the text is only shown: it could be another customer', async ({
  page,
}) => {
  const site = await openSite(page, withPhone('555-0155'))
  await type(page, 'Notes', 'Call Friday')
  site.body = withPhone('555-0199')
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText([/Notes.*Call Friday/])
  await expect(field(page, 'Notes')).toHaveValue('')
})

test('unless the page names the record: then only that counts', async ({ page }) => {
  const named = 'data-stale-tab-record="customer 5"'
  const site = await openSite(page, withPhone('555-0155', named))
  await type(page, 'Phone', '555-0111')
  await type(page, 'Notes', 'Call Friday')
  site.body = withPhone('555-0199', named)
  await updateTo(page, site)
  await expect(field(page, 'Notes')).toHaveValue('Call Friday')
  await expect(field(page, 'Phone')).toHaveValue('555-0199')
  await expect(leftOver(page)).toHaveText([/Phone.*555-0111/])
})

test('another record with everything else the same is another record', async ({ page }) => {
  const site = await openSite(page, withPhone('555-0155', 'data-stale-tab-record="customer 5"'))
  await type(page, 'Notes', 'Call Friday')
  site.body = withPhone('555-0155', 'data-stale-tab-record="customer 6"')
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText([/Notes.*Call Friday/])
  await expect(field(page, 'Notes')).toHaveValue('')
})

test('what the page brought back by itself does not hold up the rest', async ({ page }) => {
  const site = await openSite(page, withPhone('555-0155'))
  await type(page, 'Phone', '555-0111')
  await type(page, 'Notes', 'Call Friday')
  site.body = withPhone('555-0111')
  await updateTo(page, site)
  await expect(field(page, 'Notes')).toHaveValue('Call Friday')
  await expect(field(page, 'Phone')).toHaveValue('555-0111')
})

test('what changes all the time says nothing, however near it is', async ({ page }) => {
  const near = (n: number) => `<main><h2>Dana Ash</h2>
     <p>Last saved 14:0${n}</p> <p>seen ${n} minutes ago</p> <nav>Inbox (${n})</nav> <output>${n} words</output>
     <p role="status">Synced ${n} times</p> <p class="FormError">Pick a date (${n})</p> <button>Files (${n})</button>
     <label>Notes <input name="notes"></label></main>`
  const site = await openSite(page, near(3))
  await type(page, 'Notes', 'Call Friday')
  site.body = near(4)
  await updateTo(page, site)
  await expect(field(page, 'Notes')).toHaveValue('Call Friday')
})

test('what is further away does not matter once enough is known about the record', async ({ page }) => {
  const record = ['Dana Ash', 'Net 30', 'Customer since 2019', 'Main St 12', 'Redlands', 'California']
  const around = (tasks: number) =>
    `<p>${tasks} open tasks</p> <main>${record.map((line) => `<p>${line}</p>`).join('')}
     <label>Notes <input name="notes"></label></main>`
  const site = await openSite(page, around(3))
  await type(page, 'Notes', 'Call Friday')
  site.body = around(4)
  await updateTo(page, site)
  await expect(field(page, 'Notes')).toHaveValue('Call Friday')
})

test('a clock among the fields says nothing', async ({ page }) => {
  const form = (at: string) => `<form><label>Name <input value="Dana"></label> <label>Now <input value="${at}"></label>
     <label>Notes <input name="notes"></label></form>`
  const site = await openSite(page, form('2026-12-22T14:05'))
  await type(page, 'Notes', 'Call Friday')
  site.body = form('2026-12-22T14:06')
  await updateTo(page, site)
  await expect(field(page, 'Notes')).toHaveValue('Call Friday')
})

test('totals that change as you type are no reason not to', async ({ page }) => {
  const site = await openSite(
    page,
    `<form><label>Quantity <input name="qty" value="1"></label> <label>Discount <input name="off" value=""></label>
       <p id="sum"></p> <p id="tax"></p> <label>Total <input name="total" readonly></label></form>
     <script>
       const work = () => {
         const f = document.forms[0], sum = f.qty.value * 10 - f.off.value
         sum_.textContent = 'Sum ' + sum; tax_.textContent = 'Tax ' + sum / 10; f.total.value = sum * 1.1
       }
       const sum_ = document.getElementById('sum'), tax_ = document.getElementById('tax')
       document.forms[0].addEventListener('input', work); work()
     </script>`,
  )
  await type(page, 'Quantity', '5')
  await type(page, 'Discount', '3')
  await updateTo(page, site)
  await expect(field(page, 'Quantity')).toHaveValue('5')
  await expect(field(page, 'Discount')).toHaveValue('3')
  await expect(page.getByText('Sum 47')).toBeVisible()
  await page.waitForTimeout(2600)
  await expect(leftOver(page)).toHaveCount(0)
})

test('a button that ticks several boxes is the person choosing them', async ({ page }) => {
  const box = (name: string) => `<label><input type="checkbox" name="${name}"> ${name}</label>`
  const site = await openSite(
    page,
    `<form>${['Red', 'Green', 'Blue'].map(box).join(' ')}
     <button type="button" onclick="for (const box of document.querySelectorAll('input')) box.checked = true">All</button></form>`,
  )
  await page.getByRole('button', { name: 'All' }).click()
  await updateTo(page, site)
  for (const name of ['Red', 'Green', 'Blue']) await expect(field(page, name)).toBeChecked()
  // Outside a form they are not pressed again, so they are listed.
  site.body = site.body.replaceAll('form>', 'div>')
  await page.reload()
  await page.getByRole('button', { name: 'All' }).click()
  await updateTo(page, site, '1.2.0')
  await expect(leftOver(page)).toHaveText([/Red.*on/, /Green.*on/, /Blue.*on/])
})

for (const [how, wait] of [
  ['one that loads late', 600],
  ['one that loads late, while the person already looks around', 600],
] as const) {
  test(`every field of a record goes back, also in ${how}`, async ({ page }) => {
    const site = await openSite(
      page,
      `<h1>Customer 5</h1><form>
         <label>Notes <input name="notes"></label> <label>Color <select name="color"><option>Red<option>Green</select></label>
         <label>Priority <input name="priority" type="range" max="10" value="3"></label>
         <label><input name="rush" type="checkbox"> Rush</label> <label>Due <input name="due" type="date"></label>
       </form>
       <script>setTimeout(() => { document.forms[0].reset(); window.loaded = true }, ${wait})</script>`,
    )
    await page.waitForFunction(() => (window as any).loaded)
    await type(page, 'Notes', 'Call Friday')
    await page.locator('select').focus()
    await page.keyboard.type('Green')
    await field(page, 'Priority').focus()
    await page.keyboard.press('ArrowRight')
    await field(page, 'Rush').click()
    await updateTo(page, site)
    if (how.includes('looks around')) await page.getByRole('heading').click()
    await page.waitForFunction(() => (window as any).loaded)
    await page.waitForTimeout(300)
    await expect(field(page, 'Notes')).toHaveValue('Call Friday')
    await expect(page.locator('select')).toHaveValue('Green')
    await expect(field(page, 'Priority')).toHaveValue('4')
    await expect(field(page, 'Rush')).toBeChecked()
  })
}

test('what the person sends right after it came back is not filled in again', async ({ page }) => {
  const site = await openSite(
    page,
    `<form onsubmit="setTimeout(() => this.reset(), 200); return false"><label>Comment <input name="comment"></label> <button>Send</button></form>`,
  )
  await type(page, 'Comment', 'Looks good')
  await updateTo(page, site)
  await expect(field(page, 'Comment')).toHaveValue('Looks good')
  await page.waitForTimeout(2700)
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(field(page, 'Comment')).toHaveValue('')
  await page.waitForTimeout(700)
  await expect(field(page, 'Comment')).toHaveValue('')
})

test('one field that cannot go back does not hold up the others', async ({ page }) => {
  const text = (name: string) => `<label>${name} <input name="${name}"></label>`
  const site = await openSite(
    page,
    `<form>${text('First')} <div contenteditable="true" aria-label="Letter"></div>
     <button type="button" role="combobox" aria-label="City" onclick="this.textContent = 'Boston'"></button> ${text('Last')}</form>`,
  )
  await type(page, 'First', 'one')
  await type(page, 'Letter', 'two')
  await page.getByRole('combobox', { name: 'City' }).click()
  await type(page, 'Last', 'three')
  await updateTo(page, site)
  await expect(field(page, 'First')).toHaveValue('one')
  await expect(field(page, 'Last')).toHaveValue('three')
  await expect(leftOver(page)).toHaveText([/Letter.*two/, /City.*Boston/])
})

test('a widget made of two controls is one field, listed when only half of it would go back', async ({ page }) => {
  const site = await openSite(
    page,
    `<div id="slider" role="slider" tabindex="0" aria-label="Priority" aria-valuenow="3">o</div><input aria-label="Priority" value="3" style="opacity:0">
     <script>slider.onclick = () => { slider.setAttribute('aria-valuenow', 7); document.querySelector('input').value = 7 }</script>`,
  )
  await page.getByRole('slider').click()
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText([/Priority.*7/])
})

test('text that only repeats what the person chose says nothing about the page', async ({ page }) => {
  const site = await openSite(
    page,
    `<form><label>Name <input name="name" value="Dana"></label> <p>Hello, <b>Dana</b></p>
     <div><span id="shown">Red</span><input role="combobox" aria-label="Color" aria-haspopup="listbox"></div> <label>Last <input name="last"></label></form>
     <script>
       document.querySelector('input').oninput = (event) => { document.querySelector('b').textContent = event.target.value }
       document.querySelector('[role=combobox]').onclick = () => { shown.textContent = 'Green' }
     </script>`,
  )
  await type(page, 'Name', 'Lee')
  await page.getByRole('combobox').click()
  await type(page, 'Last', 'three')
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText([/Color.*Green/])
  await expect(field(page, 'Name')).toHaveValue('Lee')
  await expect(field(page, 'Last')).toHaveValue('three')
})

for (const says of ['Running 1.0.0', 'v1.0.0', '(1.0.0)']) {
  test(`the version number on the page is no part of the record: ${says}`, async ({ page }) => {
    const form = `<label>Notes <input name="notes"></label>`
    const site = await openSite(page, `<p>${says}</p>${form}`)
    await type(page, 'Notes', 'Call Lee')
    site.body = `<p>${says.replace('1.0.0', '1.1.0')}</p>${form}`
    await updateTo(page, site)
    await expect(field(page, 'Notes')).toHaveValue('Call Lee')
  })
}

test('a calendar that was open while they typed, and menus left behind, are not part of the page', async ({ page }) => {
  const days = Array.from({ length: 31 }, (_, i) => `<span>Day ${i + 1}</span>`).join(' ')
  const site = await openSite(
    page,
    `<main><label>Due <input name="due" onfocus="open_()"></label></main>
     <script>
       const open_ = () => document.body.insertAdjacentHTML('beforeend',
         '<div><div style="position:absolute; top:200px">${days}</div></div><div style="display:none">Red Green Blue</div>')
     </script>`,
  )
  await type(page, 'Due', '2027-01-15')
  await updateTo(page, site)
  await expect(field(page, 'Due')).toHaveValue('2027-01-15')
})

test('a control wrapped around another one still speaks when the inner one cannot', async ({ page }) => {
  const site = await openSite(
    page,
    `<div role="slider" tabindex="0" aria-label="Priority" aria-valuenow="3">o<input aria-label="Priority" value="3" tabindex="-1" style="opacity:0"></div>
     <script>
       const slider = document.querySelector('[role=slider]')
       slider.onclick = () => { slider.setAttribute('aria-valuenow', 7); document.querySelector('input').value = 7 }
     </script>`,
  )
  await page.getByRole('slider').click({ position: { x: 3, y: 3 } })
  await updateTo(page, site)
  await expect(leftOver(page)).toHaveText([/Priority.*7/])
})

test('a hidden copy of a text box, kept to measure its height, does not make it a double', async ({ page }) => {
  const site = await openSite(
    page,
    `<div><label>Notes <textarea name="notes" oninput="this.closest('div').lastElementChild.value = this.value"></textarea></label>
     <textarea aria-hidden="true" tabindex="-1" readonly style="position:absolute; visibility:hidden"></textarea></div>`,
  )
  await page.getByRole('textbox').click()
  await page.keyboard.type('Call Lee')
  await updateTo(page, site)
  await expect(page.getByRole('textbox')).toHaveValue('Call Lee')
})
