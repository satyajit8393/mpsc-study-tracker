import React, { useState } from 'react'
import { usePersistentState, recordTopicStats, TOPIC_STATS_KEY } from '../store.js'

// Generic MCQ-bank runner shared by both the subject-wise and week-wise
// Revision views -- same list/attempt/result/key flow, just a different
// data source and attempt-storage key per caller.
export default function QuizBank({ storageKey, banks, intro, metaLabel }) {
  const [selectedKey, setSelectedKey] = useState(null)
  const [attempts, setAttempts] = usePersistentState(storageKey, {})
  const [, setTopicStats] = usePersistentState(TOPIC_STATS_KEY, {})
  const [draftAnswers, setDraftAnswers] = useState({})
  const [mode, setMode] = useState('list') // list | attempt | result | key

  const selected = banks.find((b) => b.key === selectedKey)
  const lastAttempt = selectedKey ? attempts[selectedKey] : null

  const startAttempt = (key) => {
    setSelectedKey(key)
    setDraftAnswers({})
    setMode('attempt')
  }

  const viewKey = (key) => {
    setSelectedKey(key)
    setMode('key')
  }

  const viewLastResult = (key) => {
    setSelectedKey(key)
    setMode('result')
  }

  const back = () => { setMode('list'); setSelectedKey(null) }

  const submit = () => {
    if (!selected) return
    let correct = 0
    let answeredCount = 0
    for (const q of selected.questions) {
      const given = draftAnswers[q.id]
      if (given) answeredCount++
      if (given === q.correctAnswer) correct++
    }
    const result = {
      answers: draftAnswers,
      correct,
      answeredCount,
      total: selected.questions.length,
      submittedAt: new Date().toISOString(),
    }
    setAttempts((prev) => ({ ...prev, [selectedKey]: result }))
    recordTopicStats(setTopicStats, {
      questions: selected.questions,
      answers: draftAnswers,
      bankLabel: selected.label,
      getTopic: (q) => q.chapterRef,
    })
    setMode('result')
  }

  if (mode === 'list' || !selected) {
    return (
      <div>
        {intro}
        <div className="card">
          {banks.length === 0 && <p className="empty-hint">No questions generated yet.</p>}
          {banks.map((b) => {
            const prior = attempts[b.key]
            return (
              <div className="subject-row" key={b.key}>
                <div>
                  <strong>{b.label}</strong>{' '}
                  <span style={{ fontSize: 12, color: '#777' }}>
                    {b.meta ? `(${b.meta}) · ` : ''}{b.questions.length} questions
                  </span>
                  {prior && (
                    <div style={{ fontSize: 12, color: '#1E7B34' }}>
                      Last attempt: {prior.correct}/{prior.total} correct
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {prior && (
                    <button className="secondary" onClick={() => viewLastResult(b.key)}>View Last Result</button>
                  )}
                  <button className="secondary" onClick={() => viewKey(b.key)}>View Answer Key</button>
                  <button onClick={() => startAttempt(b.key)}>{prior ? 'Retake' : 'Start'}</button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  if (mode === 'key') {
    return (
      <div>
        <div className="card">
          <button className="secondary" onClick={back}>&larr; Back</button>
          <h2 style={{ marginTop: 12 }}>Answer Key — {selected.label}</h2>
        </div>
        <div className="card">
          {selected.questions.map((q, i) => (
            <div className="chapter-row" key={q.id} style={{ display: 'block' }}>
              <div className="title">
                Q{i + 1}. <span className="badge badge-subject">{q.chapterRef}</span>{' '}
                <span style={{ whiteSpace: 'pre-line' }}>{q.questionText}</span>
              </div>
              <div className="meta">
                Answer: ({q.correctAnswer}) {q.options.find((o) => o.label === q.correctAnswer)?.text ?? ''}
              </div>
              {q.source && <div className="meta" style={{ fontStyle: 'italic' }}>Source: {q.source}</div>}
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (mode === 'attempt') {
    const answeredCount = Object.keys(draftAnswers).length
    return (
      <div>
        <div className="card">
          <button className="secondary" onClick={back}>&larr; Back</button>
          <h2 style={{ marginTop: 12 }}>
            {selected.label} — {answeredCount}/{selected.questions.length} answered
          </h2>
          {selected.chaptersCovered && (
            <details style={{ fontSize: 12, color: '#777', marginTop: 6 }}>
              <summary style={{ cursor: 'pointer' }}>Chapters covered</summary>
              <ul style={{ marginTop: 6 }}>
                {selected.chaptersCovered.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </details>
          )}
        </div>
        {selected.questions.map((q, i) => (
          <div className="card" key={q.id}>
            <div style={{ fontWeight: 600, marginBottom: 10, whiteSpace: 'pre-line' }}>
              Q{i + 1}. <span className="badge badge-subject">{q.chapterRef}</span> {q.questionText}
            </div>
            {q.options.map((o) => (
              <label key={o.label} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '5px 0', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name={q.id}
                  checked={draftAnswers[q.id] === o.label}
                  onChange={() => setDraftAnswers((prev) => ({ ...prev, [q.id]: o.label }))}
                  style={{ marginTop: 3 }}
                />
                <span style={{ whiteSpace: 'pre-line' }}>({o.label}) {o.text}</span>
              </label>
            ))}
            {q.source && <div className="meta" style={{ fontStyle: 'italic', marginTop: 6 }}>Source: {q.source}</div>}
          </div>
        ))}
        <div className="card" style={{ position: 'sticky', bottom: 0 }}>
          <button onClick={submit}>Submit ({answeredCount}/{selected.questions.length} answered)</button>
        </div>
      </div>
    )
  }

  if (mode === 'result') {
    const result = lastAttempt
    if (!result) return <div className="card"><p className="empty-hint">No attempt recorded yet.</p></div>
    return (
      <div>
        <div className="card">
          <button className="secondary" onClick={back}>&larr; Back</button>
          <h2 style={{ marginTop: 12 }}>Result — {selected.label}</h2>
          <div className="grid-stats">
            <div className="stat-box"><div className="num">{result.correct}/{result.total}</div><div className="label">Correct</div></div>
            <div className="stat-box"><div className="num">{result.answeredCount}/{result.total}</div><div className="label">Attempted</div></div>
          </div>
          <button onClick={() => startAttempt(selectedKey)}>Retake</button>
        </div>
        <div className="card">
          {selected.questions.map((q, i) => {
            const given = result.answers[q.id]
            const isCorrect = given === q.correctAnswer
            const isWrong = given && given !== q.correctAnswer
            return (
              <div
                key={q.id}
                className="chapter-row"
                style={{ background: isCorrect ? '#f6fbf6' : isWrong ? '#fdf3f2' : undefined, display: 'block' }}
              >
                <div className="title" style={{ whiteSpace: 'pre-line' }}>
                  {isCorrect ? <span style={{ color: '#1E7B34' }}>&#10003; </span> : <span style={{ color: '#B3261E' }}>&#10007; </span>}
                  Q{i + 1}. <span className="badge badge-subject">{q.chapterRef}</span> {q.questionText}
                </div>
                <div className="meta">
                  Your answer: {given ? `(${given}) ${q.options.find((o) => o.label === given)?.text ?? ''}` : 'Not answered'}
                  {' '}&middot; Correct answer: ({q.correctAnswer}) {q.options.find((o) => o.label === q.correctAnswer)?.text ?? ''}
                </div>
                {q.source && <div className="meta" style={{ fontStyle: 'italic' }}>Source: {q.source}</div>}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return null
}
