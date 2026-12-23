/**
 * What a person can change on a page, whoever built it: real form fields, and the widgets UI kits build themselves,
 * which are found by their ARIA roles.
 *
 *   text     a box to type in                               put back by setting its value
 *   choice   a real drop-down or slider                     put back by setting its value
 *   tick     a tick box, switch or radio button             put back by clicking it
 *   hidden   a field nobody sees, that a widget keeps in    put back by setting its value: it is there so the browser can
 *            step (Radix, MUI, React Aria, ...)             fill in the widget, and that is what we do
 *   widget   any other custom control                       can't be put back, its words can be shown
 *   editor   a rich text editor                             can't be put back, its words can be shown
 *   file     a chosen file                                  neither: browsers don't allow it
 *   secret   a password, a card number, a one-time code     neither: never stored
 */
export type Kind = 'text' | 'choice' | 'tick' | 'hidden' | 'widget' | 'editor' | 'file' | 'secret'

const EDITOR = '[contenteditable]:not([contenteditable="false"])'
export const CONTROL = `input, textarea, select, ${EDITOR}, [role="checkbox"], [role="switch"], [role="radio"], [role="slider"], [role="spinbutton"], [role="combobox"], [aria-haspopup="listbox"]`
const NOT_WORDS = `${CONTROL}, option, button, svg, style, script`

const BUTTONS = new Set(['submit', 'button', 'reset', 'image'])
const SECRET_NAME = /passw|passcode|passphrase|\bpwd\b|\bpin\b|cvv|cvc|\bssn\b|\botp\b|secret|card.?number/i
// Not `new-password`: sites put it on ordinary fields as well, to keep the browser from filling them in.
const SECRET_FILL = /^cc-|current-password|one-time-code/

/** Fields that have ever been a password box, even while a "show password" button makes them plain text. */
const passwords = new WeakSet<Element>()

export const tidy = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()
const role = (el: Element) => el.getAttribute('role')

function isSecret(el: HTMLInputElement): boolean {
  if (el.type === 'password') passwords.add(el)
  return (
    passwords.has(el) ||
    (el.getAttribute('autocomplete') ?? '').split(' ').some((word) => SECRET_FILL.test(word)) ||
    SECRET_NAME.test(el.name) ||
    SECRET_NAME.test(el.id)
  )
}

export function kindOf(el: Element): Kind | null {
  const unseen = () => (el as HTMLElement).tabIndex < 0 && el.closest('[aria-hidden="true"]') !== null
  if (el instanceof HTMLInputElement) {
    if (BUTTONS.has(el.type)) return null
    if (el.type === 'file') return 'file'
    if (isSecret(el)) return 'secret'
    if (el.type === 'hidden' || unseen()) return 'hidden'
    if (el.type === 'checkbox' || el.type === 'radio') return 'tick'
    // Only what a widget says itself. A box that a style sheet hides can be one the page shows later.
    if (el.hidden || el.style.display === 'none') return 'hidden'
    if (el.type === 'range') return 'choice'
    const suggests = /list|both/.test(el.getAttribute('aria-autocomplete') ?? '')
    return el.readOnly || suggests || role(el) === 'combobox' || el.hasAttribute('aria-haspopup') ? 'widget' : 'text'
  }
  if (el instanceof HTMLTextAreaElement) return unseen() ? 'hidden' : 'text'
  if (el instanceof HTMLSelectElement) return unseen() ? 'hidden' : 'choice'
  if (['checkbox', 'switch', 'radio'].includes(role(el) ?? '')) return 'tick'
  if (el.matches(EDITOR) && role(el) !== 'spinbutton') return 'editor'
  return 'widget'
}

export function controlsOnPage(): Element[] {
  const all = [...document.querySelectorAll(CONTROL)]
  return all.filter((el) => kindOf(el) !== null && !el.closest('[data-stale-tab="off"]'))
}

/** The control an event happened in, or the one its label belongs to, or the one wrapped in what was pressed. */
export function controlAt(target: EventTarget | undefined): Element | null {
  if (!(target instanceof Element)) return null
  const inside = target.querySelectorAll(CONTROL)
  const el = target.closest(CONTROL) ?? target.closest('label')?.control ?? (inside.length === 1 ? inside[0]! : null)
  // A label can belong to the hidden field of a widget. The person means the widget.
  return el && ((kindOf(el) === 'hidden' && widgetOf(el)) || el)
}

