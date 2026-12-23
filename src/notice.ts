import type { StaleTab } from './tab.ts'
import { ENGLISH, type Words } from './words.ts'

const STYLE = `
  section {
    all: initial; color-scheme: inherit;
    position: fixed; inset-block-end: 16px; inset-inline-end: 16px; z-index: 2147483647; box-sizing: border-box;
    width: max-content; max-width: min(380px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto;
    padding: 14px 16px; border-radius: 10px; font: 14px/1.45 system-ui, sans-serif;
    color: light-dark(#1c2024, #edeef0); background: light-dark(#fff, #1d2126);
    border: 1px solid light-dark(#c4cad1, #59616b); box-shadow: 0 6px 24px rgb(0 0 0 / 0.16);
  }
  section.quiet { padding: 0; border: 0; box-shadow: none; }
  p { margin: 0; }
  ul { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 8px; }
  li { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; align-items: start; }
  li b { font-weight: 600; }
  li span { grid-column: 1; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 8em; overflow: auto; }
  li button { grid-column: 2; grid-row: 1 / span 2; }
  div { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  button {
    font: inherit; padding: 5px 12px; border-radius: 7px; cursor: pointer; color: inherit; background: transparent;
    border: 1px solid light-dark(#8b949e, #7d8794);
  }
  button.main { color: light-dark(#fff, #0c1116); background: light-dark(#0b5cad, #8cc2ff); border-color: transparent; font-weight: 600; }
  button:focus-visible { outline: 3px solid light-dark(#0b5cad, #8cc2ff); outline-offset: 2px; }
  @media (pointer: coarse) { button { min-height: 44px; } }
  @media print { section { display: none; } }
`

type Child = Node | string

function make(tag: string, attributes: Record<string, string>, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag)
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value)
  el.append(...children)
  return el
}

function button(text: string, onClick: (button: HTMLElement) => void, attributes: Record<string, string> = {}) {
  const el = make('button', { type: 'button', part: 'button', ...attributes }, text)
  el.addEventListener('click', () => onClick(el))
  return el
}

const MAIN = { class: 'main', part: 'button main' }

/** Browsers only offer the clipboard on https, and not always there. The old way works on in-house sites as well. */
async function copy(text: string, root: ShadowRoot): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const box = document.createElement('textarea')
    box.value = text
    root.append(box)
    box.select()
    document.execCommand('copy')
    box.remove()
  }
}

/**
 * A small notice in the corner: a new version is ready, what a reload would clear, and what wasn't put back.
 *
 * It lives in its own `<stale-tab>` element, so your styles and its styles leave each other alone. It is light or dark
 * as the page is. To change more: `stale-tab::part(notice)`, `::part(button)` and `::part(main)`.
 */
export function showNotice(tab: StaleTab, words: Partial<Words> = {}): void {
  const say = { ...ENGLISH, ...words }
  const root = document.createElement('stale-tab').attachShadow({ mode: 'open' })
  const style = new CSSStyleSheet()
  style.replaceSync(STYLE)
  root.adoptedStyleSheets = [style]
  // It is there from the start, empty: screen readers only read out what changes in something they already know.
  const said = make('p', { 'aria-live': 'polite' })
  const box = make('section', { part: 'notice', class: 'quiet' }, said)
  root.append(box)
  document.documentElement.append(root.host)

  /** Where in the page the person was before they came to the notice. */
  let cameFrom: EventTarget | null = null
  box.addEventListener('focusin', ({ relatedTarget }) => {
    if (relatedTarget && !root.contains(relatedTarget as Node)) cameFrom = relatedTarget
  })

  let later: string | null = null
  let losing: string[] = []

  async function reload() {
    losing = await tab.reload()
    draw()
  }

  function markCopied(el: HTMLElement, name: string) {
    el.replaceChildren(say.copied)
    el.setAttribute('aria-label', `${say.copied} ${name}`)
  }

  function content(): [text: string, ...rest: Node[]] {
    const { next, reloading, away, after } = tab.getState()
    if (reloading) return [say.reloading]
    if (losing.length > 0) {
      const anyway = button(say.anyway, () => void tab.reload({ anyway: true }), MAIN)
      const cancel = button(say.cancel, () => {
        losing = []
        draw()
      })
      return [say.losing(losing), make('div', {}, anyway, cancel)]
    }
    if (after && after.left.length > 0) {
      const rows = after.left.map(({ name, text }) => {
        const row = make('li', {}, make('b', {}, name), make('span', {}, text || say.empty))
        const onCopy = (el: HTMLElement) => void copy(text, root).then(() => markCopied(el, name))
        if (text && text !== say.on && text !== say.off)
          row.append(button(say.copy, onCopy, { 'aria-label': `${say.copy} ${name}` }))
        return row
      })
      const close = button(say.close, () => tab.dismiss())
      return [say.left, make('ul', { 'aria-label': say.leftList }, ...rows), make('div', {}, close)]
    }
    if (next && next !== later) {
      const wait = button(say.later, () => {
        later = next
        draw()
      })
      const buttons = make(
        'div',
        {},
        button(say.reload, () => void reload(), MAIN),
        wait,
      )
      return [away ? say.away : say.ready, buttons]
    }
    return ['']
  }

  let shown = ''
  function draw() {
    const { next, reloading, away, after } = tab.getState()
    const now = JSON.stringify([next, reloading, away, after?.left, later, losing])
    if (now === shown) return
    shown = now
    const hadFocus = root.activeElement !== null
    const [text, ...rest] = content()
    said.textContent = text
    box.className = text ? '' : 'quiet'
    box.replaceChildren(said, ...rest)
    if (hadFocus) {
      const next = box.querySelector('button') ?? cameFrom
      if (next instanceof HTMLElement) next.focus({ preventScroll: true })
    }
  }

  tab.subscribe(draw)
  draw()
}
