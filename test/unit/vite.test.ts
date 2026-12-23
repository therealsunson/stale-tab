import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { build, createServer } from 'vite'
import staleTab from '../../src/vite.ts'

let root: string
before(async () => {
  root = await mkdtemp(join(tmpdir(), 'stale-tab-'))
  await writeFile(
    join(root, 'index.html'),
    '<!doctype html><title>App</title><script type="module" src="/main.js"></script>',
  )
  await writeFile(join(root, 'main.js'), `document.title = 'one'; import('./later.js')`)
  await writeFile(join(root, 'later.js'), `document.body.append('first')`)
})
after(() => rm(root, { recursive: true }))

async function release(options: Parameters<typeof staleTab>[0] = {}, base = '/') {
  await build({ root, base, logLevel: 'silent', configFile: false, plugins: [staleTab(options)] })
  const page = await readFile(join(root, 'dist/index.html'), 'utf8')
  const stamp = /<meta name="stale-tab" content="([^"]*)" data-url="([^"]*)">/.exec(page)
  return { stamp: stamp?.[1], url: stamp?.[2], page }
}
const published = async (file = 'version.json') => JSON.parse(await readFile(join(root, 'dist', file), 'utf8'))

test('the page is stamped with the version in the version file', async () => {
  const { stamp, url } = await release()
  assert.match(stamp ?? '', /^[0-9a-f]{12}$/)
  assert.deepEqual(await published(), { version: stamp })
  assert.equal(url, '/version.json')
})

test('building the same thing again is the same version; any change is a new one', async () => {
  const first = await release()
  assert.equal((await release()).stamp, first.stamp)
  await writeFile(join(root, 'later.js'), `document.body.append('second')`)
  const second = await release()
  assert.notEqual(second.stamp, first.stamp, 'a part that is loaded later counts too')
  assert.deepEqual(await published(), { version: second.stamp })
})

test('it follows the base, and takes a version and a file name of your own', async () => {
  const { stamp, url } = await release({ version: '1.4.2', fileName: 'release.json' }, '/app/')
  assert.equal(stamp, '1.4.2')
  assert.equal(url, '/app/release.json')
  assert.deepEqual(await published('release.json'), { version: '1.4.2' })
})

test('while developing there is no version, so nothing is asked and nothing is said', async () => {
  const server = await createServer({
    root,
    logLevel: 'silent',
    configFile: false,
    plugins: [staleTab()],
    server: { middlewareMode: true },
  })
  const page = await server.transformIndexHtml('/', await readFile(join(root, 'index.html'), 'utf8'))
  await server.close()
  assert.match(page, /<meta name="stale-tab" content="">/)
})
