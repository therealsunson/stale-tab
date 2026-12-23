import { COLORS } from '../record.js'
import { Shown, start, useRecord } from '../shown.jsx'

function App() {
  const [s, set] = useRecord('name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'priority', 'due')
  const text = (key) => ({ value: s[key], onChange: (e) => set(key)(e.target.value) })
  return (
    <form>
      <label>
        Name <input {...text('name')} />
      </label>
      <label>
        Notes <textarea {...text('notes')} />
      </label>
      <label>
        Quantity <input type="number" {...text('qty')} />
      </label>
      <label>
        Color{' '}
        <select {...text('color')}>
          {COLORS.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" checked={s.subscribe} onChange={(e) => set('subscribe')(e.target.checked)} /> Subscribe
      </label>
      <fieldset>
        <legend>Delivery</legend>
        {['pickup', 'courier'].map((d) => (
          <label key={d}>
            <input
              type="radio"
              name="delivery"
              value={d}
              checked={s.delivery === d}
              onChange={() => set('delivery')(d)}
            />{' '}
            {d === 'pickup' ? 'Pickup' : 'Courier'}
          </label>
        ))}
      </fieldset>
      <label>
        Priority{' '}
        <input
          type="range"
          min="0"
          max="10"
          value={s.priority}
          onChange={(e) => set('priority')(Number(e.target.value))}
        />
      </label>
      <label>
        Due <input type="date" {...text('due')} />
      </label>
      <Shown state={s} />
    </form>
  )
}
export default start(App)
