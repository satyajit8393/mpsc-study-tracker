import React from 'react'
import { useLang } from '../i18n.js'
import { SYLLABUS_EN, SYLLABUS_MR } from '../data/syllabus.js'

function PaperCard({ paper }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <strong>{paper.name}</strong>{paper.marks != null && <span style={{ color: '#666' }}> ({paper.marks} marks)</span>}
      {paper.topics && (
        <ul style={{ marginTop: 6 }}>
          {paper.topics.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      )}
      {paper.note && <div className="empty-hint" style={{ marginTop: 4 }}>{paper.note}</div>}
    </div>
  )
}

export default function Syllabus() {
  const [lang, setLang] = useLang()
  const data = lang === 'mr' ? SYLLABUS_MR : SYLLABUS_EN

  return (
    <div>
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{lang === 'mr' ? 'अभ्यासक्रम' : 'Syllabus'} — MPSC Rajyaseva</h2>
        <div className="track-tabs" style={{ margin: 0 }}>
          <button type="button" className={`track-tab ${lang === 'en' ? 'active' : ''}`} onClick={() => setLang('en')}>English</button>
          <button type="button" className={`track-tab ${lang === 'mr' ? 'active' : ''}`} onClick={() => setLang('mr')}>मराठी</button>
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: 16 }}>{data.prelims.title}</h2>
        {data.prelims.papers.map((p, i) => <PaperCard key={i} paper={p} />)}
      </div>

      <div className="card">
        <h2 style={{ fontSize: 16 }}>{data.mains.title}</h2>
        {data.mains.papers.map((p, i) => <PaperCard key={i} paper={p} />)}
      </div>

      <div className="card">
        <h2 style={{ fontSize: 16 }}>{data.interview.title}</h2>
        <PaperCard paper={data.interview} />
      </div>
    </div>
  )
}
