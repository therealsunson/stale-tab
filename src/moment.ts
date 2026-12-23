/** Is something on the page that a reload would cut off: an open dialog, music, a video, a call? */
export function isInTheMiddle(): boolean {
  const dialogs = [...document.querySelectorAll('dialog[open], [aria-modal="true"]')]
  if (dialogs.some((dialog) => dialog.getClientRects().length > 0)) return true
  if (document.pictureInPictureElement || navigator.mediaSession?.playbackState === 'playing') return true
  return [...document.querySelectorAll<HTMLMediaElement>('audio, video')].some(
    (media) => !media.paused && !media.ended && !media.muted,
  )
}

/**
 * Would the page ask "Leave site?" if the person closed it now? Many pages do while something isn't saved, so ask them
 * the way the browser does. Only call this when a reload is about to follow.
 */
export function wouldAskToLeave(): boolean {
  const event = document.createEvent('BeforeUnloadEvent') as BeforeUnloadEvent
  event.initEvent('beforeunload', false, true)
  window.dispatchEvent(event)
  return event.defaultPrevented || Boolean(event.returnValue)
}
