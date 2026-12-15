import React, { useMemo, useState } from 'react'
import { openPdfAt, useManifestAt } from '../booksPdf.js'
import { useLang } from '../i18n.js'

// Entries are deduped by file -- the source English/Marathi folders usually
// hold the exact same combined bilingual PDF, so showing both would just be
// two buttons that open the identical document.
function dedupeByFile(entries) {
  const seen = new Set()
  const out = []
  for (const e of entries) {
    if (seen.has(e.file)) continue
    seen.add(e.file)
    out.push(e)
  }
  return out
}

export default function QuestionPapers() {
  const [lang] = useLang()
  const manifest = useManifestAt('question-papers')
  const [exam, setExam] = useState('Mains')
  const [year, setYear] = useState(null)
  const [subject, setSubject] = useState(null)

  const exams = useMemo(() => [...new Set(manifest.map((e) => e.exam))].sort(), [manifest])
  const years = useMemo(
    () => [...new Set(manifest.filter((e) => e.exam === exam).map((e) => e.year))].sort((a, b) => b - a),
    [manifest, exam]
  )
  const subjects = useMemo(
    () => (year ? [...new Set(manifest.filter((e) => e.exam === exam && e.year === year).map((e) => e.subject))].sort() : []),
    [manifest, exam, year]
  )
  const papers = useMemo(
    () => (subject ? dedupeByFile(manifest.filter((e) => e.exam === exam && e.year === year && e.subject === subject)) : []),
    [manifest, exam, year, subject]
  )

  const L = (en, mr) => (lang === 'mr' ? mr : en)

  return (
    <div>
      <div className="card">
        <h2 style={{ margin: 0 }}>{L('Question Papers', 'प्रश्नपत्रिका')}</h2>
        <p className="empty-hint" style={{ marginTop: 6 }}>
          {L('Past MPSC Rajyaseva papers, bundled with the app.', 'मागील MPSC राज्यसेवा प्रश्नपत्रिका, अ‍ॅपसोबत समाविष्ट.')}
        </p>
      </div>

      <div className="card">
        <div className="track-tabs">
          {exams.map((ex) => (
            <button
              key={ex}
              type="button"
              className={`track-tab ${exam === ex ? 'active' : ''}`}
              onClick={() => { setExam(ex); setYear(null); setSubject(null) }}
            >
              {ex === 'Mains' ? L('Mains', 'मुख्य परीक्षा') : L('Prelims', 'पूर्व परीक्षा')}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: 15 }}>{L('Year', 'वर्ष')}</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {years.map((y) => (
            <button
              key={y}
              type="button"
              className="secondary"
              style={year === y ? { fontWeight: 700, borderColor: 'var(--navy)' } : undefined}
              onClick={() => { setYear(y); setSubject(null) }}
            >
              {y}
            </button>
          ))}
        </div>
      </div>

      {year && (
        <div className="card">
          <h2 style={{ fontSize: 15 }}>{L('Subject', 'विषय')}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {subjects.map((s) => (
              <button
                key={s}
                type="button"
                className="secondary"
                style={subject === s ? { fontWeight: 700, borderColor: 'var(--navy)' } : undefined}
                onClick={() => setSubject(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {subject && (
        <div className="card">
          <h2 style={{ fontSize: 15 }}>{exam} {year} &mdash; {subject}</h2>
          {papers.length === 0 && <div className="empty-hint">{L('No papers found.', 'प्रश्नपत्रिका सापडल्या नाहीत.')}</div>}
          {papers.map((p) => (
            <div className="doc-row" key={p.file + p.label} onClick={() => openPdfAt('question-papers', p.file)}>
              <span className="doc-icon">{p.isAnswerKey ? '🔑' : '📄'}</span>
              <span>{p.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
