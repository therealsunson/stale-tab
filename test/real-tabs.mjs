// The browser tests only pretend that a tab is in the background. This opens a real window, switches tabs in it and
// waits. It needs a screen (`xvfb-run -a npm run test:tabs` where there is none) and Playwright's Chromium.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'

const wait = (ms) => new Promise((done) => setTimeout(done, ms))
let version = '1.0.0'

const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname
  const answer = (type, body) =>
    response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body)
  if (path === '/version.json') return answer('application/json', JSON.stringify({ version }))
  if (path.startsWith('/stale-tab/'))
    return answer('text/javascript', await readFile(join(import.meta.dirname, '../dist', path.slice(11)), 'utf8'))
  if (path === '/other') return answer('text/html', '<title>Another tab</title>')
  return answer(
    'text/html',
    `<!doctype html><title>Customer</title><h1>Dana Reyes</h1><label>Notes <textarea></textarea></label>
     <script type="module">
       import { staleTab } from '/stale-tab/index.js'
       window.tab = staleTab({ version: '${version}', quietAfter: 3000 })
     </script>`,
  )
})
await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
const site = `http://localhost:${server.address().port}`

// Started by hand and driven without Playwright, which keeps every page it drives "visible".
const profile = await mkdtemp(join(tmpdir(), 'stale-tab-'))
const browser = spawn(
  chromium.executablePath(),
  [
    `--user-data-dir=${profile}`,
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-sandbox',
    '--no-proxy-server',
    site,
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
const address = await new Promise((found) => {
  let text = ''
  browser.stderr.on('data', (data) => {
    text += data
    const match = /DevTools listening on (ws:\S+)/.exec(text)
    if (match) found(match[1])
  })
})
const socket = new WebSocket(address)
await new Promise((open) => (socket.onopen = open))
const waiting = new Map()
let id = 0
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data)
  waiting.get(message.id)?.(message)
}
const send = (method, params = {}, sessionId = undefined) =>
  new Promise((done) => {
    waiting.set(++id, ({ result, error }) => (error ? done(Promise.reject(new Error(error.message))) : done(result)))
    socket.send(JSON.stringify({ id, method, params, sessionId }))
  })
const tabs = async () => (await send('Target.getTargets')).targetInfos.filter(({ type }) => type === 'page')

try {
  await wait(1500)
  const { targetId } = (await tabs()).find(({ url }) => url.startsWith(site))
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const ask = async (expression) => {
    const { result } = await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId)
    return result.value
  }
  await ask(`document.querySelector('textarea').focus()`)
  for (const text of 'Call Lee')
    await send('Input.dispatchKeyEvent', { type: 'keyDown', text, key: text, unmodifiedText: text }, sessionId)
  assert.equal(await ask(`document.querySelector('textarea').value`), 'Call Lee')
  assert.equal(await ask('document.visibilityState'), 'visible')

  version = '1.1.0'
  await ask('window.tab.check()')
  await wait(4000)
  assert.equal(await ask('window.tab.getState().running'), '1.0.0', 'it reloaded while the tab was being looked at')

  await send('Target.createTarget', { url: `${site}/other` })
  await wait(500)
  assert.equal(await ask('document.visibilityState'), 'hidden', 'the tab is not really in the background')
  await wait(6000)
  assert.equal(await ask('document.visibilityState'), 'hidden')
  assert.equal(await ask('window.tab.getState().running'), '1.1.0', 'it did not reload in the background')
  assert.equal(await ask(`document.querySelector('textarea').value`), 'Call Lee', 'the text is not back')

  await send('Target.activateTarget', { targetId })
  await wait(500)
  assert.equal(await ask('document.visibilityState'), 'visible')
  assert.equal(await ask(`document.querySelector('stale-tab').shadowRoot.textContent`), '', 'the notice says something')
  console.log(
    'In a real window: nothing while the tab was looked at, the new version in the background, the text back.',
  )
} finally {
  socket.close()
  browser.kill()
  server.close().closeAllConnections()
  await wait(500)
  await rm(profile, { recursive: true, force: true })
}
