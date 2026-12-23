import { Checkbox } from '@base-ui/react/checkbox'
import { Combobox } from '@base-ui/react/combobox'
import { Field } from '@base-ui/react/field'
import { NumberField } from '@base-ui/react/number-field'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { Select } from '@base-ui/react/select'
import { Slider } from '@base-ui/react/slider'
import { Switch } from '@base-ui/react/switch'
import { CITIES, COLORS } from '../record.js'
import { Shown, start, useRecord } from '../shown.jsx'

function App() {
  const [s, set] = useRecord('name', 'qty', 'color', 'subscribe', 'delivery', 'rush', 'priority', 'city')
  return (
    <form>
      <Field.Root name="name">
        <Field.Label>Name</Field.Label>
        <Field.Control value={s.name} onValueChange={set('name')} />
      </Field.Root>
      <Field.Root name="qty">
        <Field.Label>Quantity</Field.Label>
        <NumberField.Root value={Number(s.qty)} onValueChange={(v) => set('qty')(String(v))}>
          <NumberField.Input />
        </NumberField.Root>
      </Field.Root>
      <Field.Root name="color">
        <Field.Label nativeLabel={false} render={<div />}>
          Color
        </Field.Label>
        <Select.Root
          items={COLORS.map(([value, label]) => ({ value, label }))}
          value={s.color}
          onValueChange={set('color')}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                {COLORS.map(([v, t]) => (
                  <Select.Item key={v} value={v}>
                    <Select.ItemText>{t}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Field.Root>
      <label>
        <Checkbox.Root name="subscribe" checked={s.subscribe} onCheckedChange={set('subscribe')}>
          <Checkbox.Indicator>✓</Checkbox.Indicator>
        </Checkbox.Root>{' '}
        Subscribe
      </label>
      <RadioGroup name="delivery" aria-label="Delivery" value={s.delivery} onValueChange={set('delivery')}>
        {['pickup', 'courier'].map((d) => (
          <label key={d}>
            <Radio.Root value={d}>
              <Radio.Indicator>•</Radio.Indicator>
            </Radio.Root>{' '}
            {d === 'pickup' ? 'Pickup' : 'Courier'}
          </label>
        ))}
      </RadioGroup>
      <label>
        <Switch.Root name="rush" checked={s.rush} onCheckedChange={set('rush')}>
          <Switch.Thumb>o</Switch.Thumb>
        </Switch.Root>{' '}
        Rush
      </label>
      <Slider.Root name="priority" value={s.priority} max={10} onValueChange={set('priority')}>
        <Slider.Control style={{ width: 200, height: 20, display: 'flex' }}>
          <Slider.Track style={{ background: '#ccc', width: '100%', height: 6 }}>
            <Slider.Indicator />
            <Slider.Thumb aria-label="Priority" style={{ width: 16, height: 16, background: '#06c' }} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <Combobox.Root items={CITIES} value={s.city || null} onValueChange={(v) => set('city')(v ?? '')}>
        <label>
          City <Combobox.Input />
        </label>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(c) => (
                  <Combobox.Item key={c} value={c}>
                    {c}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      <Shown state={s} />
    </form>
  )
}
export default start(App)
