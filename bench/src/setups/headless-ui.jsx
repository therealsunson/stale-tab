import {
  Checkbox,
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Field,
  Input,
  Label,
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Radio,
  RadioGroup,
  Switch,
  Textarea,
} from '@headlessui/react'
import { CITIES, COLORS } from '../record.js'
import { Shown, start, useRecord } from '../shown.jsx'

function App() {
  const [s, set] = useRecord('name', 'notes', 'color', 'subscribe', 'delivery', 'rush', 'city')
  const text = (key) => ({ value: s[key], onChange: (e) => set(key)(e.target.value) })
  return (
    <form>
      <Field>
        <Label>Name</Label>
        <Input name="name" {...text('name')} />
      </Field>
      <Field>
        <Label>Notes</Label>
        <Textarea name="notes" {...text('notes')} />
      </Field>
      <Field>
        <Label>Color</Label>
        <Listbox name="color" value={s.color} onChange={set('color')}>
          <ListboxButton>{COLORS.find(([v]) => v === s.color)[1]}</ListboxButton>
          <ListboxOptions anchor="bottom">
            {COLORS.map(([v, t]) => (
              <ListboxOption key={v} value={v}>
                {t}
              </ListboxOption>
            ))}
          </ListboxOptions>
        </Listbox>
      </Field>
      <Field>
        <Checkbox
          name="subscribe"
          checked={s.subscribe}
          onChange={set('subscribe')}
          as="span"
          style={{ display: 'inline-block', width: 16, height: 16, border: '1px solid' }}
        />
        <Label>Subscribe</Label>
      </Field>
      <RadioGroup name="delivery" aria-label="Delivery" value={s.delivery} onChange={set('delivery')}>
        {['pickup', 'courier'].map((d) => (
          <Field key={d}>
            <Radio value={d} style={{ display: 'inline-block', width: 16, height: 16, border: '1px solid' }} />
            <Label>{d === 'pickup' ? 'Pickup' : 'Courier'}</Label>
          </Field>
        ))}
      </RadioGroup>
      <Field>
        <Switch name="rush" checked={s.rush} onChange={set('rush')} style={{ width: 30, height: 16 }} />
        <Label>Rush</Label>
      </Field>
      <Field>
        <Label>City</Label>
        <Combobox name="city" value={s.city} onChange={(v) => set('city')(v ?? '')}>
          <ComboboxInput onChange={() => {}} />
          <ComboboxOptions anchor="bottom">
            {CITIES.map((c) => (
              <ComboboxOption key={c} value={c}>
                {c}
              </ComboboxOption>
            ))}
          </ComboboxOptions>
        </Combobox>
      </Field>
      <Shown state={s} />
    </form>
  )
}
export default start(App)
