// What the "server" holds. Every page starts from it, and prints what its own form state holds in <output id="state">.
export const RECORD = {
  name: 'Dana Reyes',
  notes: '',
  qty: '1',
  color: 'red',
  subscribe: false,
  delivery: 'pickup',
  rush: false,
  priority: 3,
  city: '',
  due: '',
}
export const COLORS = [
  ['red', 'Red'],
  ['green', 'Green'],
  ['blue', 'Blue'],
]
export const CITIES = ['Austin', 'Boston', 'Chicago']
const isLate = new URLSearchParams(location.search).has('late')
const EMPTY = {
  name: '',
  notes: '',
  qty: '',
  color: 'red',
  subscribe: false,
  delivery: 'pickup',
  rush: false,
  priority: 3,
  city: '',
  due: '',
}
const from = (record, keys) => Object.fromEntries(keys.map((k) => [k, record[k]]))
/** What a page starts with: the record, or with `?late` an empty form until the server answers. */
export const pick = (keys) => from(isLate ? EMPTY : RECORD, keys)
/** Calls back with the record once it is there, as an app that shows its form first does. */
export const whenLoaded = (keys, fill) => void (isLate && setTimeout(() => fill(from(RECORD, keys)), 600))
