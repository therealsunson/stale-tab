// Fills in every page the way a person would, from top to bottom and once more from bottom to top. Then publishes a new
// version, presses Reload in the notice, and compares what the page's own form state holds afterwards with what it
// should. Prints a table; exits 1 if anything was lost without a word.
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'
import { PEOPLE } from './person.mjs'

const DIST = join(import.meta.dirname, 'dist')
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }
/** Pages that can also show an empty form first and fill it in when the record arrives. */
const LATE = ['html', 'react', 'react-hook-form', 'formik', 'tanstack-form', 'vue', 'svelte']
const only = process.argv.slice(2)

const html = await readFile(join(DIST, 'index.html'), 'utf8')
const built = /name="stale-tab" content="([^"]+)"/.exec(html)[1]

/** One small website per page, so each can publish its own new version. */
async function serve() {
  const site = { version: built, url: '', close: () => server.close().closeAllConnections() }
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname
    const answer = (type, body) => response.writeHead(200, { 'content-type': type }).end(body)
    if (path === '/version.json') return answer('application/json', JSON.stringify({ version: site.version }))
    if (extname(path))
      return answer(TYPES[extname(path)] ?? 'text/plain', await readFile(join(DIST, path)).catch(() => ''))
    return answer('text/html', html.replace(`content="${built}"`, `content="${site.version}"`))
  })
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
  site.url = `http://127.0.0.1:${server.address().port}`
  return site
}

const state = (page) => page.evaluate(() => JSON.parse(document.getElementById('state').textContent))
const holds = (value, wanted) => (typeof wanted === 'function' ? wanted(value) : value === wanted)

async function measure(browser, setup, late, fromBelow) {
  const site = await serve()
  const page = await browser.newPage()
  const result = { back: [], shown: [], lost: [], notActed: [] }
  const doings = fromBelow ? PEOPLE[setup].toReversed() : PEOPLE[setup]
  try {
    await page.goto(`${site.url}/?setup=${setup}${late ? '&late' : ''}`)
    await page.waitForFunction(
      (late) => JSON.parse(document.getElementById('state')?.textContent || '{}').name === 'Dana Reyes' || !late,
      late,
    )
    await page.locator('#state').waitFor({ state: 'attached' })
    for (const [, act] of doings) await act(page)
    await page.waitForTimeout(300)
    const before = await state(page)
    const acted = doings.filter(([key, , wanted]) => holds(before[key], wanted) || !result.notActed.push(key))

    site.version = 'next'
    await page.evaluate(() => dispatchEvent(new Event('online')))
    await page.getByRole('button', { name: 'Reload', exact: true }).click()
    await page.waitForFunction(() => document.querySelector('meta[name="stale-tab"]')?.content === 'next')
    await page.locator('#state').waitFor({ state: 'attached' })
    // Either everything is back within a moment, or the notice says what isn't, after 2.5 seconds.
    await page.waitForTimeout(3500)

    // The cursor is back in the field they were in. Some fields only take what is in them when it leaves.
    await page.keyboard.press('Tab')
    await page.waitForTimeout(400)

    const after = await state(page)
    const listed = await page.getByRole('list', { name: 'Not put back' }).getByRole('listitem').allInnerTexts()
    for (const [key, , wanted] of acted) {
      const label = { qty: 'Quantity' }[key] ?? key
      const isListed = listed.some((text) => text.toLowerCase().startsWith(label.toLowerCase()))
      if (holds(after[key], wanted)) result.back.push(key)
      else (isListed ? result.shown : result.lost).push(key)
    }
    const open = await page
      .locator(
        '[role=listbox]:visible, [role=dialog]:visible, [role=grid]:visible, table:visible, [class*=dropdown]:visible, [class*=popper]:visible',
      )
      .count()
    if (open > 0) result.lost.push('a pop-up was left open')
    for (const key in after) {
      const isTheirs = doings.some(([k]) => k === key)
      if (!isTheirs && JSON.stringify(after[key]) !== JSON.stringify(before[key]))
        result.lost.push(`${key} changed by itself`)
    }
  } catch (error) {
    result.lost.push(String(error).split('\n')[0])
  }
  await page.close()
  site.close()
  return result
}

const pages = [...Object.keys(PEOPLE).map((setup) => [setup, false]), ...LATE.map((setup) => [setup, true])].filter(
  ([setup]) => only.length === 0 || only.includes(setup),
)
const jobs = pages.flatMap(([setup, late], row) => [false, true].map((fromBelow) => ({ setup, late, row, fromBelow })))
const browser = await chromium.launch({ args: ['--no-proxy-server'] })
const next = jobs.values()
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (const job of next) job.result = await measure(browser, job.setup, job.late, job.fromBelow)
  }),
)
await browser.close()

const names = (list) => (list.length > 0 ? `${list.length} (${list.join(', ')})` : '0')
const total = { fields: 0, back: 0, shown: 0, lost: 0, notActed: 0 }
console.log('| Page | Fields | Put back | Shown to copy | Lost |\n| --- | ---: | ---: | --- | ---: |')
for (const [row, [setup, late]] of pages.entries()) {
  // A field only counts as put back when it was in both orders.
  const [one, two] = jobs.filter((job) => job.row === row).map((job) => job.result)
  const either = (key) => [...new Set([...one[key], ...two[key]])]
  const back = one.back.filter((key) => two.back.includes(key))
  const notActed = either('notActed')
  const fields = PEOPLE[setup].length - notActed.length
  console.log(
    `| ${setup}${late ? ', record loads late' : ''} | ${fields} | ${back.length} | ${names(either('shown'))} | ${names(either('lost'))} |`,
  )
  if (notActed.length > 0) console.log(`  not filled in, so not counted: ${notActed.join(', ')}`)
  total.fields += fields
  total.back += back.length
  for (const key of ['shown', 'lost', 'notActed']) total[key] += either(key).length
}
console.log(
  `\n${total.fields} fields: ${total.back} put back, ${total.shown} shown to copy, ${total.lost} lost, ${total.notActed} not filled in`,
)
process.exitCode = total.lost + total.notActed > 0 ? 1 : 0
