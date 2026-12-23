import { here, save, sortOut, takeOut, type Left } from './carry.ts'
import { isInTheMiddle, wouldAskToLeave } from './moment.ts'
import { currentPlace } from './place.ts'
import { restore, type Restoring } from './restore.ts'
import { isNewer, versionIn } from './version.ts'
import { watchPage, type Watch } from './watch.ts'
import { ENGLISH, type Words } from './words.ts'

const MINUTE = 60_000

export interface StaleTabOptions {
  /** The version this page was built as. Not needed with the Vite plugin, which stamps the page with it. */
  version?: string
  /** Where the published version is: a small file holding `{"version": "1.4.2"}`. `/version.json` unless you say otherwise. */
  url?: string
  /** How often to ask, in milliseconds. Every 5 minutes unless you say otherwise. */
  every?: number
  /**
   * How long a tab has to be in the background before it reloads by itself, in milliseconds. 5 minutes unless you say
   * otherwise; `false` means it never does, and only the person's Reload counts.
   */
  quietAfter?: number | false
  /** Return true while a reload would interrupt something the page alone knows about: an upload, a drawing, a wizard. */
  busy?: () => boolean
  /**
   * Who is signed in, or null while nobody is. What one person typed is then never shown to another, and waits without
   * a word until they are back.
   */
  owner?: () => string | null | undefined
  /** Runs right before a reload. It is waited for, at most 10 seconds. */
  beforeReload?: () => unknown
  /** What to say instead of the English words. */
  words?: Partial<Words>
}

export interface StaleTabState {
  /** The version this tab is running. */
  running: string
  /** A newer version, once one is published. */
  next: string | null
  reloading: boolean
  /** The person asked to reload and the site didn't answer, so the page was left as it is. */
  away: boolean
  /** After a reload onto a new version: what is back, and what isn't, to show the person. */
  after: { from: string; kept: string[]; left: Left[] } | null
}

export interface StaleTab {
  getState(): StaleTabState
  subscribe(listener: () => void): () => void
  /** Ask for the published version now. */
  check(): Promise<void>
  /**
   * The person asked to reload. If that would lose something (a chosen file, a password), nothing happens and you get
   * the names of it: ask them, then call it again with `{ anyway: true }`.
   */
  reload(options?: { anyway?: boolean }): Promise<string[]>
  /** Your page has saved what was typed, so the tab is free to reload by itself again. */
  saved(): void
  /** The person has seen what wasn't put back. */
  dismiss(): void
  /** Leaves the page alone from now on. */
  stop(): void
}

/** The same, with what only this package uses. */
interface ThisTab extends StaleTab {
  start(): void
  /** Adds what a script or a component asks for. The function you get back takes it away again. */
  ask(options: StaleTabOptions): () => void
}

let tab: ThisTab | undefined

/** A page is one tab, however many scripts and components ask about it: two would overwrite each other's notes. */
export const thisTab = (): ThisTab => (tab ??= createTab())

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/**
 * Is the page there to go to? A laptop may have gone offline since, the server may be restarting, or it may want them to
 * sign in first. This also puts a fresh copy in the browser's cache.
 */
async function askForPage(): Promise<'there' | 'elsewhere' | 'away'> {
  try {
    const answer = await request(location.href, { headers: { accept: 'text/html' }, cache: 'reload' })
    if (answer.status >= 500) return 'away'
    return answer.ok && !answer.redirected ? 'there' : 'elsewhere'
  } catch {
    return 'away'
  }
}

const request = (url: string | URL, init: RequestInit) =>
  fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(10_000), ...init })

/** Newer browsers only. */
const navigation = () => (window as { navigation?: EventTarget }).navigation

const SENT = 'stale-tab:sent'

/** A form was sent, so the next page may be the server's answer to it. */
function noteSent(): void {
  try {
    sessionStorage.setItem(SENT, '1')
  } catch {
    // No storage, no reload by itself either.
  }
}

/** Is this page the server's answer to a sent form? Then asking for the address again gives another page. */
function isAnswerToForm(): boolean {
  try {
    const wasSent = sessionStorage.getItem(SENT) !== null
    sessionStorage.removeItem(SENT)
    // Sites that send people on to a page of its own after a form don't have this problem.
    const [load] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    return wasSent && !load?.redirectCount
  } catch {
    return false
  }
}

