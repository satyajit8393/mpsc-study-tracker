import React from 'react'
import { usePdfManifest, openPdf } from '../booksPdf.js'
import { bookDisplayName, bookClassGroup, bookClassOrder } from '../bookNames.js'

export default function BooksPdf() {
  const manifest = usePdfManifest()

  const byClass = {}
  for (const entry of manifest) {
    const group = bookClassGroup(entry.book)
    if (!byClass[group]) byClass[group] = []
    byClass[group].push(entry)
  }
  const groups = Object.keys(byClass).sort((a, b) => bookClassOrder(a) - bookClassOrder(b))

  return (
    <div>
      <div className="card">
        <h2>Study Material (PDFs)</h2>
        <p className="empty-hint" style={{ margin: 0 }}>
          Textbook PDFs bundled with the app, grouped by class and then subject. Nothing here yet?
          Drop PDFs into <code>public/books-pdf/&lt;Subject&gt;/&lt;Book&gt;.pdf</code> on the PC
          (run <code>node scripts/list-expected-pdf-names.js</code> for the exact names), then{' '}
          <code>node scripts/generate-pdf-manifest.js</code> and rebuild.
        </p>
      </div>

      {manifest.length === 0 ? (
        <div className="card">
          <p className="empty-hint" style={{ margin: 0 }}>No PDFs added yet.</p>
        </div>
      ) : (
        groups.map((group) => (
          <div className="card" key={group}>
            <h2 style={{ fontSize: 16 }}>{group}</h2>
            {byClass[group]
              .sort((a, b) => a.subject.localeCompare(b.subject))
              .map((entry) => (
                <div className="doc-row" key={entry.file} onClick={() => openPdf(entry)}>
                  <span className="doc-icon">📄</span>
                  <span>{entry.subject} &mdash; {bookDisplayName(entry.subject, entry.book)}</span>
                </div>
              ))}
          </div>
        ))
      )}
    </div>
  )
}
