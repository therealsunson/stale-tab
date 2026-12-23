import { staleTab } from 'stale-tab'

staleTab()

const setups = import.meta.glob('./setups/*.{js,jsx,svelte}')
const wanted = new URLSearchParams(location.search).get('setup')
const file = Object.keys(setups).find((f) => f.replace(/^.*\//, '').replace(/\.\w+$/, '') === wanted)
if (file) {
  const page = await setups[file]()
  if (file.endsWith('.svelte')) {
    const { mount } = await import('svelte')
    mount(page.default, { target: document.getElementById('root') })
  } else page.default(document.getElementById('root'))
}
