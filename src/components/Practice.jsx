import React, { useMemo, useState } from 'react'
import questions from '../data/practice-questions.json'
import { usePersistentState, recordTopicStats, TOPIC_STATS_KEY } from '../store.js'

function groupByYearPaper(list) {
  const map = {}
  for (const q of list) {
    const key = `${q.year}-${q.paper}`
    if (!map[key]) map[key] = { year: q.year, paper: q.paper, questions: [] }
    map[key].questions.push(q)
  }
  Object.values(map).forEach((g) => g.questions.sort((a, b) => a.questionNumber - b.questionNumber))
  return Object.values(map).sort((a, b) => (b.year - a.year) || a.paper.localeCompare(b.paper))
}

const PAPER_LABEL = { GS: 'General Studies (Paper I)', CSAT: 'CSAT (Paper II)' }

// Shows the English text with its Marathi counterpart directly below, in a
// smaller/muted style matching the real bilingual paper's own layout -- when
// no Marathi text was reliably OCR'd for this item, just the English shows,
// no "N/A" clutter.
function Bilingual({ en, mr, style }) {
  return (
    <span style={style}>
      {en}
      {mr && <span style={{ display: 'block', color: '#777', fontSize: '0.88em', marginTop: 2 }}>{mr}</span>}
    </span>
  )
}

// Subject/sub-area tag per question (History, Polity, Reasoning, etc.) --
// same visual convention as the [G]/[O]/[S] priority badges elsewhere in
// this app (see Books.jsx's Badge component), just a neutral colour since
// this isn't a priority signal.
function SubjectBadge({ subject }) {
  if (!subject) return null
  return <span className="badge badge-subject">{subject}</span>
}

