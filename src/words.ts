/** Everything it says, for another language or another tone. */
export interface Words {
  ready: string
  reload: string
  later: string
  reloading: string
  away: string
  losing: (names: string[]) => string
  anyway: string
  cancel: string
  left: string
  leftList: string
  empty: string
  copy: string
  copied: string
  close: string
  /** What to call something that has no name on the page. */
  unnamed: string
  /** What to call a page that is the server's answer to a sent form. */
  answer: string
  /** A tick box, ticked or not. */
  on: string
  off: string
}

export const ENGLISH: Words = {
  ready: 'A new version is ready.',
  reload: 'Reload',
  later: 'Later',
  reloading: 'Reloading…',
  away: 'The site isn’t answering. Try again in a moment.',
  losing: (names) => `Reloading will clear: ${names.join(', ')}.`,
  anyway: 'Reload anyway',
  cancel: 'Cancel',
  left: 'You’re on the new version. This wasn’t put back:',
  leftList: 'Not put back',
  empty: '(emptied)',
  copy: 'Copy',
  copied: 'Copied',
  close: 'Close',
  unnamed: 'something you typed',
  answer: 'this page’s answer to the form you sent',
  on: 'on',
  off: 'off',
}
