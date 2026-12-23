import {
  ChakraProvider,
  Checkbox,
  createListCollection,
  defaultSystem,
  Field,
  Input,
  NumberInput,
  Portal,
  RadioGroup,
  Select,
  Slider,
  Switch,
  Textarea,
} from '@chakra-ui/react'
import { COLORS } from '../record.js'
import { Shown, start, useRecord } from '../shown.jsx'

const colors = createListCollection({ items: COLORS.map(([value, label]) => ({ value, label })) })

function App() {
  const [s, set] = useRecord('name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'rush', 'priority')
  return (
    <ChakraProvider value={defaultSystem}>
      <form style={{ maxWidth: 400 }}>
        <Field.Root>
          <Field.Label>Name</Field.Label>
          <Input value={s.name} onChange={(e) => set('name')(e.target.value)} />
        </Field.Root>
        <Field.Root>
          <Field.Label>Notes</Field.Label>
          <Textarea value={s.notes} onChange={(e) => set('notes')(e.target.value)} />
        </Field.Root>
        <NumberInput.Root value={s.qty} onValueChange={(d) => set('qty')(d.value)}>
          <NumberInput.Label>Quantity</NumberInput.Label>
          <NumberInput.Input />
        </NumberInput.Root>
        <Select.Root collection={colors} value={[s.color]} onValueChange={(d) => set('color')(d.value[0])}>
          <Select.HiddenSelect />
          <Select.Label>Color</Select.Label>
          <Select.Control>
            <Select.Trigger>
              <Select.ValueText />
            </Select.Trigger>
          </Select.Control>
          <Portal>
            <Select.Positioner>
              <Select.Content>
                {colors.items.map((c) => (
                  <Select.Item key={c.value} item={c}>
                    {c.label}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select.Positioner>
          </Portal>
        </Select.Root>
        <Checkbox.Root checked={s.subscribe} onCheckedChange={(d) => set('subscribe')(!!d.checked)}>
          <Checkbox.HiddenInput />
          <Checkbox.Control />
          <Checkbox.Label>Subscribe</Checkbox.Label>
        </Checkbox.Root>
        <RadioGroup.Root value={s.delivery} onValueChange={(d) => set('delivery')(d.value)}>
          <RadioGroup.Label>Delivery</RadioGroup.Label>
          {['pickup', 'courier'].map((d) => (
            <RadioGroup.Item key={d} value={d}>
              <RadioGroup.ItemHiddenInput />
              <RadioGroup.ItemIndicator />
              <RadioGroup.ItemText>{d === 'pickup' ? 'Pickup' : 'Courier'}</RadioGroup.ItemText>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
        <Switch.Root checked={s.rush} onCheckedChange={(d) => set('rush')(d.checked)}>
          <Switch.HiddenInput />
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label>Rush</Switch.Label>
        </Switch.Root>
        <Slider.Root max={10} value={[s.priority]} onValueChange={(d) => set('priority')(d.value[0])}>
          <Slider.Label>Priority</Slider.Label>
          <Slider.Control>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumbs />
          </Slider.Control>
        </Slider.Root>
        <Shown state={s} />
      </form>
    </ChakraProvider>
  )
}
export default start(App)
