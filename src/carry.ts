import type { Around } from './around.ts'
import { byKey, inWords, isRadio, isRow, keyOf, kindOf, nameOf, widgetOf } from './controls.ts'
import type { Place } from './place.ts'
import type { Change, Watch } from './watch.ts'
import type { Words } from './words.ts'

/** One thing the person typed or chose, kept across the reload. */
export interface Kept {
  key: string
  name: string
  before: string
  now: string
  /** What it says, for the person to read. */
  words: string
  /** What stood around it when they started. */
  stood: Around
  /** Say nothing if it can't go back: something else says the same. */
  quiet: boolean
}

/** Something that couldn't be put back. */
export interface Left {
  name: string
  text: string
}

export interface Sorted {
  /** Goes back where it was. */
  put: Kept[]
  /** Is shown to the person after the reload, to copy. */
  show: Kept[]
  /** The names of what a reload would lose: chosen files, passwords. */
  ask: string[]
}

/**
 * Sorts what the person did into the three things that can happen to it.
 *
 * It only goes back where there is no doubt: one control on the page answers to that key, and it was there without the
 * person doing anything, so it will be there again. Anything else is shown instead of filled in by guess.
 */
export function sortOut(watch: Watch, say: Words): Sorted {
  const sorted: Sorted = { put: [], show: [], ask: [] }
  const changes = watch.changes()
  const found = byKey()
  for (const change of changes) {
    const { el, before, now, stood } = change
    const kind = kindOf(el)
    const name = nameOf(el) || say.unnamed
    if (kind === 'file' || kind === 'secret') {
      if (now) sorted.ask.push(name)
      continue
    }
    // Choosing one radio button turns another off. Putting the chosen one back does both.
    if (now === 'false' && isRadio(el)) continue
    const quiet = isSaidAlready(change, changes)
    // What only came along (a total, the rest of the form of a customer they picked) is for the page to bring back.
    if (!change.sure && !quiet) continue
    const kept: Kept = { key: keyOf(el), name, before, now, words: inWords(el, say), stood, quiet }
    if (canGoBack(change) && found.get(kept.key) === el && !watch.wasRevealed(el)) sorted.put.push(kept)
    else if (!quiet) sorted.show.push(kept)
  }
  return sorted
}

function canGoBack({ el }: Change): boolean {
  const kind = kindOf(el)
  if (!nameOf(el) || isRow(el)) return false
  if (kind === 'text') return true
  // The hidden copy of a tick box is left to the widget, which is ticked itself.
  if (kind === 'hidden') return !['hidden', 'checkbox', 'radio'].includes(el.getAttribute('type') ?? '')
  // Outside a form, a tick or a drop-down usually acts at once: a filter, a setting. Never do that twice.
  return (kind === 'tick' || kind === 'choice') && el.closest('form') !== null
}

/** A hidden field beside its widget, or a control wrapped around another one, would only say the same thing twice. */
function isSaidAlready({ el }: Change, changes: Change[]): boolean {
  const widget = kindOf(el) === 'hidden' ? widgetOf(el) : null
  return changes.some((other) => other.sure && other.el !== el && (other.el === widget || el.contains(other.el)))
}

export const here = () => location.pathname + location.search + location.hash

/** What was typed on one page by one person, waiting for both to come back. */
export interface Memory {
  /** The version it was typed in. */
  from: string
  address: string
  owner: string | null
  put: Kept[]
  show: Kept[]
  place: Place | null
}

const KEY = 'stale-tab'

/** In this tab's own storage, which goes when the tab does. False when the browser won't store it. */
export function save(memories: Memory[]): boolean {
  try {
    if (memories.length > 0) sessionStorage.setItem(KEY, JSON.stringify(memories))
    else sessionStorage.removeItem(KEY)
    return true
  } catch {
    return false
  }
}

/** The page that wrote this may have had an older stale-tab in it, so take nothing for granted. */
export function takeOut(): Memory[] {
  let memories: unknown
  try {
    memories = JSON.parse(sessionStorage.getItem(KEY) ?? '[]')
  } catch {
    // Not ours, or storage is switched off: there is nothing to put back.
  }
  save([])
  if (!Array.isArray(memories)) return []
  return memories.filter((memory) => Array.isArray(memory?.put) && Array.isArray(memory?.show))
}
