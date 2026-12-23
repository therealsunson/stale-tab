import { useForm } from '@tanstack/react-form'
import { useEffect, useState } from 'react'
import { COLORS, pick, whenLoaded } from '../record.js'
import { Shown, start } from '../shown.jsx'

const KEYS = ['name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'due']

function App() {
  const [record, setRecord] = useState(() => pick(KEYS))
  useEffect(() => whenLoaded(KEYS, setRecord), [])
  const form = useForm({ defaultValues: record })
  const text = (f) => ({
    id: f.name,
    name: f.name,
    value: f.state.value,
    onBlur: f.handleBlur,
    onChange: (e) => f.handleChange(e.target.value),
  })
  return (
    <form>
      <form.Field name="name">
        {(f) => (
          <label>
            Name <input {...text(f)} />
          </label>
        )}
      </form.Field>
      <form.Field name="notes">
        {(f) => (
          <label>
            Notes <textarea {...text(f)} />
          </label>
        )}
      </form.Field>
      <form.Field name="qty">
        {(f) => (
          <label>
            Quantity <input type="number" {...text(f)} />
          </label>
        )}
      </form.Field>
      <form.Field name="color">
        {(f) => (
          <label>
            Color{' '}
            <select {...text(f)}>
              {COLORS.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        )}
      </form.Field>
      <form.Field name="subscribe">
        {(f) => (
          <label>
            <input
              type="checkbox"
              name={f.name}
              checked={f.state.value}
              onChange={(e) => f.handleChange(e.target.checked)}
            />{' '}
            Subscribe
          </label>
        )}
      </form.Field>
      <form.Field name="delivery">
        {(f) => (
          <fieldset>
            <legend>Delivery</legend>
            {['pickup', 'courier'].map((d) => (
              <label key={d}>
                <input
                  type="radio"
                  name={f.name}
                  value={d}
                  checked={f.state.value === d}
                  onChange={() => f.handleChange(d)}
                />{' '}
                {d === 'pickup' ? 'Pickup' : 'Courier'}
              </label>
            ))}
          </fieldset>
        )}
      </form.Field>
      <form.Field name="due">
        {(f) => (
          <label>
            Due <input type="date" {...text(f)} />
          </label>
        )}
      </form.Field>
      <form.Subscribe selector={(s) => s.values}>{(values) => <Shown state={values} />}</form.Subscribe>
    </form>
  )
}
export default start(App)
