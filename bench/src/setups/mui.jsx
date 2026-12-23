import {
  Autocomplete,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Slider,
  Switch,
  TextField,
} from '@mui/material'
import { CITIES, COLORS } from '../record.js'
import { Shown, start, useRecord } from '../shown.jsx'

function App() {
  const [s, set] = useRecord('name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'rush', 'priority', 'city')
  const text = (key) => ({ value: s[key], onChange: (e) => set(key)(e.target.value) })
  return (
    <form>
      <TextField label="Name" {...text('name')} />
      <TextField label="Notes" multiline minRows={2} {...text('notes')} />
      <TextField label="Quantity" type="number" {...text('qty')} />
      <TextField label="Color" select {...text('color')}>
        {COLORS.map(([v, t]) => (
          <MenuItem key={v} value={v}>
            {t}
          </MenuItem>
        ))}
      </TextField>
      <FormControlLabel
        label="Subscribe"
        control={<Checkbox checked={s.subscribe} onChange={(e) => set('subscribe')(e.target.checked)} />}
      />
      <FormControl>
        <FormLabel id="delivery">Delivery</FormLabel>
        <RadioGroup aria-labelledby="delivery" name="delivery" {...text('delivery')}>
          <FormControlLabel value="pickup" control={<Radio />} label="Pickup" />
          <FormControlLabel value="courier" control={<Radio />} label="Courier" />
        </RadioGroup>
      </FormControl>
      <FormControlLabel
        label="Rush"
        control={<Switch checked={s.rush} onChange={(e) => set('rush')(e.target.checked)} />}
      />
      <Slider
        aria-label="Priority"
        sx={{ width: 200 }}
        max={10}
        value={s.priority}
        onChange={(_, v) => set('priority')(v)}
      />
      <Autocomplete
        options={CITIES}
        value={s.city || null}
        onChange={(_, v) => set('city')(v ?? '')}
        renderInput={(p) => <TextField {...p} label="City" />}
      />
      <Shown state={s} />
    </form>
  )
}
export default start(App)
