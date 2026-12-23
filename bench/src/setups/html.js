import { COLORS, pick, whenLoaded } from '../record.js'

const KEYS = ['name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'priority', 'due']

export default function html(root) {
  const RECORD = pick(KEYS)
  root.innerHTML = `
    <form id="customer">
      <label>Name <input name="name" value="${RECORD.name}"></label>
      <label>Notes <textarea name="notes">${RECORD.notes}</textarea></label>
      <label>Quantity <input name="qty" type="number" value="${RECORD.qty}"></label>
      <label>Color <select name="color">${COLORS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <label><input name="subscribe" type="checkbox"> Subscribe</label>
      <fieldset><legend>Delivery</legend>
        <label><input name="delivery" type="radio" value="pickup" checked> Pickup</label>
        <label><input name="delivery" type="radio" value="courier"> Courier</label>
      </fieldset>
      <label>Priority <input name="priority" type="range" min="0" max="10" value="${RECORD.priority}"></label>
      <label>Due <input name="due" type="date"></label>
    </form>
    <output id="state"></output>`
  const form = root.querySelector('form')
  const show = () => {
    const f = Object.fromEntries(new FormData(form))
    root.querySelector('#state').textContent = JSON.stringify({
      ...f,
      priority: Number(f.priority),
      subscribe: f.subscribe === 'on',
    })
  }
  form.addEventListener('input', show)
  form.addEventListener('change', show)
  show()
  whenLoaded(KEYS, ({ subscribe, delivery, ...texts }) => {
    for (const key in texts) form.elements[key].value = texts[key]
    form.elements.subscribe.checked = subscribe
    form.elements.delivery.value = delivery
    show()
  })
}
