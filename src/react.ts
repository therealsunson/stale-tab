import { useEffect, useInsertionEffect, useSyncExternalStore } from 'react'
import { thisTab, type StaleTab, type StaleTabOptions, type StaleTabState } from './tab.ts'

export type { Left } from './carry.ts'
export type { StaleTab, StaleTabOptions, StaleTabState } from './tab.ts'

const ON_SERVER: StaleTabState = { running: '', next: null, reloading: false, away: false, after: null }

/**
 * The state of this tab, to draw your own update notice with, or to say what a component knows: that it is busy, say.
 *
 * Any component can call it. Its options count while it is on the page. The tab itself goes on when the component is
 * gone: what the person has typed so far must not be forgotten.
 */
export function useStaleTab(
  options: StaleTabOptions = {},
): StaleTabState & Pick<StaleTab, 'reload' | 'saved' | 'dismiss' | 'check'> {
  const tab = thisTab()
  const state = useSyncExternalStore(tab.subscribe, tab.getState, () => ON_SERVER)
  // This runs in every component before the effect below does in the first one, so their order doesn't matter.
  useInsertionEffect(() => tab.ask(options))
  useEffect(() => tab.start(), [tab])
  return { ...state, reload: tab.reload, saved: tab.saved, dismiss: tab.dismiss, check: tab.check }
}
