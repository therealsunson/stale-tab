import { around, standsAround, type Around, type Own } from './around.ts'
import { controlAt, controlsOnPage, fieldOf, keyOf, kindOf, read, tidy, widgetOf } from './controls.ts'

/** Whatever changes this soon after a press or a key is taken as the person's doing. */
const RIGHT_AFTER = 150

const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
/** "92374" is still in "92374-1234", and "dana ash" in "Dana Ash Jr." */
const isStillIn = (typed: string, text: string) => letters(typed) !== '' && letters(text).includes(letters(typed))

// Not `change`: a text box only fires it when it is left, while the person is already busy with something else.
const DOINGS = ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup', 'input'] as const
/** By the time these are heard, the control has already changed. */
const ALREADY_CHANGED = new Set(['click', 'input'])

interface Mark {
  key: string
  now: string
  /**
   * False for what came along with something else the person did: a total that was worked out, or a whole form that
   * filled up because they picked another customer.
   */
  sure: boolean
}

export interface Change extends Omit<Mark, 'key'> {
  el: Element
  /** What it held before the person changed it. */
  before: string
  /** What stood around it when they started. */
  stood: Around
}

/**
 * Notices what the person changes on the page.
 *
 * Waiting for each control's own events is not enough: UI kits handle presses themselves and update their fields from
 * code. So every control is read right before the person does something, and again right after. What changed in between
 * is theirs; what changed at any other time (a record loading, a total being worked out) is the page's.
 */
