import { test, type Page } from '@playwright/test'
import { expect, notice, openSite, type, waitForVersion, type Site } from './site.ts'

const MINUTE = 60_000
const FIELD = '<form><label>Notes <input name="notes"></label></form>'

/** The person switches to another tab, or comes back. */
const look = (page: Page, state: 'hidden' | 'visible') =>
  page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, state)

const running = (page: Page) => page.evaluate(() => (window as any).tab?.getState().running)

test.beforeEach(({ page }) => page.clock.install())

test('after five minutes in the background it reloads by itself, and nobody notices', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await type(page, 'Notes', 'Call Lee')
  await page.clock.runFor(1000)
  await site.publish('1.1.0')
  await look(page, 'hidden')
  await page.clock.runFor(5 * MINUTE - 5_000)
  expect(await running(page)).toBe('1.0.0')
  await page.clock.runFor(10_000)
  await waitForVersion(page, '1.1.0')
  await expect(page.getByLabel('Notes')).toHaveValue('Call Lee')
  await page.clock.runFor(5_000)
  await expect(notice(page)).toHaveText('')
})

test('while someone is looking it only says so, until they press Reload', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await site.publish('1.1.0')
  await expect(notice(page)).toContainText('A new version is ready')
  await page.clock.runFor(60 * MINUTE)
  expect(await running(page)).toBe('1.0.0')
  await page.getByRole('button', { name: 'Later' }).click()
  await expect(notice(page)).toHaveText('')
  await site.publish('1.2.0')
  await expect(notice(page)).toContainText('A new version is ready')
})

test('coming back before the five minutes are over calls it off', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await site.publish('1.1.0')
  await look(page, 'hidden')
  await page.clock.runFor(4 * MINUTE)
  await look(page, 'visible')
  await page.clock.runFor(10 * MINUTE)
  expect(await running(page)).toBe('1.0.0')
})

const NOT_NOW: [why: string, body: string, options: string, act?: (page: Page) => Promise<unknown>][] = [
  ['the app says it is busy', FIELD, '{ busy: () => true }'],
  ['it was told never to', FIELD, '{ quietAfter: false }'],
  [
    'a dialog is open',
    `${FIELD}<dialog>Sure?</dialog><script>document.querySelector('dialog').showModal()</script>`,
    '{}',
  ],
  [
    'the page would ask "Leave site?"',
    `${FIELD}<script>addEventListener('beforeunload', (e) => e.preventDefault())</script>`,
    '{}',
  ],
  ['an old-style onbeforeunload would ask', `${FIELD}<script>onbeforeunload = () => 'Sure?'</script>`, '{}'],
  [
    'the text would only be shown, not put back',
    `<div contenteditable="true" aria-label="Notes"></div>`,
    '{}',
    (page) => type(page, 'Notes', 'Dear Lee'),
  ],
  [
    'the text is in one of two fields of the same name',
    '<label>Notes <input></label> <label>Notes <input></label>',
    '{}',
    async (page) => {
      await page.getByLabel('Notes').last().click()
      await page.keyboard.type('Which one?')
    },
  ],
  [
    'a password is filled in',
    '<label>Notes <input type="password"></label>',
    '{}',
    (page) => type(page, 'Notes', 'hunter2'),
  ],
  [
    'the text was typed in a step that is no longer on screen',
    `${FIELD}<button onclick="document.querySelector('form').remove()">Next</button>`,
    '{}',
    async (page) => {
      await type(page, 'Notes', 'Step one')
      await page.getByRole('button', { name: 'Next' }).click()
    },
  ],
  [
    'a fast typist pressed Enter and the step was gone at once',
    `<form onsubmit="this.remove(); return false"><label>Notes <input name="notes"></label></form>`,
    '{}',
    async (page) => {
      await page.getByLabel('Notes').click()
      await page.keyboard.type('Step one')
      await page.keyboard.press('Enter')
    },
  ],
  [
    'someone worked in an embedded frame',
    `<iframe title="Editor" srcdoc="<body contenteditable>Text"></iframe>`,
    '{}',
    (page) => page.frameLocator('iframe').locator('body').click(),
  ],
]
for (const [why, body, options, act] of NOT_NOW) {
  test(`it does not reload by itself while ${why}`, async ({ page }) => {
    const site = await openSite(page, body, options)
    await act?.(page)
    await page.clock.runFor(1000)
    await site.publish('1.1.0')
    await look(page, 'hidden')
    await page.clock.runFor(30 * MINUTE)
    expect(await running(page)).toBe('1.0.0')
  })
}

