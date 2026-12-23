import { CONTROL, fingerprint, kindOf, tidy, boxOf } from './controls.ts'

/**
 * What stands around a field: the text near it, and what the other fields hold, nearest first.
 *
 * One address can show many things: whichever customer was picked from a list, whichever chat is open. After a reload
 * that can be another one, with a field of the same name. So a field only gets its text back when what stands around it
 * is what stood there when the person started typing. Only fingerprints are kept, never the text itself.
 *
 * A page can also say what is open: `<form data-stale-tab-record="customer 5">`. Then that is all that counts.
 */
export type Around = Level[]

interface Level {
  words: number[]
  values: number[]
}

const RECORD = 'data-stale-tab-record'

/** Enough to know what a field is about, and the most worth looking at. */
const ENOUGH = 6
const MOST = 40

/** Elements that say the same whatever the page shows, or something else every time. */
const SAYS_NOTHING =
  'button, nav, output, svg, script, style, noscript, template, stale-tab, [role="alert"], [role="status"], [aria-live], [class*="error" i], [class*="invalid" i]'
/** "2 minutes ago", "5m", "10:41". */
const A_TIME = /\d:\d\d|\b(ago|now|today|yesterday)\b|^\d+ ?(s|m|min|h|hr|d|w|mo|y)$/i

/** What on the page is the page's own, and what is the person's doing: none of that will be there after a reload. */
export interface Own {
  value(el: Element): string
  text(text: string): boolean
}

/** What is hidden, or floats over the page: an open calendar, a menu that was left behind, a message that just came up. */
function isAside(el: Element): boolean {
  const { display, visibility, position } = getComputedStyle(el)
  return display === 'none' || visibility === 'hidden' || position === 'absolute' || position === 'fixed'
}

const size = ({ words, values }: Level) => words.length + values.length

function listen(node: Node, to: Level, inLabel: boolean, own: Own): void {
  if (size(to) >= MOST) return
  if (node instanceof Text) {
    const text = tidy(node.data)
    if (text && !inLabel && !A_TIME.test(text) && own.text(text)) to.words.push(fingerprint(text))
  } else if (node instanceof Element) {
    const kind = node.matches(CONTROL) ? kindOf(node) : null
    if (kind === 'text' || kind === 'choice' || kind === 'widget') {
      const value = own.value(node)
      if (value && !A_TIME.test(value)) to.values.push(fingerprint(value))
    } else if (!kind && !node.matches(SAYS_NOTHING) && !isAside(node)) {
      for (const child of node.childNodes) listen(child, to, inLabel || node.matches('label'), own)
    }
  }
}

export function around(el: Element, own: Own): Around {
  const record = el.closest(`[${RECORD}]`)?.getAttribute(RECORD)
  if (record) return [{ words: [fingerprint(record)], values: [] }]
  const levels: Around = []
  const said: Level = { words: [], values: [] }
  let inner = boxOf(el)
  for (let box = inner.parentElement; box && size(said) < ENOUGH; inner = box, box = box.parentElement) {
    if (box === document.documentElement) break
    const before = size(said)
    for (const node of box.childNodes) if (node !== inner) listen(node, said, box.matches('label'), own)
    if (size(said) > before) levels.push({ words: [...said.words], values: [...said.values] })
  }
  return levels
}

const isAllIn = (then: number[], now: number[]) => then.every((one) => now.includes(one))

/**
 * Does the same still stand around it? All of it has to be there again. Two customers can have nearly everything in
 * common, so when anything at all is different the text is better shown than put back.
 */
export function standsAround(el: Element, then: Around, own: Own): boolean {
  const now = around(el, own)
  return then.every((level) => {
    // Compare with as much of the page as it was, not with a list elsewhere on it that names everyone.
    const near = now.find((one) => size(one) >= size(level))
    return (
      near !== undefined &&
      size(near) <= 2 * size(level) + 2 &&
      isAllIn(level.words, near.words) &&
      isAllIn(level.values, near.values)
    )
  })
}
