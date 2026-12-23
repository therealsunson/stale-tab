// What a person does on each page, with the real mouse and keyboard, and what the page's own form state should hold after it.
const type =
  (label, text, role = 'textbox') =>
  async (page) => {
    await page.getByRole(role, { name: label }).click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type(text)
  }
/** A drop-down, picked with the keyboard as its real events only come from there in an automated browser. */
const pickNative = (label, text) => async (page) => {
  await page.getByLabel(label).focus()
  await page.keyboard.type(text)
}
const click = (role, name) => (page) => page.getByRole(role, { name }).click()
/** A tick box or radio button whose own box may be hidden behind its label. */
const clickText = (text) => (page) => page.getByText(text, { exact: true }).click()
const choose =
  (label, option, role = 'combobox') =>
  async (page) => {
    await page.getByRole(role, { name: label }).click()
    await page.getByRole('option', { name: option }).click()
  }
const complete = (label, start, option) => async (page) => {
  await page.getByRole('combobox', { name: label }).click()
  await page.keyboard.type(start)
  await page.getByRole('option', { name: option }).click()
}
const keys = (label, key, times) => async (page) => {
  await page.getByRole('slider', { name: label }).focus()
  for (let i = 0; i < times; i++) await page.keyboard.press(key)
}
/** Drag a slider's handle to the right. */
const drag = (label, by) => async (page) => {
  const box = await page.getByRole('slider', { name: label }).evaluate((el) => {
    const shown = el.matches('input') ? el.parentElement : el
    const r = shown.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  await page.mouse.move(box.x, box.y)
  await page.mouse.down()
  await page.mouse.move(box.x + by, box.y, { steps: 6 })
  await page.mouse.up()
}

const NAME = ['name', type('Name', 'Dana R. Reyes'), 'Dana R. Reyes']
const NOTES = ['notes', type('Notes', 'Call before 3 pm'), 'Call before 3 pm']
const QTY = ['qty', type('Quantity', '12', 'spinbutton'), '12']
const QTY_TEXT = ['qty', type('Quantity', '12'), '12']
const COLOR = ['color', pickNative('Color', 'Green'), 'green']
const SUBSCRIBE = ['subscribe', click('checkbox', 'Subscribe'), true]
const DELIVERY = ['delivery', click('radio', 'Courier'), 'courier']
const RUSH = ['rush', click('switch', 'Rush'), true]
const RANGE = ['priority', keys('Priority', 'ArrowRight', 4), 7]
const DRAG = ['priority', drag('Priority', 80), (v) => v > 3]
const DUE = [
  'due',
  async (page) => {
    await page.getByLabel('Due').focus()
    await page.keyboard.type('01152027')
  },
  '2027-01-15',
]
const CHOOSE = ['color', choose('Color', 'Green'), 'green']
const CITY = ['city', complete('City', 'Bos', 'Boston'), 'Boston']

const NATIVE = [NAME, NOTES, QTY, COLOR, SUBSCRIBE, DELIVERY, DUE]

export const PEOPLE = {
  html: [...NATIVE, RANGE],
  react: [...NATIVE, RANGE],
  'react-hook-form': NATIVE,
  formik: [NAME, NOTES, QTY_TEXT, COLOR, SUBSCRIBE, DELIVERY, DUE],
  'tanstack-form': NATIVE,
  vue: [...NATIVE.map((c) => (c === QTY ? ['qty', QTY[1], 12] : c)), RANGE],
  svelte: [...NATIVE.map((c) => (c === QTY ? ['qty', QTY[1], 12] : c)), RANGE],
  radix: [CHOOSE, SUBSCRIBE, DELIVERY, RUSH, DRAG],
  'base-ui': [
    NAME,
    QTY_TEXT,
    CHOOSE,
    ['subscribe', clickText('Subscribe'), true],
    ['delivery', clickText('Courier'), 'courier'],
    RUSH,
    DRAG,
    CITY,
  ],
  mui: [NAME, NOTES, QTY, CHOOSE, SUBSCRIBE, DELIVERY, RUSH, DRAG, CITY],
  'headless-ui': [NAME, NOTES, ['color', choose('Color', 'Green', 'button'), 'green'], SUBSCRIBE, DELIVERY, RUSH, CITY],
  'react-aria': [
    NAME,
    NOTES,
    [
      'qty',
      async (page) => {
        await QTY_TEXT[1](page)
        await page.keyboard.press('Tab')
      },
      '12',
    ],
    ['color', choose('Color', 'Green', 'button'), 'green'],
    ['subscribe', clickText('Subscribe'), true],
    ['delivery', clickText('Courier'), 'courier'],
    ['rush', clickText('Rush'), true],
    DRAG,
    CITY,
    [
      'due',
      async (page) => {
        await page.getByRole('spinbutton').first().click()
        await page.keyboard.type('01152027')
      },
      '2027-01-15',
    ],
  ],
  antd: [
    NAME,
    NOTES,
    QTY,
    [
      'color',
      async (page) => {
        await page.getByRole('combobox', { name: 'Color' }).click()
        await page.locator('.ant-select-item-option', { hasText: 'Green' }).click()
      },
      'green',
    ],
    SUBSCRIBE,
    DELIVERY,
    RUSH,
    DRAG,
    [
      'city',
      async (page) => {
        await page.getByRole('combobox', { name: 'City' }).click()
        await page.keyboard.type('Bos')
        await page.locator('.ant-select-item-option', { hasText: 'Boston' }).click()
      },
      'Boston',
    ],
    [
      'due',
      async (page) => {
        await page.getByLabel('Due').click()
        await page.keyboard.type('2027-01-15')
        await page.keyboard.press('Enter')
      },
      '2027-01-15',
    ],
  ],
  mantine: [NAME, NOTES, QTY_TEXT, CHOOSE, SUBSCRIBE, DELIVERY, RUSH, DRAG, CITY],
  chakra: [
    NAME,
    NOTES,
    QTY,
    CHOOSE,
    ['subscribe', clickText('Subscribe'), true],
    ['delivery', clickText('Courier'), 'courier'],
    ['rush', clickText('Rush'), true],
    DRAG,
  ],
  'single-inputs': [
    QTY_TEXT,
    CHOOSE,
    [
      'due',
      async (page) => {
        await page.getByLabel('Due').click()
        await page.keyboard.type('01/15/2027')
        await page.keyboard.press('Enter')
      },
      '2027-01-15',
    ],
  ],
  tiptap: [NOTES],
}