/** The words inside an element, leaving out the controls in it: a label's own words, not what is typed in its box. */
function wordsIn(node: Node, skip = NOT_WORDS): string {
  let words = ''
  for (const child of node.childNodes) {
    if (child instanceof Text) words += child.data
    else if (child instanceof Element && !child.matches(skip)) words += wordsIn(child, skip)
  }
  return words
}

/** Some drop-downs (react-select, Ant Design) write the choice beside an empty box. */
function wordsBeside(el: Element): string {
  let words = ''
  for (let box = el.parentElement, i = 0; box && i < 2; box = box.parentElement, i++) {
    if (box.querySelectorAll(CONTROL).length > 1) break
    words = tidy(wordsIn(box, `${NOT_WORDS}, label`))
  }
  return words
}

/** What a control holds now, as text, to compare with what it held before. */
export function read(el: Element): string {
  if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox' || el.type === 'radio') return String(el.checked)
    if (el.type === 'file') return [...(el.files ?? [])].map((file) => file.name).join(', ')
    if (isSecret(el)) return el.value ? 'filled in' : ''
    return el.value || (kindOf(el) === 'widget' ? wordsBeside(el) : '')
  }
  if (el instanceof HTMLTextAreaElement) return el.value
  if (el instanceof HTMLSelectElement) {
    return el.multiple ? JSON.stringify([...el.selectedOptions].map((option) => option.value)) : el.value
  }
  if (kindOf(el) === 'editor') return el.textContent
  const aria = ['aria-checked', 'aria-valuetext', 'aria-valuenow'].map((name) => el.getAttribute(name))
  return aria.find((value) => value !== null) ?? tidy(el.textContent)
}

/** What a control holds, in words a person can read and copy. */
export function inWords(el: Element, say: { on: string; off: string }): string {
  if (el instanceof HTMLSelectElement) return [...el.selectedOptions].map((option) => tidy(option.text)).join(', ')
  if (kindOf(el) === 'tick') return read(el) === 'true' ? (groupOf(el) && labelOf(el)) || say.on : say.off
  return el instanceof HTMLElement && kindOf(el) === 'editor' ? el.innerText.trim() : read(el)
}

const isVisible = (el: Element | null) => el !== null && el.matches(CONTROL) && (kindOf(el) ?? 'hidden') !== 'hidden'

/** The small box that a hidden field shares with the one widget it belongs to, or just the control itself. */
export function boxOf(el: Element): Element {
  if (kindOf(el) !== 'hidden') return el
  for (let box = el.parentElement, i = 0; box && i < 4; box = box.parentElement, i++) {
    const visible = [...box.querySelectorAll(CONTROL)].filter(isVisible).length
    if (visible > 0) return visible === 1 ? box : el
  }
  return el
}

/** The widget a hidden field belongs to: alone with it in a small box, or right before it. */
export function widgetOf(hidden: Element): Element | null {
  const box = boxOf(hidden)
  if (box !== hidden) return [...box.querySelectorAll(CONTROL)].find(isVisible)!
  const before = hidden.previousElementSibling
  return isVisible(before) ? before : null
}

/** Something the same for all controls of one widget: the parts of a date, a slider's handle and its field. */
export const fieldOf = (el: Element) => (role(el) === 'spinbutton' && el.closest('[role="group"]')) || labelOf(el) || el