export function watchPage(version = '') {
  /** What each control held before the person changed it. */
  let start = new Map<Element, string>()
  let changed = new Map<Element, Mark>()
  /** What each control held at the last look. */
  let held = new Map<Element, string>()
  const stood = new WeakMap<Element, Around>()
  /** Controls that only appeared because the person did something: they won't be there after a reload. */
  const revealed = new WeakSet<Element>()
  const touched = new WeakSet<Element>()
  /** Controls inside web components, which looking through the page doesn't find. */
  const inside = new Set<Element>()
  const frames = new Set<Element>()
  /** What the person has been busy with since the last look. */
  const recent = new Set<Element>()
  let last: Element | null = null
  /** Where the button went down. A drag can take its time, and all that changes until it is over is theirs. */
  let pressed: Element | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let address = ''
  let used = false
  let gone = false
  /** It is this library changing a control right now, not the person. */
  let isUs = false

  /** "v1.4.0", or the first part of a long build number. */
  const isVersion = (word: string) => word === version || (word.length > 4 && version.startsWith(word))

  const own: Own = {
    value: (el) => (changed.get(el)?.sure ? start.get(el)! : read(el)),
    /** Not a text that only repeats something the person typed or chose, nor one that names the version of the page. */
    text: (text) =>
      ![...changed.values()].some((mark) => mark.sure && tidy(mark.now) === text) &&
      !text.split(/[\s(),]+v?|^v/).some(isVersion),
  }

  function look(byPerson: boolean, alreadyChanged: Element | null = null) {
    for (const el of inside) if (!el.isConnected) inside.delete(el)
    const controls = new Map([...controlsOnPage(), ...inside].map((el) => [el, read(el)]))
    const theirs = (el: Element) => recent.has(el) || el === alreadyChanged || kindOf(el) === 'file'

    const moved = [...controls].filter(([el, now]) => held.has(el) && now !== held.get(el)).map(([el]) => el)
    /** Still what they typed, only tidied up when they left the box: "12" becomes "12.00". */
    const isTidied = (el: Element) => changed.has(el) && isStillIn(changed.get(el)!.now, controls.get(el)!)
    const others = moved.filter((el) => !theirs(el) && !isTidied(el) && kindOf(el) !== 'hidden')
    // One press that changes several fields is the page showing something else; if it only ticks boxes, it is "Select all".
    const alongside =
      moved.some(theirs) || (new Set(others.map(fieldOf)).size > 1 && others.some((el) => kindOf(el) !== 'tick'))

    const swapped = new Set(others.filter((el) => changed.has(el)).map(fieldOf)).size
    /**
     * Something they typed in, but what it holds now isn't theirs: the page shows the next customer there, or the draft
     * for another chat. What stands around it has changed as well then, or several of their fields at once.
     */
    const isOver = (el: Element, last: Mark, now: string) =>
      now !== last.now && !theirs(el) && (!standsAround(el, stood.get(el) ?? [], own) || (swapped > 1 && !isTidied(el)))

    const seen = new Map<Element, string>()
    const next = new Map<Element, Mark>()
    const fresh = new Map<string, Element>()
    /** Changed without being touched, so nobody has looked around it yet. */
    const alone: Element[] = []
    for (const [el, now] of controls) {
      const was = start.get(el)
      const last = changed.get(el)
      if (was === undefined) {
        // Only a person can choose a file, however the page hears about it.
        seen.set(el, kindOf(el) === 'file' ? '' : now)
        fresh.set(keyOf(el), el)
        if (byPerson && location.href === address) revealed.add(el)
      } else if (now !== was && (last ? !isOver(el, last, now) : byPerson || theirs(el))) {
        const mine = theirs(el)
        if (!last && !mine) alone.push(el)
        seen.set(el, was)
        next.set(el, { key: keyOf(el), now, sure: mine || (last?.sure ?? !alongside) })
      } else seen.set(el, now)
    }
    for (const [el, last] of changed) {
      if (el.isConnected) continue
      const again = fresh.get(last.key)
      if (again && read(again) === last.now) {
        // The page drew the same field anew, text and all.
        seen.set(again, start.get(el)!)
        next.set(again, last)
        stood.set(again, stood.get(el) ?? [])
        if (!revealed.has(el)) revealed.delete(again)
      } else if (last.sure && !['widget', 'hidden'].includes(kindOf(el) ?? 'hidden')) gone = true
    }
    start = seen
    changed = next
    held = controls
    for (const el of alone) stood.set(el, around(el, own))
    recent.clear()
  }

  /** Note that what a control holds now is the person's. */
  function mark(el: Element, before: string) {
    const now = read(el)
    start.set(el, before)
    held.set(el, now)
    changed.set(el, { key: keyOf(el), now, sure: true })
  }

  /** While someone types on in one field, that is all there is to look at. If they press Enter it can be gone at once. */
  function glance() {
    for (const el of recent) {
      const now = read(el)
      if (el.isConnected && now !== start.get(el)) changed.set(el, { key: keyOf(el), now, sure: true })
    }
  }

  function onDoing(event: Event) {
    if (!event.isTrusted || isUs) return
    used = true
    const target = event.composedPath()[0]
    const el = controlAt(target)
    if (el) {
      touched.add(el)
      if (!start.has(el)) {
        // It appeared since we last looked, and is being typed in already.
        start.set(el, read(el))
        held.set(el, read(el))
        if (timer !== undefined && location.href === address) revealed.add(el)
      }
      if (el.getRootNode() instanceof ShadowRoot && !inside.has(el)) {
        inside.add(el)
        revealed.add(el)
      }
      // The same box may stand among something else by now: the next chat.
      const isElsewhere = el !== last && !standsAround(el, stood.get(el) ?? [], own)
      if (!changed.has(el) || isElsewhere) stood.set(el, around(el, own))
    }
    const isRelease = event.type === 'pointerup'
    if (isRelease && pressed) recent.add(pressed)
    // Every new press gets its own look, so that what the one before it did isn't taken for its doing.
    if (timer === undefined) look(isRelease, ALREADY_CHANGED.has(event.type) ? el : null)
    else if (event.type === 'pointerdown' || el !== last) look(true)
    else glance()
    last = el
    if (el) recent.add(el)
    if (event.type === 'pointerdown') pressed = el
    if (event.type === 'pointerdown' || event.type === 'keydown') address = location.href
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      look(true)
    }, RIGHT_AFTER)
  }

  /** Pressing inside an embedded frame takes the focus there, and we can't see what is done in it. */
  function onBlur() {
    setTimeout(() => {
      if (document.activeElement instanceof HTMLIFrameElement) frames.add(document.activeElement)
    })
  }

  for (const type of DOINGS) window.addEventListener(type, onDoing, true)
  window.addEventListener('blur', onBlur)
  look(false)

  return {
    changes(): Change[] {
      look(timer !== undefined)
      return [...changed].map(([el, mark]) => ({ el, before: start.get(el)!, stood: stood.get(el) ?? [], ...mark }))
    },
    /** Could something the person did be missing from `changes()`? A step of a form that is no longer on screen, or an embedded frame. */
    mayMiss: () => gone || [...frames].some((frame) => frame.isConnected),
    wasRevealed: (el: Element) =>
      revealed.has(el) || (timer !== undefined && !start.has(el) && location.href === address),
    /** Has the person done anything on this page yet? */
    wasUsed: () => used,
    wasTouched: (el: Element) => touched.has(el),
    own,
    /** Make a change that is the person's, though code makes it: their text, put back after a reload. */
    claim(el: Element, before: string, around: Around, change: () => void) {
      // The widget that a hidden field belongs to follows by itself, a moment later. That is theirs as well.
      const widget = kindOf(el) === 'hidden' && widgetOf(el)
      if (widget && !changed.has(widget)) mark(widget, read(widget))
      isUs = true
      change()
      isUs = false
      mark(el, before)
      stood.set(el, around)
    },
    /** Everything so far has been saved. */
    saved() {
      look(false)
      start = new Map([...start.keys()].map((el) => [el, read(el)]))
      changed = new Map()
      gone = false
    },
    stop() {
      for (const type of DOINGS) window.removeEventListener(type, onDoing, true)
      window.removeEventListener('blur', onBlur)
      clearTimeout(timer)
    },
  }
}

export type Watch = ReturnType<typeof watchPage>
