/**
 * This page has no server, so this plays one: it knows the published version and what is on file about the customer.
 * Everything else here is as it would be on a real site, the reload included.
 */
interface OnFile {
  version: number
  phone: string
}

const KEY = 'demo'
const PHONES = ['555-0100', '555-0142', '555-0187']

const file: OnFile = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') ?? { version: 1, phone: PHONES[0] }

function change(what: Partial<OnFile>): OnFile {
  Object.assign(file, what)
  sessionStorage.setItem(KEY, JSON.stringify(file))
  return file
}

export const server = {
  /** The version it handed out this page as. */
  version: file.version,
  release: () => change({ version: file.version + 1 }).version,
  changePhone: () => change({ phone: PHONES[(PHONES.indexOf(file.phone) + 1) % PHONES.length] }).phone,
  /** A record takes a moment to arrive. */
  customer: () => new Promise<{ phone: string }>((done) => setTimeout(() => done({ phone: file.phone }), 400)),
  startOver: () => sessionStorage.clear(),
}

window.fetch = async () => Response.json({ version: String(file.version) })