function createTab(): ThisTab {
  const onServer = typeof document === 'undefined'
  const stamp = onServer ? null : document.querySelector<HTMLMetaElement>('meta[name="stale-tab"]')
  const asked = new Set<StaleTabOptions>()
  let options: StaleTabOptions = {}
  let running = stamp?.content ?? ''
  /** Where the version file is. */
  let file = ''

  let state: StaleTabState = { running, next: null, reloading: false, away: false, after: null }
  const listeners = new Set<() => void>()
  function set(change: Partial<StaleTabState>) {
    state = { ...state, ...change }
    for (const listener of [...listeners]) listener()
  }

  let watch: Watch | undefined
  let asking: ReturnType<typeof setInterval> | undefined
  let quiet: ReturnType<typeof setTimeout> | undefined
  let restoring: Restoring[] = []
  let hiddenSince = 0
  let askedAt = 0
  let hasWarned = false
  let isAnswer = false
  let leaving = false
  let unloads = 0
  /** Where the focus was before it went to where it is now: the field they were typing in, before they pressed Reload. */
  let cameFrom: EventTarget | null = null

  /** The tab is busy while anyone says so, and every `beforeReload` runs. For the rest, the last one given counts. */
  function addUp() {
    const all = [...asked]
    options = Object.assign({}, ...all, {
      busy: () => all.some((one) => one.busy?.()),
      beforeReload: () => Promise.all(all.map((one) => one.beforeReload?.())),
    })
  }

  async function check() {
    if (!watch || !running) return
    askedAt = Date.now()
    try {
      const url = new URL(file)
      url.searchParams.set('t', String(Date.now()))
      const answer = await request(url, { cache: 'no-store' })
      const version = answer.ok ? versionIn(await answer.text()) : null
      if (version !== null) {
        const next = isNewer(version, running) ? version : null
        if (next !== state.next) set({ next })
      } else if (answer.status < 500 && !hasWarned) {
        hasWarned = true
        console.warn(`stale-tab: there is no version in ${file}, so this tab will not notice new releases.`)
      }
    } catch {
      // Offline. Ask again later.
    }
    considerReloading()
  }

  const owner = () => options.owner?.() ?? null
  /** What the last reload couldn't put back yet. */
  const unfinished = () => restoring.map((one) => one.unfinished()).filter((memory) => memory !== null)

  /** What the person did on this page, sorted by what a reload does to it. */
  function sorted() {
    const say = { ...ENGLISH, ...options.words }
    const all = sortOut(watch!, say)
    if (isAnswer) all.ask.push(say.answer)
    return all
  }

  /** Write down everything worth keeping. False if the browser won't store it. */
  function remember(): boolean {
    const { put, show } = sorted()
    const place = currentPlace(cameFrom)
    return save([...unfinished(), { from: running, address: here(), owner: owner(), put, show, place }])
  }

  function isFree(): boolean {
    if (options.busy?.() || isInTheMiddle() || watch!.mayMiss()) return false
    const { show, ask } = sorted()
    return show.length === 0 && ask.length === 0 && !wouldAskToLeave()
  }

  /** Reload without asking, if nobody is looking and nothing would be lost. */
  function considerReloading() {
    clearTimeout(quiet)
    const { quietAfter = 5 * MINUTE } = options
    if (!watch || !state.next || state.reloading || quietAfter === false || document.visibilityState !== 'hidden')
      return
    const left = hiddenSince + quietAfter - Date.now()
    quiet = setTimeout(considerReloading, left > 0 ? left : MINUTE)
    if (left <= 0 && mayTryAgain(state.next) && isFree()) void reloadQuietly()
  }

  async function reloadQuietly() {
    if ((await askForPage()) === 'there') await leave(true)
  }

  async function leave(byItself: boolean) {
    set({ reloading: true, away: false })
    if (!byItself && (await askForPage()) === 'away') return set({ reloading: false, away: true })
    const getReady = async () => options.beforeReload?.()
    await Promise.race([
      getReady().catch((error) => console.error('stale-tab: beforeReload failed', error)),
      wait(10_000),
    ])
    if (byItself && (document.visibilityState !== 'hidden' || !isFree())) {
      set({ reloading: false })
      considerReloading()
      return
    }
    if (!remember() && byItself) return set({ reloading: false })
    if (byItself) noteTry(state.next!)
    goNow()
    setTimeout(() => set({ reloading: false }), 10_000)
  }

  /** Until the new page arrives the person can go on typing: it is all written down again as this one goes. */
  function goNow() {
    leaving = true
    unloads = 0
    window.addEventListener('beforeunload', onUnload)
    // `location.reload()` would send a form again without a word if this page is the answer to one. Going to the same
    // address never does, but goes nowhere if there is a # in it.
    if (isAnswer || !location.href.includes('#')) location.replace(location.href.split('#')[0]!)
    else location.reload()
  }

  /** If the page asked "Leave site?" and they stayed, the next time it goes away is not our reload. */
  function onUnload(event: Event) {
    if (event.isTrusted && ++unloads > 1) leaving = false
  }

  function onFocus({ relatedTarget }: FocusEvent) {
    cameFrom = relatedTarget
  }

  function onSubmit({ target, submitter, defaultPrevented }: SubmitEvent) {
    const method = submitter?.getAttribute('formmethod') ?? (target as HTMLFormElement).getAttribute('method')
    if (!defaultPrevented && method?.toLowerCase() === 'post') noteSent()
  }

  /** The same for a form that a script sends, which makes no submit event. */
  function onNavigate(event: Event) {
    if ((event as Event & { formData?: FormData | null }).formData) noteSent()
  }

  function onLeave() {
    if (leaving) remember()
    else save(unfinished())
  }

  function onVisibility() {
    if (document.visibilityState === 'hidden') {
      hiddenSince = Date.now()
      considerReloading()
    } else {
      clearTimeout(quiet)
      if (Date.now() - askedAt > MINUTE / 2) void check()
    }
  }

  /** Vite says a part of the page couldn't be loaded. After a release that is because it no longer exists. */
  function onMissingFile(event: Event) {
    const { show, ask } = sorted()
    const reason = `missing file in ${running}`
    if (!navigator.onLine || state.reloading || show.length > 0 || ask.length > 0) return
    if (!mayTryAgain(reason) || !remember()) return
    event.preventDefault()
    noteTry(reason)
    goNow()
  }

  function onNews() {
    const kept = restoring.flatMap((one) => one.kept)
    const left = restoring.flatMap((one) => one.left)
    set({ after: { from: restoring.at(-1)!.from, kept, left } })
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    check,
    async reload({ anyway = false } = {}) {
      if (!watch || state.reloading) return []
      const { put, show, ask } = sorted()
      const typed = [...unfinished().flatMap((memory) => [...memory.put, ...memory.show]), ...put, ...show]
      const losing = remember() ? ask : [...ask, ...typed.filter((kept) => !kept.quiet).map((kept) => kept.name)]
      save(unfinished())
      if (losing.length > 0 && !anyway) return losing
      await leave(false)
      return []
    },
    saved: () => watch?.saved(),
    dismiss() {
      for (const one of restoring) if (one.left.length > 0) one.stop()
      set({ after: null })
    },
    ask(mine) {
      asked.add(mine)
      addUp()
      return () => {
        asked.delete(mine)
        addUp()
      }
    },
    start() {
      if (onServer || watch) return
      running = options.version ?? running
      // Worked out now: the page's own address can change without a reload, and a relative one would then lead elsewhere.
      file = new URL(options.url ?? stamp?.dataset.url ?? '/version.json', document.baseURI).href
      if (!running && !stamp) console.warn('stale-tab: no version given, so this tab will not notice new releases.')
      watch = watchPage(running)
      set({ running })
      isAnswer = isAnswerToForm()
      if (document.visibilityState === 'hidden') hiddenSince = Date.now()
      document.addEventListener('visibilitychange', onVisibility)
      window.addEventListener('online', check)
      window.addEventListener('pagehide', onLeave)
      window.addEventListener('vite:preloadError', onMissingFile)
      window.addEventListener('focusin', onFocus)
      window.addEventListener('submit', onSubmit)
      navigation()?.addEventListener('navigate', onNavigate)
      asking = setInterval(check, options.every ?? 5 * MINUTE)
      restoring = takeOut().map((memory) => restore(memory, watch!, owner, onNews))
      for (const one of restoring) one.begin()
      void check()
    },
    stop() {
      if (!watch) return
      watch.stop()
      watch = undefined
      set({ next: null, away: false, after: null })
      for (const one of restoring) one.stop()
      clearInterval(asking)
      clearTimeout(quiet)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', check)
      window.removeEventListener('pagehide', onLeave)
      window.removeEventListener('vite:preloadError', onMissingFile)
      window.removeEventListener('focusin', onFocus)
      window.removeEventListener('submit', onSubmit)
      navigation()?.removeEventListener('navigate', onNavigate)
    },
  }
}

const TRIES = 'stale-tab:tries'

function tries(version: string): { version: string; count: number; at: number } {
  try {
    const last = JSON.parse(sessionStorage.getItem(TRIES) ?? 'null')
    if (last?.version === version) return last
  } catch {
    // Unreadable: start counting again.
  }
  return { version, count: 0, at: 0 }
}

/** If the page is still the old one after a reload, a cache is handing it out. Try again after 10 minutes, then an hour, then stop. */
function mayTryAgain(version: string): boolean {
  const { count, at } = tries(version)
  const pause = [0, 10 * MINUTE, 60 * MINUTE][count]
  return pause !== undefined && Date.now() - at >= pause
}

function noteTry(version: string): void {
  try {
    sessionStorage.setItem(TRIES, JSON.stringify({ version, count: tries(version).count + 1, at: Date.now() }))
  } catch {
    // No storage, no reload by itself either: there would be nowhere to keep what was typed.
  }
}
