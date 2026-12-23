import 'react-datepicker/dist/react-datepicker.css'
import DatePicker from 'react-datepicker'
import { useState } from 'react'
import { NumericFormat } from 'react-number-format'
import Select from 'react-select'
import { COLORS } from '../record.js'
import { Shown, start, useRecord } from '../shown.jsx'

const options = COLORS.map(([value, label]) => ({ value, label }))

function App() {
  const [s, set] = useRecord('qty', 'color')
  const [due, setDue] = useState(null)
  return (
    <form>
      <label>
        Quantity <NumericFormat thousandSeparator value={s.qty} onValueChange={(v) => set('qty')(v.value)} />
      </label>
      <label htmlFor="color">Color</label>
      <Select
        inputId="color"
        options={options}
        value={options.find((o) => o.value === s.color)}
        onChange={(o) => set('color')(o.value)}
      />
      <label htmlFor="due">Due</label>
      <DatePicker id="due" selected={due} onChange={setDue} />
      <Shown state={{ ...s, due: due ? due.toLocaleDateString('en-CA') : '' }} />
    </form>
  )
}
export default start(App)
