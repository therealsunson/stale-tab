import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useState } from 'react'
import { Shown, start } from '../shown.jsx'

function App() {
  const [notes, setNotes] = useState('')
  const editor = useEditor({
    extensions: [StarterKit],
    content: '',
    editorProps: { attributes: { 'aria-label': 'Notes' } },
    onUpdate: ({ editor: e }) => setNotes(e.getText()),
  })
  return (
    <form>
      <EditorContent editor={editor} />
      <Shown state={{ notes }} />
    </form>
  )
}
export default start(App)
