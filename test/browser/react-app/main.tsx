import { StrictMode, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { staleTab } from '../../../dist/index.js'
import { useStaleTab } from '../../../dist/react.js'

if (location.search === '?notice') staleTab()

function Update() {
  const { next, running, after, reload } = useStaleTab({
    version: (window as { VERSION?: string }).VERSION,
    quietAfter: 1000,
  })
  useEffect(() => {
    Object.assign(window, { mounts: ((window as { mounts?: number }).mounts ?? 0) + 1 })
  }, [])
  return (
    <header>
      <p>Running {running}</p>
      {next && <button onClick={() => reload()}>Update to {next}</button>}
      {after && <p>Back: {after.kept.join(', ')}</p>}
    </header>
  )
}

function Upload({ name }: { name: string }) {
  const [busy, setBusy] = useState(false)
  useStaleTab({ busy: () => busy, beforeReload: () => localStorage.setItem(name, 'saved') })
  return (
    <button onClick={() => setBusy(!busy)}>
      {busy ? 'Stop' : 'Start'} {name}
    </button>
  )
}

function Never() {
  useStaleTab({ quietAfter: false, owner: () => 'Dana' })
  return <p>Not by itself</p>
}

function Dialog({ name, open = false, children }: { name: string; open?: boolean; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(open)
  return (
    <section>
      {isOpen && children}
      <button onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? 'Close' : 'Open'} {name}
      </button>
    </section>
  )
}

function Notes() {
  const [notes, setNotes] = useState('')
  const { saved } = useStaleTab()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        saved()
      }}
    >
      <label>
        Notes <input value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      <label>
        Phone <input name="phone" defaultValue="555-0100" />
      </label>
      <output>{notes}</output>
    </form>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Notes />
    <Dialog name="upload" open>
      <Upload name="upload" />
    </Dialog>
    <Dialog name="copy" open>
      <Upload name="copy" />
    </Dialog>
    <Update />
    <Dialog name="never">
      <Never />
    </Dialog>
  </StrictMode>,
)
