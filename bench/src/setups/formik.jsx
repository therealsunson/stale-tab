import { Field, Form, Formik } from 'formik'
import { useEffect, useState } from 'react'
import { COLORS, pick, whenLoaded } from '../record.js'
import { Shown, start } from '../shown.jsx'

const KEYS = ['name', 'notes', 'qty', 'color', 'subscribe', 'delivery', 'due']

function App() {
  const [record, setRecord] = useState(() => pick(KEYS))
  useEffect(() => whenLoaded(KEYS, setRecord), [])
  return (
    <Formik initialValues={record} enableReinitialize onSubmit={() => {}}>
      {({ values }) => (
        <Form>
          <label>
            Name <Field name="name" />
          </label>
          <label>
            Notes <Field name="notes" as="textarea" />
          </label>
          <label>
            Quantity <Field name="qty" />
          </label>
          <label>
            Color{' '}
            <Field name="color" as="select">
              {COLORS.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </Field>
          </label>
          <label>
            <Field name="subscribe" type="checkbox" /> Subscribe
          </label>
          <fieldset>
            <legend>Delivery</legend>
            <label>
              <Field name="delivery" type="radio" value="pickup" /> Pickup
            </label>
            <label>
              <Field name="delivery" type="radio" value="courier" /> Courier
            </label>
          </fieldset>
          <label>
            Due <Field name="due" type="date" />
          </label>
          <Shown state={values} />
        </Form>
      )}
    </Formik>
  )
}
export default start(App)