test('nor while a video plays with sound', async ({ page }) => {
  const site = await openSite(page, `${FIELD}<video></video>`)
  await page.evaluate(() => {
    const video = document.querySelector('video')!
    for (const [name, value] of Object.entries({ paused: false, ended: false }))
      Object.defineProperty(video, name, { value })
  })
  await site.publish('1.1.0')
  await look(page, 'hidden')
  await page.clock.runFor(30 * MINUTE)
  expect(await running(page)).toBe('1.0.0')
})

test('once the page says everything is saved, it can again', async ({ page }) => {
  const site = await openSite(
    page,
    `${FIELD}<button onclick="document.querySelector('form').remove(); tab.saved()">Save</button>`,
  )
  await type(page, 'Notes', 'Step one')
  await page.getByRole('button', { name: 'Save' }).click()
  await page.clock.runFor(1000)
  await page.evaluate(() => (window as any).tab.saved())
  await site.publish('1.1.0')
  await look(page, 'hidden')
  await page.clock.runFor(6 * MINUTE)
  await waitForVersion(page, '1.1.0')
})

test('an old page from a cache cannot make it reload over and over', async ({ page }) => {
  const site = await openSite(page, FIELD)
  site.pageVersion = '1.0.0'
  await site.publish('1.1.0')
  for (let i = 0; i < 12; i++) {
    await look(page, 'hidden')
    await page.clock.runFor(30 * MINUTE)
    await page.waitForFunction(() => (window as any).tab?.getState().next === '1.1.0')
  }
  expect(site.pageLoads - 1).toBe(3)
})

test('a published version that is older, or not a version at all, changes nothing', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await site.publish('0.9.0')
  expect(await page.evaluate(() => (window as any).tab.getState().next)).toBeNull()
  for (const file of ['<!doctype html><title>Sign in</title>', '{"version":', '{}', 'null']) {
    site.versionFile = file
    await page.evaluate(() => (window as any).tab.check())
    expect(await page.evaluate(() => (window as any).tab.getState().next)).toBeNull()
  }
})

test('it asks every five minutes, and when the tab is looked at again', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await expect.poll(() => site.versionAsked).toBe(1)
  await page.clock.runFor(5 * MINUTE + 100)
  await expect.poll(() => site.versionAsked).toBe(2)
  await look(page, 'hidden')
  await page.clock.runFor(2 * MINUTE)
  await look(page, 'visible')
  await expect.poll(() => site.versionAsked).toBe(3)
})

test('a page part that no longer exists after a release brings the new version in at once, once', async ({ page }) => {
  const site = await openSite(page, FIELD)
  await type(page, 'Notes', 'Call Lee')
  site.version = '1.1.0'
  await page.evaluate(() => {
    dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
  })
  await waitForVersion(page, '1.1.0')
  await page.clock.runFor(1000)
  await expect(page.getByLabel('Notes')).toHaveValue('Call Lee')
  site.pageVersion = '1.1.0'
  await page.evaluate(() => {
    dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
  })
  await expect.poll(() => site.pageLoads).toBe(3)
  await page.waitForFunction(() => (window as any).tab)
  const letThrough = await page.evaluate(() => dispatchEvent(new Event('vite:preloadError', { cancelable: true })))
  expect(letThrough, 'the page has to show its own error now').toBe(true)
})

test('beforeReload runs first and is waited for', async ({ page }) => {
  const site = await openSite(
    page,
    FIELD,
    `{ beforeReload: () => new Promise((done) => setTimeout(() => { localStorage.setItem('ready', 'yes'); done() }, 500)) }`,
  )
  await site.publish('1.1.0')
  await page.evaluate(() => {
    ;(window as any).tab.reload()
  })
  await page.clock.runFor(1000)
  await waitForVersion(page, '1.1.0')
  expect(await page.evaluate(() => localStorage.getItem('ready'))).toBe('yes')
})

for (const [how, beforeReload] of [
  ['never finishes', '() => new Promise(() => {})'],
  ['fails', '() => Promise.reject(new Error("no room"))'],
] as const) {
  test(`a beforeReload that ${how} does not keep them on the old version`, async ({ page }) => {
    const site = await openSite(page, FIELD, `{ beforeReload: ${beforeReload} }`)
    await type(page, 'Notes', 'Call Lee')
    await site.publish('1.1.0')
    await page.getByRole('button', { name: 'Reload' }).click()
    await page.clock.runFor(11_000)
    await waitForVersion(page, '1.1.0')
    await expect(page.getByLabel('Notes')).toHaveValue('Call Lee')
  })
}

