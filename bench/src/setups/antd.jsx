import { AutoComplete, Checkbox, DatePicker, Form, Input, InputNumber, Radio, Select, Slider, Switch } from 'antd'
import { CITIES, COLORS, pick } from '../record.js'
import { Shown, start } from '../shown.jsx'

function App() {
  const [form] = Form.useForm()
  const s = Form.useWatch([], form) ?? {}
  const first = pick(['name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'rush', 'priority', 'city'])
  return (
    <Form form={form} initialValues={{ ...first, qty: Number(first.qty) }} style={{ maxWidth: 400 }}>
      <Form.Item name="name" label="Name">
        <Input />
      </Form.Item>
      <Form.Item name="notes" label="Notes">
        <Input.TextArea />
      </Form.Item>
      <Form.Item name="qty" label="Quantity">
        <InputNumber />
      </Form.Item>
      <Form.Item name="color" label="Color">
        <Select options={COLORS.map(([value, label]) => ({ value, label }))} />
      </Form.Item>
      <Form.Item name="subscribe" valuePropName="checked">
        <Checkbox>Subscribe</Checkbox>
      </Form.Item>
      <Form.Item name="delivery" label="Delivery">
        <Radio.Group
          options={[
            { value: 'pickup', label: 'Pickup' },
            { value: 'courier', label: 'Courier' },
          ]}
        />
      </Form.Item>
      <Form.Item name="rush" label="Rush" valuePropName="checked">
        <Switch />
      </Form.Item>
      <Form.Item name="priority" label="Priority">
        <Slider max={10} ariaLabelForHandle="Priority" />
      </Form.Item>
      <Form.Item name="city" label="City">
        <AutoComplete options={CITIES.map((value) => ({ value }))} />
      </Form.Item>
      <Form.Item name="due" label="Due">
        <DatePicker />
      </Form.Item>
      <Shown state={{ ...s, qty: String(s.qty), due: s.due ? s.due.format('YYYY-MM-DD') : '' }} />
    </Form>
  )
}
export default start(App)
