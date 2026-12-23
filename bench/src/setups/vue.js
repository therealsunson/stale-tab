import { createApp, reactive } from 'vue'
import { COLORS, pick, whenLoaded } from '../record.js'

const KEYS = ['name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'priority', 'due']

export default (root) =>
  createApp({
    setup() {
      const s = reactive(pick(KEYS))
      whenLoaded(KEYS, (record) => Object.assign(s, record))
      return { s, COLORS }
    },
    template: `
      <form>
        <label>Name <input v-model="s.name"></label>
        <label>Notes <textarea v-model="s.notes"></textarea></label>
        <label>Quantity <input v-model="s.qty" type="number"></label>
        <label>Color <select v-model="s.color"><option v-for="[v, t] in COLORS" :value="v">{{ t }}</option></select></label>
        <label><input v-model="s.subscribe" type="checkbox"> Subscribe</label>
        <fieldset><legend>Delivery</legend>
          <label><input v-model="s.delivery" type="radio" value="pickup"> Pickup</label>
          <label><input v-model="s.delivery" type="radio" value="courier"> Courier</label>
        </fieldset>
        <label>Priority <input v-model.number="s.priority" type="range" min="0" max="10"></label>
        <label>Due <input v-model="s.due" type="date"></label>
        <output id="state">{{ JSON.stringify(s) }}</output>
      </form>`,
  }).mount(root)
