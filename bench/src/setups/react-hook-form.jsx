import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { COLORS, pick, whenLoaded } from '../record.js'
import { Shown, start } from '../shown.jsx'

const KEYS = ['name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'due']

function App() {
  const { register, watch, reset } = useForm({ defaultValues: pick(KEYS) })
  useEffect(() => whenLoaded(KEYS, reset), [])
  return (
    <form>
      <label>
        Name <input {...register('name', { required: true })} />
      </label>
      <label>
        Notes <textarea {...register('notes')} />
      </label>
      <label>
        Quantity <input type="number" {...register('qty')} />
      </label>
      <label>
        Color{' '}
        <select {...register('color')}>
          {COLORS.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" {...register('subscribe')} /> Subscribe
      </label>
      <fieldset>
        <legend>Delivery</legend>
        <label>
          <input type="radio" value="pickup" {...register('delivery')} /> Pickup
        </label>
        <label>
          <input type="radio" value="courier" {...register('delivery')} /> Courier
        </label>
      </fieldset>
      <label>
        Due <input type="date" {...register('due')} />
      </label>
      <Shown state={watch()} />
    </form>
  )
}
export default start(App)
