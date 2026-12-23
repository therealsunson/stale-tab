import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'

const DIST = join(import.meta.dirname, '../../dist')

/**
 * A small real website: one page, its version file, and the record it shows. Publishing a version changes both the page
 * and the file. The config makes `site.test` mean this computer; `localhost` is the same site as https would be.
 */
export async function openSite(page: Page, body: string, options = '{}', host = 'site.test') {
  const site = {
    home: '',
    version: '1.0.0',
    /** What the page itself was built as, when that isn't the published version (an old copy in a cache). */
    pageVersion: null as string | null,
    versionFile: null as string | null,
    versionStatus: 200,
    body,
    /** What other addresses show, when that isn't `body`. */
    pages: {} as Record<string, string>,
    /** Where the server sends someone who asks for an address. */
    redirects: {} as Record<string, string>,
    /** What the server answers a request for a page with, or 'offline'. */
    status: 200 as number | 'offline',
    record: {} as Record<string, unknown>,
    /** How often a form was sent to the server. */
    sent: 0,
    /** What the server tells the browser about keeping the page. */
    cache: 'no-store',
    versionAsked: 0,
    pageLoads: 0,
    pageDelay: 0,
    csp: '',
    async publish(version: string) {
      site.version = version
      await page.waitForFunction(() => (window as any).tab)
      await page.evaluate(() => (window as any).tab.check())
    },
  }

  const server = createServer(async (request, response) => {
    const path = new URL(request.url!, 'http://site.test').pathname
    const answer = (type: string, text: string, status = 200, headers = {}) =>
      response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', ...headers }).end(text)
    if (site.status === 'offline') return void request.socket.destroy()
    if (path === '/favicon.ico') return answer('image/x-icon', '')
    if (path.startsWith('/stale-tab/'))
      return answer('text/javascript', await readFile(join(DIST, path.slice(11)), 'utf8'))
    if (path === '/version.json') {
      site.versionAsked++
      return answer(
        'application/json',
        site.versionFile ?? JSON.stringify({ version: site.version }),
        site.versionStatus,
      )
    }
    if (path === '/record.json') return answer('application/json', JSON.stringify(site.record))
    if (request.method === 'POST') site.sent++
    if (site.redirects[path]) return answer('text/plain', '', 302, { location: site.redirects[path] })
    const isLoad = 'upgrade-insecure-requests' in request.headers
    if (isLoad && site.pageLoads++ > 0 && site.pageDelay) await new Promise((done) => setTimeout(done, site.pageDelay))
    return answer(
      'text/html',
      `<!doctype html><html lang="en"><meta charset="utf-8"><title>Customer</title><body>${site.pages[path] ?? site.body}
        <script type="module" nonce="n">
          import { staleTab } from '/stale-tab/index.js'
          window.tab = staleTab({ version: '${site.pageVersion ?? site.version}', ...(${options}) })
        </script></body></html>`,
      site.status,
      { 'cache-control': site.cache, ...(site.csp && { 'content-security-policy': site.csp }) },
    )
  })
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready))
  page.once('close', () => server.close().closeAllConnections())

  site.home = `http://${host}:${(server.address() as AddressInfo).port}/customers/5`
  await page.goto(site.home)
  await page.waitForFunction(() => (window as any).tab)
  return site
}

export type Site = Awaited<ReturnType<typeof openSite>>

/** Publish a version and press Reload in the notice, as a person would. Resolves once the new page is up. */
export async function updateTo(page: Page, site: { publish(version: string): Promise<void> }, version = '1.1.0') {
  await site.publish(version)
  await page.getByRole('button', { name: 'Reload' }).click()
  await waitForVersion(page, version)
}

export const waitForVersion = (page: Page, version: string) =>
  page.waitForFunction((v) => (window as any).tab?.getState().running === v, version)

export const field = (page: Page, label: string) => page.getByLabel(label, { exact: true })

/** What the notice says. */
export const notice = (page: Page) => page.locator('stale-tab p')

/** What the notice says wasn't put back. */
export const leftOver = (page: Page) => page.getByRole('list', { name: 'Not put back' }).getByRole('listitem')

/** Type into a field with the real keyboard, replacing what it holds. */
export async function type(page: Page, label: string, text: string) {
  await field(page, label).click()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type(text)
}

export const stored = (page: Page) => page.evaluate(() => JSON.stringify({ ...sessionStorage }))
export { expect }
