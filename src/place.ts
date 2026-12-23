import { byKey, keyOf } from './controls.ts'

/** Where the person was: how far the page and the boxes in it were scrolled, and where the cursor was. */
export interface Place {
  x: number
  y: number
  boxes: [path: string, left: number, top: number][]
  cursor: { key: string; from: number | null; to: number | null } | null
}

function pathTo(el: Element): string {
  const steps: string[] = []
  for (let node: Element | null = el; node && node !== document.documentElement; node = node.parentElement) {
    let nth = 1
    for (let before = node.previousElementSibling; before; before = before.previousElementSibling) nth++
    steps.unshift(`${node.localName}:nth-child(${nth})`)
  }
  return steps.join(' > ')
}

const isField = (el: unknown) => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement

/** `cameFrom` is where the focus was before: pressing Reload takes it out of the field they were typing in. */
export function currentPlace(cameFrom: EventTarget | null): Place {
  const boxes: Place['boxes'] = []
  for (const el of document.querySelectorAll('body *')) {
    if ((el.scrollTop > 0 || el.scrollLeft > 0) && boxes.length < 30)
      boxes.push([pathTo(el), el.scrollLeft, el.scrollTop])
  }
  const focused = [document.activeElement, cameFrom].find(isField) as HTMLInputElement | undefined
  let cursor: Place['cursor'] = null
  if (focused?.isConnected) {
    cursor = { key: keyOf(focused), from: focused.selectionStart, to: focused.selectionEnd }
  }
  return { x: scrollX, y: scrollY, boxes, cursor }
}

/**
 * Takes the person back there, as soon as the page is long enough. Call `step` until it returns true. The first thing
 * they do themselves ends it: nobody wants a page to jump under their hands.
 */
export function backTo(place: Place | null) {
  let theirs = false
  const stop = () => (theirs = true)
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
  for (const type of events) window.addEventListener(type, stop, { capture: true, passive: true, once: true })

  const page = document.scrollingElement ?? document.documentElement
  const { x, y, boxes, cursor: was } = place ?? { x: 0, y: 0, boxes: [], cursor: null }
  let toScroll: [find: () => Element | null, left: number, top: number][] = boxes.map(([path, left, top]) => [
    () => document.querySelector(path),
    left,
    top,
  ])
  if (x > 0 || y > 0) toScroll.push([() => page, x, y])
  let cursor = was

  return {
    /** `ready` says whether a field already holds what was typed in it, so the cursor can go back in. */
    step(ready: (key: string) => boolean): boolean {
      if (theirs) return true
      toScroll = toScroll.filter(([find, left, top]) => {
        const box = find()
        if (!box || box.scrollHeight - box.clientHeight < top || box.scrollWidth - box.clientWidth < left) return true
        box.scrollTo({ left, top, behavior: 'instant' })
        return false
      })
      const field = cursor && ready(cursor.key) ? byKey().get(cursor.key) : null
      if (cursor && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) {
        field.focus({ preventScroll: true })
        if (cursor.from !== null) field.setSelectionRange(cursor.from, cursor.to)
        cursor = null
      }
      return toScroll.length === 0 && cursor === null
    },
    stop() {
      for (const type of events) window.removeEventListener(type, stop, true)
    },
  }
}
