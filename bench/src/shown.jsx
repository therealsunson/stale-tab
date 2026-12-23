import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { pick, whenLoaded } from './record.js'

export const Shown = ({ state }) => <output id="state">{JSON.stringify(state)}</output>
export const start = (App) => (root) => createRoot(root).render(<App />)

/** One piece of state per field: [state, set('name')] */
export function useRecord(...keys) {
  const [state, setState] = useState(() => pick(keys))
  useEffect(() => whenLoaded(keys, setState), [])
  const set = (key) => (value) => setState((s) => ({ ...s, [key]: value }))
  return [state, set]
}
