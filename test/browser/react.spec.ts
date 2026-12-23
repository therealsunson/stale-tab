import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import react from '@vitejs/plugin-react'
import { build } from 'vite'
import staleTab from '../../dist/vite.js'

const root = join(import.meta.dirname, 'react-app')
let outDir = ''
let page0 = ''

test.beforeAll(async () => {
  outDir = await mkdtemp(join(tmpdir(), 'stale-tab-'))
  await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [react(), staleTab({ version: '1.0.0' })],
    // Strict mode only starts everything twice in React's development version.
    define: { 'process.env.NODE_ENV': '"development"' },
    build: { outDir, emptyOutDir: true },
  })
  page0 = await readFile(join(outDir, 'index.html'), 'utf8')
})

test.afterAll(() => rm(outDir, { recursive: true, force: true }))

/** The built app, on a server where a new version can be published. */
async function open(
  page: Page,
  search = '',
  stamp = (version: string) => `<meta name="stale-tab" content="${version}">`,
) {
  const site = { version: '1.0.0' }
  await page.route('http://app.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/version.json') return route.fulfill({ json: { version: site.version } })
    if (path.startsWith('/assets/')) {
      return route.fulfill({ contentType: 'text/javascript', body: await readFile(join(outDir, path), 'utf8') })
    }
    return route.fulfill({
      contentType: 'text/html',
      body: page0.replace(/<meta name="stale-tab"[^>]*>/, stamp(site.version)),
    })
  })
  await page.goto('http://app.test/' + search)
  return site
}

const lookAway = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })

test('the hook shows the update, reloads on request, and React state is back, in strict mode', async ({ page }) => {
  const site = await open(page)
  await expect(page.getByText('Running 1.0.0')).toBeVisible()
  expect(await page.evaluate(() => (window as any).mounts), 'strict mode is on').toBe(2)
  await page.getByLabel('Notes').click()
  await page.keyboard.type('Call Lee')
  await page.getByLabel('Phone').fill('')
  await page.getByLabel('Phone').click()
  await page.keyboard.type('555-0199')
  site.version = '1.1.0'
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await page.getByRole('button', { name: 'Update to 1.1.0' }).click()
  await expect(page.getByText('Running 1.1.0')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Call Lee')
  await expect(page.getByText('Back: Notes, Phone')).toBeVisible()
  await expect(page.getByText('A new version is ready')).toHaveCount(0)

  site.version = '1.2.0'
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await page.getByRole('button', { name: 'Update to 1.2.0' }).click()
  await expect(page.getByText('Running 1.2.0')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Call Lee')
  await expect(page.getByLabel('Phone')).toHaveValue('555-0199')
})

test('it is busy while any component says so, and every one gets ready before the reload', async ({ page }) => {
  const site = await open(page)
  await page.getByRole('button', { name: 'Start upload' }).click()
  site.version = '1.1.0'
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect(page.getByRole('button', { name: 'Update to 1.1.0' })).toBeVisible()
  await lookAway(page)
  await page.waitForTimeout(1500)
  await expect(page.getByText('Running 1.0.0')).toBeVisible()
  await page.getByRole('button', { name: 'Stop upload' }).click()
  await lookAway(page)
  await expect(page.getByText('Running 1.1.0')).toBeVisible()
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual({ upload: 'saved', copy: 'saved' })
})

test('a component that is gone has nothing to say any more', async ({ page }) => {
  const site = await open(page)
  await page.getByLabel('Notes').click()
  await page.keyboard.type('Call Lee')
  await page.getByRole('button', { name: 'Start upload' }).click()
  await page.getByRole('button', { name: 'Open never' }).click()
  site.version = '1.1.0'
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect(page.getByRole('button', { name: 'Update to 1.1.0' })).toBeVisible()
  await page.getByRole('button', { name: 'Close upload' }).click()
  await lookAway(page)
  await page.waitForTimeout(1500)
  await expect(page.getByText('Running 1.0.0')).toBeVisible()
  await page.getByRole('button', { name: 'Close never' }).click()
  await lookAway(page)
  await expect(page.getByText('Running 1.1.0')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Call Lee')
})

test('without the plugin, any component can say what version this is', async ({ page }) => {
  const site = await open(page, '', (version) => `<script>VERSION = '${version}'</script>`)
  await expect(page.getByText('Running 1.0.0')).toBeVisible()
  site.version = '1.1.0'
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await page.getByRole('button', { name: 'Update to 1.1.0' }).click()
  await expect(page.getByText('Running 1.1.0')).toBeVisible()
})

test('the ready-made notice and the hook are about the same tab', async ({ page }) => {
  const site = await open(page, '?notice')
  await page.getByLabel('Notes').click()
  await page.keyboard.type('Call Lee')
  await page.getByRole('button', { name: 'Start upload' }).click()
  site.version = '1.1.0'
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible()
  await lookAway(page)
  await page.waitForTimeout(1500)
  await expect(page.getByText('Running 1.0.0')).toBeVisible()
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(page.getByText('Running 1.1.0')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Call Lee')
})