test('coming back while beforeReload is still busy calls it off as well', async ({ page }) => {
  const site = await openSite(
    page,
    FIELD,
    '{ beforeReload: () => { window.asked = true; return new Promise((done) => (window.done = done)) } }',
  )
  await site.publish('1.1.0')
  await look(page, 'hidden')
  await page.clock.runFor(5 * MINUTE)
  await page.waitForFunction(() => (window as any).asked)
  await look(page, 'visible')
  await page.evaluate(() => (window as any).done())
  await page.clock.runFor(MINUTE)
  expect(await running(page)).toBe('1.0.0')
  await expect(notice(page)).toContainText('A new version is ready')
})

const DOWN: [how: string, down: (site: Site) => unknown, up: (site: Site) => unknown][] = [
  ['the computer is offline', (site) => (site.status = 'offline'), (site) => (site.status = 200)],
  ['the server is restarting', (site) => (site.status = 502), (site) => (site.status = 200)],
  [
    'the server would send them to sign in',
    (site) => (site.redirects['/customers/5'] = '/sign-in'),
    (site) => delete site.redirects['/customers/5'],
  ],
]
for (const [how, down, up] of DOWN) {
  test(`it does not reload by itself while ${how}, and does soon after`, async ({ page }) => {
    const site = await openSite(page, FIELD)
    await site.publish('1.1.0')
    await look(page, 'hidden')
    down(site)
    for (let i = 0; i < 4; i++) {
      await page.clock.runFor(5 * MINUTE)
      await page.waitForTimeout(50)
    }
    expect(await running(page)).toBe('1.0.0')
    expect(site.pageLoads).toBe(1)
    up(site)
    await page.clock.runFor(2 * MINUTE)
    await waitForVersion(page, '1.1.0')
  })
}

test('a page part that is missing because the computer is offline is left to the page', async ({ page }) => {
  await openSite(page, FIELD)
  await page.context().setOffline(true)
  const letThrough = await page.evaluate(() => dispatchEvent(new Event('vite:preloadError', { cancelable: true })))
  expect(letThrough).toBe(true)
})

test('and one that is missing while something cannot be put back', async ({ page }) => {
  await openSite(page, `<div contenteditable="true" aria-label="Letter"></div>`)
  await type(page, 'Letter', 'Dear Lee')
  const letThrough = await page.evaluate(() => dispatchEvent(new Event('vite:preloadError', { cancelable: true })))
  expect(letThrough).toBe(true)
  await expect(page.getByLabel('Letter')).toHaveText('Dear Lee')
})

const NO_VERSION: [what: string, status: number, file: string, times: number][] = [
  ['the site has no version file', 404, 'Not found', 1],
  ['the site answers with a page instead', 200, '<!doctype html><title>Home</title>', 1],
  ['the server is only restarting', 502, '', 0],
]
for (const [what, versionStatus, versionFile, times] of NO_VERSION) {
  test(`the console says so ${times === 1 ? 'once' : 'never'} when ${what}`, async ({ page }) => {
    const warnings: string[] = []
    page.on('console', (message) => message.type() === 'warning' && warnings.push(message.text()))
    const site = await openSite(page, FIELD)
    Object.assign(site, { versionStatus, versionFile })
    for (let i = 0; i < 3; i++) await page.evaluate(() => (window as any).tab.check())
    expect(warnings).toHaveLength(times)
    if (times > 0) expect(warnings[0]).toMatch(/no version in http.*version\.json/)
  })
}

test('an error that happens to name a version is not a release', async ({ page }) => {
  const site = await openSite(page, FIELD)
  Object.assign(site, { versionStatus: 503, versionFile: '{"error": "Down for maintenance", "version": "9.9.9"}' })
  await page.evaluate(() => (window as any).tab.check())
  expect(await page.evaluate(() => (window as any).tab.getState().next)).toBeNull()
})

test('the address of the version file is worked out once, not again on every page', async ({ page }) => {
  const site = await openSite(page, FIELD, `{ url: '../version.json' }`)
  await expect.poll(() => site.versionAsked).toBe(1)
  await page.evaluate(() => history.pushState(null, '', '/customers/5/orders/12'))
  await page.evaluate(() => (window as any).tab.check())
  expect(site.versionAsked).toBe(2)
})
