// Builds the demo as one HTML file, so it also opens from your own disk: node demo/build.mjs
import { writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'vite'

const root = import.meta.dirname
const { output } = await build({
  root,
  configFile: false,
  logLevel: 'warn',
  build: { write: false, modulePreload: false },
})
const text = (type) => String(output.find((file) => file.fileName.endsWith(type)).source ?? '')
const script = output.find((file) => file.type === 'chunk').code

const page = text('.html')
  .replace(/\s*<script [^>]*src=[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${text('.css').trim()}</style>`)
  .replace(
    '</body>',
    () => `<script type="module">${script.trim().replaceAll('</script', '<\\/script')}</script>\n  </body>`,
  )

await mkdir(join(root, 'dist'), { recursive: true })
await writeFile(join(root, 'dist/index.html'), page)
console.log(`demo/dist/index.html, ${Math.round(page.length / 1024)} KB`)
