import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

export interface StaleTabPluginOptions {
  /** Your own version, like "1.4.2" or a commit. Without it, the version is a fingerprint of the built files. */
  version?: string
  /** The name of the version file. `version.json` unless you say otherwise. */
  fileName?: string
}

/**
 * Writes the version file and stamps the page with the same version, so `staleTab()` needs no options.
 *
 * The version stays out of your scripts: they keep the same names until you really change them, and browsers can go on
 * using the copies they have.
 */
export default function staleTab({ version, fileName = 'version.json' }: StaleTabPluginOptions = {}): Plugin {
  let base = '/'
  let building = false
  let built = version ?? ''
  return {
    name: 'stale-tab',
    configResolved(config) {
      base = config.base
      building = config.command === 'build'
    },
    generateBundle: {
      // Before Vite writes the page, which is when the stamp below is asked for.
      order: 'pre',
      handler(_options, bundle) {
        if (!version) {
          const hash = createHash('sha256')
          for (const name of Object.keys(bundle).sort()) {
            const file = bundle[name]!
            hash.update(name).update('\0')
            hash.update(file.type === 'chunk' ? file.code : file.source)
          }
          built = hash.digest('hex').slice(0, 12)
        }
        this.emitFile({ type: 'asset', fileName, source: JSON.stringify({ version: built }) + '\n' })
      },
    },
    transformIndexHtml: {
      order: 'post',
      handler: () => [
        {
          tag: 'meta',
          attrs: building
            ? { name: 'stale-tab', content: built, 'data-url': base + fileName }
            : { name: 'stale-tab', content: '' },
          injectTo: 'head',
        },
      ],
    },
  }
}
