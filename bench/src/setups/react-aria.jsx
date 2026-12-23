import {
  Button,
  Checkbox,
  ComboBox,
  DateField,
  DateInput,
  DateSegment,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  NumberField,
  Popover,
  Radio,
  RadioGroup,
  Select,
  SelectValue,
  Slider,
  SliderThumb,
  SliderTrack,
  Switch,
  TextArea,
  TextField,
} from 'react-aria-components'
import { CITIES, COLORS } from '../record.js'
import { Shown, start, useRecord } from '../shown.jsx'

function App() {
  const [s, set] = useRecord(
    'name',
    'notes',
    'qty',
    'color',
    'subscribe',
    'delivery',
    'rush',
    'priority',
    'city',
    'due',
  )
  return (
    <form>
      <TextField value={s.name} onChange={set('name')}>
        <Label>Name</Label>
        <Input />
      </TextField>
      <TextField value={s.notes} onChange={set('notes')}>
        <Label>Notes</Label>
        <TextArea />
      </TextField>
      <NumberField value={Number(s.qty)} onChange={(v) => set('qty')(String(v))}>
        <Label>Quantity</Label>
        <Input />
      </NumberField>
      <Select value={s.color} onChange={set('color')}>
        <Label>Color</Label>
        <Button>
          <SelectValue />
        </Button>
        <Popover>
          <ListBox>
            {COLORS.map(([v, t]) => (
              <ListBoxItem key={v} id={v}>
                {t}
              </ListBoxItem>
            ))}
          </ListBox>
        </Popover>
      </Select>
      <Checkbox isSelected={s.subscribe} onChange={set('subscribe')}>
        Subscribe
      </Checkbox>
      <RadioGroup value={s.delivery} onChange={set('delivery')}>
        <Label>Delivery</Label>
        <Radio value="pickup">Pickup</Radio>
        <Radio value="courier">Courier</Radio>
      </RadioGroup>
      <Switch isSelected={s.rush} onChange={set('rush')}>
        Rush
      </Switch>
      <Slider value={s.priority} maxValue={10} onChange={set('priority')} style={{ width: 200 }}>
        <Label>Priority</Label>
        <SliderTrack style={{ position: 'relative', height: 20, background: '#ccc' }}>
          <SliderThumb style={{ width: 16, height: 16, top: 10, background: '#06c' }} />
        </SliderTrack>
      </Slider>
      <ComboBox selectedKey={s.city || null} onSelectionChange={(v) => set('city')(v ?? '')}>
        <Label>City</Label>
        <Input />
        <Popover>
          <ListBox>
            {CITIES.map((c) => (
              <ListBoxItem key={c} id={c}>
                {c}
              </ListBoxItem>
            ))}
          </ListBox>
        </Popover>
      </ComboBox>
      <DateField onChange={(v) => set('due')(v ? v.toString() : '')}>
        <Label>Due</Label>
        <DateInput>{(segment) => <DateSegment segment={segment} />}</DateInput>
      </DateField>
      <Shown state={s} />
    </form>
  )
}
export default start(App)
