import { staleTab } from '../src/index.ts'
import { server } from './server.ts'

const byId = (id: string) => document.getElementById(id)!
const form = document.querySelector('form')!
const say = (text: string) => (byId('said').textContent = text)

const tab = staleTab({ version: String(server.version), quietAfter: 3_000 })

function drawForm(phone: string) {
  const email = `<label>Email <input name="email" type="email" value="dana@example.com" /></label>`
  form.innerHTML = `
    <label>Name <input name="name" value="Dana Ash" /></label>
    <label>Phone <input name="phone" value="${phone}" /></label>
    ${server.version > 1 ? email : ''}
    <label>Priority <select name="priority"><option>Low</option><option selected>Normal</option><option>High</option></select></label>
    <label>Photo <input name="photo" type="file" /></label>
    <label class="wide">Notes <textarea name="notes" rows="4"></textarea></label>
    <label class="tick"><input name="call" type="checkbox" /> Call back this week</label>`
}

/** Say where things stand: which version this is, whether there is a newer one, and what came back. */
function drawState() {
  const { next, after } = tab.getState()
  byId('release').textContent = `Release version ${Number(next ?? server.version) + 1}`
  document.body.classList.toggle('stale', next !== null)
  if (next) say(`Version ${next} is out. This tab still runs version ${server.version}.`)
  else if (after?.kept.length) say(`Updated to version ${server.version}. Put back: ${after.kept.join(', ')}.`)
  else say(`This tab runs version ${server.version}, the newest one.`)
}

byId('version').textContent = `version ${server.version}`
document.documentElement.style.setProperty('--hue', String([245, 155, 300, 50][(server.version - 1) % 4]))
byId('release').onclick = () => {
  server.release()
  void tab.check()
}
byId('colleague').onclick = () => say(`On the server, Dana’s number is now ${server.changePhone()}.`)
byId('plain').onclick = () => location.reload()
byId('over').onclick = () => {
  tab.stop()
  server.startOver()
  location.reload()
}

tab.subscribe(drawState)
drawState()
drawForm((await server.customer()).phone)