export default function Practice() {
  const papers = useMemo(() => groupByYearPaper(questions), [])
  const [selectedKey, setSelectedKey] = useState(null)
  const [attempts, setAttempts] = usePersistentState('mst_practice_attempts', {})
  const [, setTopicStats] = usePersistentState(TOPIC_STATS_KEY, {})
  const [draftAnswers, setDraftAnswers] = useState({})
  const [mode, setMode] = useState('list') // list | attempt | result | key

  const selected = papers.find((p) => `${p.year}-${p.paper}` === selectedKey)
  const attemptKey = selectedKey
  const lastAttempt = attemptKey ? attempts[attemptKey] : null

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

  const submit = () => {
    if (!selected) return
    let correct = 0
    let answeredCount = 0
    let unknownKeyCount = 0
    for (const q of selected.questions) {
      const given = draftAnswers[q.id]
      if (given) answeredCount++
      if (q.correctAnswer == null) unknownKeyCount++
      else if (given === q.correctAnswer) correct++
    }
    const result = {
      answers: draftAnswers,
      correct,
      answeredCount,
      total: selected.questions.length,
      unknownKeyCount,
      submittedAt: new Date().toISOString(),
    }
    setAttempts((prev) => ({ ...prev, [attemptKey]: result }))
    recordTopicStats(setTopicStats, {
      questions: selected.questions,
      answers: draftAnswers,
      bankLabel: `${selected.year} ${PAPER_LABEL[selected.paper] || selected.paper}`,
      getTopic: (q) => q.subject,
    })
    setMode('result')
  }

  if (mode === 'list' || !selected) {
    return (
      <div>
        <div className="card">
          <h2>Practice Exam</h2>
          <p style={{ fontSize: 13, color: '#666' }}>
            Prelims General Studies &amp; CSAT only — Mains is descriptive (no discrete answer
            options), so it isn't included here. Questions were extracted from the real scanned
            papers via OCR, so expect an occasional rough edge; answer keys use the official
            MPSC key where one was published (Set A column), and are marked "no key available"
            otherwise rather than guessed.
          </p>
        </div>
        <div className="card">
          <h2>Choose a year &amp; paper</h2>
          {papers.length === 0 && (
            <p className="empty-hint">
              No practice questions extracted yet. Run <code>python scripts/extract_questions.py</code>.
            </p>
          )}
          {papers.map((p) => {
            const key = `${p.year}-${p.paper}`
            const withKey = p.questions.filter((q) => q.correctAnswer != null).length
            const prior = attempts[key]
            return (
              <div className="subject-row" key={key}>
                <div>
                  <strong>{p.year}</strong> — {PAPER_LABEL[p.paper] || p.paper}{' '}
                  <span style={{ fontSize: 12, color: '#777' }}>
                    ({p.questions.length} questions, {withKey} with a known answer)
                  </span>
                  {prior && (
                    <div style={{ fontSize: 12, color: '#1E7B34' }}>
                      Last attempt: {prior.correct}/{prior.total - prior.unknownKeyCount} correct
                      {prior.unknownKeyCount > 0 ? ` (${prior.unknownKeyCount} had no key)` : ''}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {prior && (
                    <button className="secondary" onClick={() => viewLastResult(key)}>View Last Result</button>
                  )}
                  <button className="secondary" onClick={() => viewKey(key)}>View Answer Key</button>
                  <button onClick={() => startAttempt(key)}>{prior ? 'Retake' : 'Start'}</button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  const back = () => { setMode('list'); setSelectedKey(null) }

  if (mode === 'key') {
    return (
      <div>
        <div className="card">
          <button className="secondary" onClick={back}>&larr; Back</button>
          <h2 style={{ marginTop: 12 }}>
            Answer Key — {selected.year} {PAPER_LABEL[selected.paper] || selected.paper}
          </h2>
        </div>
        <div className="card">
          {selected.questions.map((q) => (
            <div className="chapter-row" key={q.id}>
              <div className="title">
                Q{q.questionNumber}. <SubjectBadge subject={q.subject} /> <Bilingual en={q.questionText} mr={q.questionTextMr} />
              </div>
              <div className="meta">
                {q.correctAnswer ? (() => {
                  const opt = (q.options || []).find((o) => String(o.label) === String(q.correctAnswer))
                  return (
                    <>
                      Answer: ({q.correctAnswer}){opt ? ` ${opt.text}` : ''}
                      {opt?.textMr && <div style={{ fontSize: 12, opacity: 0.75 }}>{opt.textMr}</div>}
                    </>
                  )
                })() : 'No key available'}
              </div>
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
            {selected.year} {PAPER_LABEL[selected.paper] || selected.paper} — {answeredCount}/{selected.questions.length} answered
          </h2>
        </div>
        {selected.questions.map((q) => (
          <div className="card" key={q.id}>
            <div style={{ fontWeight: 600, marginBottom: 10 }}>
              Q{q.questionNumber}. <SubjectBadge subject={q.subject} /> <Bilingual en={q.questionText} mr={q.questionTextMr} />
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
                <Bilingual en={`(${o.label}) ${o.text}`} mr={o.textMr} />
              </label>
            ))}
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
    if (!result) return <div className="card"><p className="empty-hint">No attempt recorded for this paper yet.</p></div>
    const scoredTotal = selected.questions.filter((q) => q.correctAnswer != null).length
    return (
      <div>
        <div className="card">
          <button className="secondary" onClick={back}>&larr; Back</button>
          <h2 style={{ marginTop: 12 }}>
            Result — {selected.year} {PAPER_LABEL[selected.paper] || selected.paper}
          </h2>
          <div className="grid-stats">
            <div className="stat-box"><div className="num">{result.correct}/{scoredTotal}</div><div className="label">Correct</div></div>
            <div className="stat-box"><div className="num">{result.answeredCount}/{result.total}</div><div className="label">Attempted</div></div>
            {result.unknownKeyCount > 0 && (
              <div className="stat-box"><div className="num">{result.unknownKeyCount}</div><div className="label">No answer key available</div></div>
            )}
          </div>
          <button onClick={() => startAttempt(selectedKey)}>Retake</button>
        </div>
        <div className="card">
          {selected.questions.map((q) => {
            const given = result.answers[q.id]
            const correct = q.correctAnswer
            const isCorrect = correct != null && given === correct
            const isWrong = correct != null && given && given !== correct
            return (
              <div
                key={q.id}
                className="chapter-row"
                style={{ background: isCorrect ? '#f6fbf6' : isWrong ? '#fdf3f2' : undefined, display: 'block' }}
              >
                <div className="title">
                  {correct != null && (isCorrect ? <span style={{ color: '#1E7B34' }}>&#10003; </span> : <span style={{ color: '#B3261E' }}>&#10007; </span>)}
                  Q{q.questionNumber}. <SubjectBadge subject={q.subject} /> <Bilingual en={q.questionText} mr={q.questionTextMr} />
                </div>
                <div className="meta">
                  Your answer: {given ? (
                    <Bilingual
                      en={`(${given}) ${q.options.find((o) => o.label === given)?.text ?? ''}`}
                      mr={q.options.find((o) => o.label === given)?.textMr}
                    />
                  ) : 'Not answered'}
                  {correct != null ? (
                    <>
                      {' '}&middot; Correct answer:{' '}
                      <Bilingual
                        en={`(${correct}) ${q.options.find((o) => o.label === correct)?.text ?? ''}`}
                        mr={q.options.find((o) => o.label === correct)?.textMr}
                      />
                    </>
                  ) : (
                    <> &middot; Answer key not available for this year</>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return null
}