/** The `<label>` that goes with it, or the `<legend>` of a group. */
const labelFor = (el: Element) =>
  (el as HTMLInputElement).labels?.[0] ??
  el.closest('label') ??
  el.querySelector(':scope > legend') ??
  (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`))

/** What a control is called on the page, or '' when nothing names it. */
export function labelOf(el: Element): string {
  const ids = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter((id) => id && id !== el.id)
  const named = ids.map((id) => document.getElementById(id)).filter((node) => node && !el.contains(node))
  const label = labelFor(el)
  const own =
    tidy(el.getAttribute('aria-label')) ||
    tidy(named.map((node) => wordsIn(node!)).join(' ')) ||
    tidy(label ? wordsIn(label) : '')
  if (!own && kindOf(el) === 'hidden') {
    const widget = widgetOf(el)
    return widget ? labelOf(widget) : ''
  }
  // The parts of a date box are called "month", "day" and "year": say whose.
  const group = role(el) === 'spinbutton' ? el.closest('[role="group"]') : null
  return tidy(`${group ? labelOf(group) : ''} ${own}`).replace(/[\s,:*]+$/, '')
}

/** A short number that stands for a text, to compare it without keeping it. */
export function fingerprint(text: string): number {
  let sum = 2166136261
  for (let i = 0; i < text.length; i++) sum = Math.imul(sum ^ text.charCodeAt(i), 16777619)
  return sum >>> 0
}

/** Names made up by code (`:r5:`, `mantine-k3x9`) come out different on the next load. */
const MADE_UP = /[:«»]|_r_|^mantine-/i
const isSteady = (name: string) => !/\d/.test(name) && !MADE_UP.test(name)

/** Does its name say which row of a list it is in (`items.0.price`)? Rows can move, so that is no way to find it again. */
export function isRow(el: Element): boolean {
  const name = el.getAttribute('name') ?? ''
  return /(^|[.[_-])\d+([\]._-]|$)/.test(name) && !MADE_UP.test(name)
}

export const isRadio = (el: Element) => el.matches('[type="radio"], [role="radio"]')

/** What a radio button is one of the choices for. */
function groupOf(el: Element): string {
  const group = isRadio(el) && el.closest('[role="radiogroup"], fieldset')
  return group ? labelOf(group) : ''
}

/** What to call it when talking to the person. A radio button goes by its group: "Delivery", with its own label as the choice. */
export const nameOf = (el: Element) =>
  groupOf(el) ||
  labelOf(el) ||
  tidy(el.getAttribute('placeholder')) ||
  el.getAttribute('name') ||
  (isSteady(el.id) ? el.id : '')

/** What a control IS, so the same one can be found again after the reload. Two controls can share a key: then neither is used. */
export function keyOf(el: Element): string {
  const label = labelOf(el)
  const name = el.getAttribute('name') ?? ''
  const option = isRadio(el) ? el.getAttribute('value') : null
  return JSON.stringify([
    el.localName,
    kindOf(el) === 'hidden',
    el.getAttribute('type') ?? role(el),
    label,
    el.getAttribute('placeholder'),
    label && !isSteady(name) ? '' : name,
    label || name || !isSteady(el.id) ? '' : el.id,
    option,
  ])
}

/** Every control on the page by its key; null where a key is used more than once. */
export function byKey(): Map<string, Element | null> {
  const found = new Map<string, Element | null>()
  for (const el of controlsOnPage()) {
    const key = keyOf(el)
    found.set(key, found.has(key) ? null : el)
  }
  return found
}

/** Can it take this value yet? A drop-down can't until its options have loaded. */
export function canTake(el: Element, value: string): boolean {
  if (!(el instanceof HTMLSelectElement)) return true
  const wanted: string[] = el.multiple ? JSON.parse(value) : [value]
  return wanted.every((one) => [...el.options].some((option) => option.value === one))
}

/** Change a control the way a person would, so the page's own code hears about it: enter it, change it, leave it. */
export function putBack(el: Element, value: string): void {
  if (kindOf(el) === 'tick') return (el as HTMLElement).click()
  const tell = (event: Event) => el.dispatchEvent(event)
  // Some number boxes (Chakra's) only listen once they have been entered.
  if (role(el) === 'spinbutton') tell(new FocusEvent('focusin', { bubbles: true }))
  if (el instanceof HTMLSelectElement && el.multiple) {
    const wanted: string[] = JSON.parse(value)
    for (const option of el.options) option.selected = wanted.includes(option.value)
  } else {
    // The browser's own setter: React replaces an input's `value` on the element itself, and would miss the change.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set?.call(el, value)
  }
  tell(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: value }))
  tell(new Event('change', { bubbles: true }))
  // Some number and date boxes only take what was typed when they are left.
  tell(new FocusEvent('blur'))
  tell(new FocusEvent('focusout', { bubbles: true }))
}
