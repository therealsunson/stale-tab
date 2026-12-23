import '@mantine/core/styles.css'
import {
  Autocomplete,
  Checkbox,
  MantineProvider,
  NumberInput,
  Radio,
  Select,
  Slider,
  Switch,
  Textarea,
  TextInput,
} from '@mantine/core'
import { CITIES, COLORS } from '../record.js'
import { Shown, start, useRecord } from '../shown.jsx'

function App() {
  const [s, set] = useRecord('name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'rush', 'priority', 'city')
  return (
    <MantineProvider>
      <form style={{ maxWidth: 400 }}>
        <TextInput label="Name" value={s.name} onChange={(e) => set('name')(e.currentTarget.value)} />
        <Textarea label="Notes" value={s.notes} onChange={(e) => set('notes')(e.currentTarget.value)} />
        <NumberInput label="Quantity" value={s.qty} onChange={(v) => set('qty')(String(v))} />
        <Select
          label="Color"
          data={COLORS.map(([value, label]) => ({ value, label }))}
          value={s.color}
          onChange={set('color')}
          allowDeselect={false}
        />
        <Checkbox label="Subscribe" checked={s.subscribe} onChange={(e) => set('subscribe')(e.currentTarget.checked)} />
        <Radio.Group label="Delivery" value={s.delivery} onChange={set('delivery')}>
          <Radio value="pickup" label="Pickup" />
          <Radio value="courier" label="Courier" />
        </Radio.Group>
        <Switch label="Rush" checked={s.rush} onChange={(e) => set('rush')(e.currentTarget.checked)} />
        <Slider thumbLabel="Priority" max={10} value={s.priority} onChange={set('priority')} />
        <Autocomplete label="City" data={CITIES} value={s.city} onChange={set('city')} />
        <Shown state={s} />
      </form>
    </MantineProvider>
  )
}
export default start(App)
