import React, { useState } from 'react'

export default function Notebook({ notebook, setNotebook }) {
  const [subject, setSubject] = useState('')
  const [note, setNote] = useState('')

  const add = (e) => {
    e.preventDefault()
    if (!note.trim()) return
    setNotebook((prev) => [
      { id: `n${Date.now()}`, subject: subject.trim() || 'General', note: note.trim(), createdAt: new Date().toISOString() },
      ...prev,
    ])
    setSubject('')
    setNote('')
  }

  const remove = (id) => {
    setNotebook((prev) => prev.filter((n) => n.id !== id))
  }

  return (
    <div>
      <div className="card">
        <h2>Mistake / Weak-Topics Notebook</h2>
        <p style={{ fontSize: 13, color: '#666' }}>
          Log any chapter/topic you got wrong in a mock or keep forgetting. Revisit this list during your
          Saturday/Sunday Evening Revision blocks, prioritising Green-marked chapters first.
        </p>
        <form onSubmit={add} className="toolbar">
          <input type="text" placeholder="Subject (e.g. Polity)" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <input type="text" placeholder="What went wrong / what to revisit" value={note} onChange={(e) => setNote(e.target.value)} style={{ flex: 1, minWidth: 260 }} />
          <button type="submit">Add</button>
        </form>
      </div>

      <div className="card">
        <h2>Logged Items ({notebook.length})</h2>
        {notebook.length === 0 && <p className="empty-hint">Nothing logged yet.</p>}
        {notebook.map((n) => (
          <div className="notebook-item" key={n.id}>
            <div>
              <div className="subj">{n.subject}</div>
              <div>{n.note}</div>
            </div>
            <button className="secondary" onClick={() => remove(n.id)}>Remove</button>
          </div>
        ))}
      </div>
    </div>
  )
}
