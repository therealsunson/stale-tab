import { showNotice } from './notice.ts'
import { thisTab, type StaleTab, type StaleTabOptions } from './tab.ts'

export type { Left } from './carry.ts'
export type { StaleTab, StaleTabOptions, StaleTabState } from './tab.ts'
export type { Words } from './words.ts'

/**
 * Keeps this tab on your newest release: it reloads by itself while nobody is looking and nothing would be lost, and
 * shows a small notice with a Reload button otherwise. What the person typed comes back either way.
 *
 * Pass `notice: false` to draw your own. Call it again from anywhere to add options, or to get the same tab.
 */
export function staleTab({ notice = true, ...options }: StaleTabOptions & { notice?: boolean } = {}): StaleTab {
  const tab = thisTab()
  tab.ask(options)
  tab.start()
  if (notice && typeof document !== 'undefined' && !document.querySelector('stale-tab')) showNotice(tab, options.words)
  return tab
}
