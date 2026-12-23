<script>
  import { COLORS, pick, whenLoaded } from '../record.js'
  const KEYS = ['name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'priority', 'due']
  let s = $state(pick(KEYS))
  whenLoaded(KEYS, (record) => Object.assign(s, record))
</script>

<form>
  <label>Name <input bind:value={s.name} /></label>
  <label>Notes <textarea bind:value={s.notes}></textarea></label>
  <label>Quantity <input bind:value={s.qty} type="number" /></label>
  <label>Color <select bind:value={s.color}>{#each COLORS as [v, t]}<option value={v}>{t}</option>{/each}</select></label>
  <label><input bind:checked={s.subscribe} type="checkbox" /> Subscribe</label>
  <fieldset>
    <legend>Delivery</legend>
    <label><input bind:group={s.delivery} type="radio" value="pickup" /> Pickup</label>
    <label><input bind:group={s.delivery} type="radio" value="courier" /> Courier</label>
  </fieldset>
  <label>Priority <input bind:value={s.priority} type="range" min="0" max="10" /></label>
  <label>Due <input bind:value={s.due} type="date" /></label>
  <output id="state">{JSON.stringify(s)}</output>
</form>
