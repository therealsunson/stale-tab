import { Checkbox, Label, RadioGroup, Select, Slider, Switch } from 'radix-ui'
import { COLORS } from '../record.js'
import { Shown, start, useRecord } from '../shown.jsx'

function App() {
  const [s, set] = useRecord('color', 'subscribe', 'delivery', 'rush', 'priority')
  return (
    <form>
      <Label.Root htmlFor="color">Color</Label.Root>
      <Select.Root name="color" value={s.color} onValueChange={set('color')}>
        <Select.Trigger id="color">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="popper">
            <Select.Viewport>
              {COLORS.map(([v, t]) => (
                <Select.Item key={v} value={v}>
                  <Select.ItemText>{t}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      <div>
        <Checkbox.Root id="subscribe" name="subscribe" checked={s.subscribe} onCheckedChange={set('subscribe')}>
          <Checkbox.Indicator>✓</Checkbox.Indicator>
        </Checkbox.Root>
        <Label.Root htmlFor="subscribe">Subscribe</Label.Root>
      </div>
      <RadioGroup.Root name="delivery" aria-label="Delivery" value={s.delivery} onValueChange={set('delivery')}>
        {['pickup', 'courier'].map((d) => (
          <div key={d}>
            <RadioGroup.Item id={d} value={d}>
              <RadioGroup.Indicator>•</RadioGroup.Indicator>
            </RadioGroup.Item>
            <Label.Root htmlFor={d}>{d === 'pickup' ? 'Pickup' : 'Courier'}</Label.Root>
          </div>
        ))}
      </RadioGroup.Root>
      <div>
        <Switch.Root id="rush" name="rush" checked={s.rush} onCheckedChange={set('rush')}>
          <Switch.Thumb>o</Switch.Thumb>
        </Switch.Root>
        <Label.Root htmlFor="rush">Rush</Label.Root>
      </div>
      <Slider.Root
        name="priority"
        value={[s.priority]}
        max={10}
        onValueChange={([v]) => set('priority')(v)}
        style={{ position: 'relative', display: 'flex', width: 200, height: 20 }}
      >
        <Slider.Track style={{ background: '#ccc', position: 'relative', flexGrow: 1 }}>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb aria-label="Priority" style={{ display: 'block', width: 16, height: 16, background: '#06c' }} />
      </Slider.Root>
      <Shown state={s} />
    </form>
  )
}
export default start(App)
