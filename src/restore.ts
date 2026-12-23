import { standsAround } from './around.ts'
import { here, type Kept, type Left, type Memory } from './carry.ts'
import { byKey, canTake, putBack, read } from './controls.ts'
import { backTo } from './place.ts'
import type { Watch } from './watch.ts'

/** How often to look while things may still go back, and while there is only waiting to do. */
const SOON = 100
const LATER = 500
/** How long fields get to turn up before the person is told what isn't back. */
const TELL_AFTER = 2_500
/** How long it goes on trying once the person is on the page: records can be slow to load. */
const GIVE_UP_AFTER = 20_000

interface Item extends Kept {
  tries: number
  state: 'waiting' | 'back' | 'theirs'
}

/**
 * Puts things back on the page after the reload, and keeps track of what is back and what isn't.
 *
 * A field only gets its text on the address it was typed at, while what stands around it is what stood there then, and
 * while it still shows what it showed before the person typed. A form often starts out empty and is filled in when its
 * record arrives, sometimes twice, so this keeps looking for a while.
 */
export function restore(memory: Memory, watch: Watch, owner: () => string | null, onNews: () => void) {
  let items: Item[] = memory.put.map((kept) => ({ ...kept, tries: 0, state: 'waiting' }))
  let toShow = memory.show
  const place = backTo(here() === memory.address ? memory.place : null)
  let began = Date.now()
  let arrived = 0
  let told = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  const waiting = () => items.filter((item) => item.state === 'waiting')

  const restoring = {
    from: memory.from,
    /** The names of what is back on the page. */
    kept: [] as string[],
    /** What isn't, for the person to see. */
    left: [] as Left[],
    begin: step,
    /** What to write down again if the page goes away first. */
    unfinished(): Memory | null {
      const put = waiting()
      return [...put, ...toShow].some((item) => !item.quiet) ? { ...memory, put, show: toShow, place: null } : null
    },
    stop() {
      clearTimeout(timer)
      place.stop()
      items = []
      toShow = []
    },
  }

  function tryToPutBack(item: Item, el: Element | null | undefined) {
    if (item.state === 'theirs') return
    if (!el || watch.wasRevealed(el)) return
    // It was back, and the person went on from there: sent it, say, which empties the field. In the first moments it is
    // more likely the page itself, still filling in its form.
    const isSettled = Date.now() - arrived > TELL_AFTER
    if (item.state === 'back' && (watch.wasTouched(el) || (isSettled && watch.wasUsed()))) {
      item.state = 'theirs'
      return
    }
    const shows = read(el)
    if (shows === item.now) {
      // The page may have brought it back by itself. It is still theirs.
      if (item.state === 'waiting' && item.tries === 0) watch.claim(el, item.before, item.stood, () => {})
      item.state = 'back'
    } else if (
      shows === item.before &&
      item.tries < 3 &&
      canTake(el, item.now) &&
      standsAround(el, item.stood, watch.own)
    ) {
      item.tries++
      watch.claim(el, item.before, item.stood, () => putBack(el, item.now))
      item.state = read(el) === item.now ? 'back' : 'waiting'
    } else {
      item.state = 'waiting'
    }
  }

  function tell(kept: string[], left: Left[]) {
    const news = JSON.stringify([kept, left])
    if (news === told) return
    told = news
    restoring.kept = kept
    restoring.left = left
    onNews()
  }

  function step() {
    const who = owner()
    if (memory.owner !== null && who !== memory.owner) {
      // Someone else sees none of it, ever. While nobody is signed in, it waits without a word.
      if (who !== null) restoring.stop()
      if (told) tell([], [])
      began = Date.now()
      if (who === null) timer = setTimeout(step, LATER)
      return
    }

    if (here() === memory.address) arrived ||= Date.now()
    const gaveUp = arrived > 0 && Date.now() - arrived > GIVE_UP_AFTER
    const isTrying = here() === memory.address && !gaveUp
    let settled = true
    if (isTrying) {
      const found = byKey()
      for (const item of items) tryToPutBack(item, found.get(item.key))
      settled = place.step((key) => items.every((item) => item.key !== key || item.state !== 'waiting'))
      // The page may bring something back by itself: a filter it keeps in the address, a total it works out.
      toShow = toShow.filter((kept) => {
        const el = found.get(kept.key)
        return !el || read(el) !== kept.now
      })
    } else if (gaveUp) {
      toShow = [...toShow, ...waiting()]
      items = items.filter((item) => item.state !== 'waiting')
      place.stop()
    }

    const notBack = [...waiting(), ...toShow]
    if (notBack.length === 0 || Date.now() - began > TELL_AFTER) {
      const kept = items.filter((item) => item.state !== 'waiting').map((item) => item.name)
      const left = notBack.filter((item) => !item.quiet).map((item) => ({ name: item.name, text: item.words }))
      tell(kept, left)
    }
    // What is back is watched as well: a page can set up the same record twice.
    if (notBack.length > 0 || !settled || (items.length > 0 && !gaveUp))
      timer = setTimeout(step, isTrying ? SOON : LATER)
  }

  return restoring
}

export type Restoring = ReturnType<typeof restore>
