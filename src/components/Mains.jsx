import React, { useMemo, useState } from 'react'
import mcqQuestions from '../data/mains-mcq-questions.json'
import descriptiveQuestions from '../data/mains-2025-descriptive.json'
import { usePersistentState } from '../store.js'

const PAPER_LABEL = { 'GS-1': 'General Studies I', 'GS-2': 'General Studies II', 'GS-3': 'General Studies III', 'GS-4': 'General Studies IV' }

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

function Bilingual({ en, mr }) {
  return (
    <span>
      {en}
      {mr && <span style={{ display: 'block', color: '#777', fontSize: '0.88em', marginTop: 2 }}>{mr}</span>}
    </span>
  )
}

// ---- MCQ era (2016-2024): same quiz/scoring mechanic as the Prelims Practice
// Exam feature, reusing its exact UI conventions, just pointed at Mains data
// and kept under its own persisted attempt-history key so the two features
// never collide. These years were genuinely objective-format MPSC Mains
// papers with a real published Final Answer Key (an MPSC-specific fact — the
// shift to descriptive only happened in 2025), so real scoring is legitimate
// here, unlike post-2024 Mains.
function McqEra() {
  const papers = useMemo(() => groupByYearPaper(mcqQuestions), [])
  const [selectedKey, setSelectedKey] = useState(null)
  const [attempts, setAttempts] = usePersistentState('mst_mains_mcq_attempts', {})
  const [draftAnswers, setDraftAnswers] = useState({})
  const [mode, setMode] = useState('list')

  const selected = papers.find((p) => `${p.year}-${p.paper}` === selectedKey)
  const attemptKey = selectedKey
  const lastAttempt = attemptKey ? attempts[attemptKey] : null

  const startAttempt = (key) => { setSelectedKey(key); setDraftAnswers({}); setMode('attempt') }
  const viewKey = (key) => { setSelectedKey(key); setMode('key') }
  const viewLastResult = (key) => { setSelectedKey(key); setMode('result') }
  const back = () => { setMode('list'); setSelectedKey(null) }

  const submit = () => {
    if (!selected) return
    let correct = 0, answeredCount = 0, unknownKeyCount = 0
    for (const q of selected.questions) {
      const given = draftAnswers[q.id]
      if (given) answeredCount++
      if (q.correctAnswer == null) unknownKeyCount++
      else if (given === q.correctAnswer) correct++
    }
    const result = { answers: draftAnswers, correct, answeredCount, total: selected.questions.length, unknownKeyCount, submittedAt: new Date().toISOString() }
    setAttempts((prev) => ({ ...prev, [attemptKey]: result }))
    setMode('result')
  }

  if (papers.length === 0) {
    return (
      <div className="card">
        <p className="empty-hint">
          No Mains MCQ-era questions extracted yet. Run <code>python scripts/extract_mains_mcq.py</code>.
        </p>
      </div>
    )
  }

  if (mode === 'list' || !selected) {
    return (
      <div>
        <div className="card">
          <p style={{ fontSize: 13, color: '#666' }}>
            Mains was objective-format (MCQ) from 2016 through 2024, with a real published
            MPSC Final Answer Key for each year (2020 onward; 2019 only has a provisional
            First Key, clearly marked). It shifted to descriptive-only starting 2025 — see
            the "2025 Descriptive" tab for that. Questions here were OCR'd from the real
            scanned papers, same as the Prelims Practice Exam.
          </p>
        </div>
        <div className="card">
          <h2>Choose a year &amp; paper</h2>
          {papers.map((p) => {
            const key = `${p.year}-${p.paper}`
            const withKey = p.questions.filter((q) => q.correctAnswer != null).length
            const isFirstKeyOnly = p.questions.some((q) => q.keyIsFinal === false)
            const prior = attempts[key]
            return (
              <div className="subject-row" key={key}>
                <div>
                  <strong>{p.year}</strong> — {PAPER_LABEL[p.paper] || p.paper}{' '}
                  <span style={{ fontSize: 12, color: '#777' }}>
                    ({p.questions.length} questions, {withKey} with a known answer
                    {isFirstKeyOnly ? ' — First Key only, not Final' : ''})
                  </span>
                  {prior && (
                    <div style={{ fontSize: 12, color: '#1E7B34' }}>
                      Last attempt: {prior.correct}/{prior.total - prior.unknownKeyCount} correct
                      {prior.unknownKeyCount > 0 ? ` (${prior.unknownKeyCount} had no key)` : ''}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {prior && <button className="secondary" onClick={() => viewLastResult(key)}>View Last Result</button>}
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

  if (mode === 'key') {
    return (
      <div>
        <div className="card">
          <button className="secondary" onClick={back}>&larr; Back</button>
          <h2 style={{ marginTop: 12 }}>Answer Key — {selected.year} {PAPER_LABEL[selected.paper]}</h2>
        </div>
        <div className="card">
          {selected.questions.map((q) => (
            <div className="chapter-row" key={q.id}>
              <div className="title">Q{q.questionNumber}. <Bilingual en={q.questionText} mr={q.questionTextMr} /></div>
              <div className="meta">
                {q.correctAnswer ? (() => {
                  const opt = (q.options || []).find((o) => String(o.label) === String(q.correctAnswer))
                  return <>Answer: ({q.correctAnswer}){opt ? ` ${opt.text}` : ''}</>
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
          <h2 style={{ marginTop: 12 }}>{selected.year} {PAPER_LABEL[selected.paper]} — {answeredCount}/{selected.questions.length} answered</h2>
        </div>
        {selected.questions.map((q) => (
          <div className="card" key={q.id}>
            <div style={{ fontWeight: 600, marginBottom: 10 }}>Q{q.questionNumber}. <Bilingual en={q.questionText} mr={q.questionTextMr} /></div>
            {q.options.map((o) => (
              <label key={o.label} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '5px 0', cursor: 'pointer' }}>
                <input type="radio" name={q.id} checked={draftAnswers[q.id] === o.label}
                  onChange={() => setDraftAnswers((prev) => ({ ...prev, [q.id]: o.label }))} style={{ marginTop: 3 }} />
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
          <h2 style={{ marginTop: 12 }}>Result — {selected.year} {PAPER_LABEL[selected.paper]}</h2>
          <div className="grid-stats">
            <div className="stat-box"><div className="num">{result.correct}/{scoredTotal}</div><div className="label">Correct</div></div>
            <div className="stat-box"><div className="num">{result.answeredCount}/{result.total}</div><div className="label">Attempted</div></div>
            {result.unknownKeyCount > 0 && <div className="stat-box"><div className="num">{result.unknownKeyCount}</div><div className="label">No answer key available</div></div>}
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
              <div key={q.id} className="chapter-row" style={{ background: isCorrect ? '#f6fbf6' : isWrong ? '#fdf3f2' : undefined, display: 'block' }}>
                <div className="title">
                  {correct != null && (isCorrect ? <span style={{ color: '#1E7B34' }}>&#10003; </span> : <span style={{ color: '#B3261E' }}>&#10007; </span>)}
                  Q{q.questionNumber}. <Bilingual en={q.questionText} mr={q.questionTextMr} />
                </div>
                <div className="meta">
                  Your answer: {given ? <Bilingual en={`(${given}) ${q.options.find((o) => o.label === given)?.text ?? ''}`} mr={q.options.find((o) => o.label === given)?.textMr} /> : 'Not answered'}
                  {correct != null ? (
                    <> &middot; Correct answer: <Bilingual en={`(${correct}) ${q.options.find((o) => o.label === correct)?.text ?? ''}`} mr={q.options.find((o) => o.label === correct)?.textMr} /></>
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

// ---- 2025 descriptive: read-only reference, no scoring (there's no single
// right answer for essay-type content). No genuine published model answers
// were found online for this very recent paper (checked, not just assumed) --
// shown honestly rather than left as a blank-looking gap.
function Descriptive2025() {
  const byPaper = useMemo(() => {
    const map = {}
    for (const q of descriptiveQuestions) {
      if (!map[q.paper]) map[q.paper] = []
      map[q.paper].push(q)
    }
    Object.values(map).forEach((list) => list.sort((a, b) => a.questionNumber - b.questionNumber))
    return map
  }, [])
  const paperKeys = Object.keys(byPaper).sort()

  if (paperKeys.length === 0) {
    return <div className="card"><p className="empty-hint">No 2025 descriptive questions extracted yet.</p></div>
  }

  return (
    <div>
      <div className="card">
        <p style={{ fontSize: 13, color: '#666' }}>
          2025 is the first year under MPSC's new descriptive-only Mains format (no discrete
          answer options, so no scoring here — read-only reference). These are the real
          questions, OCR'd from the actual scanned paper; coverage is partial (OCR on a
          scanned exam booklet is never perfect, and this format is too new for the usual
          "Q1., Q2." numbering to always separate cleanly from sub-parts). A web search found
          no genuinely published candidate/institute model answers for this paper as of this
          check — rather than fabricate one, every question is honestly marked "No model
          answer available."
        </p>
      </div>
      {paperKeys.map((paperKey) => (
        <div className="card" key={paperKey}>
          <h2>{PAPER_LABEL[paperKey] || paperKey}</h2>
          {byPaper[paperKey].map((q) => (
            <div className="chapter-row" key={q.id} style={{ display: 'block' }}>
              <div className="title">Q{q.questionNumber}. {q.questionText}</div>
              <div className="meta" style={{ marginTop: 4 }}>
                {q.modelAnswer ? q.modelAnswer : <em>No model answer available for this question.</em>}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export default function Mains() {
  const [tab, setTab] = usePersistentState('mst_mains_tab', 'mcq')
  return (
    <div>
      <div className="card">
        <h2>Mains Exam</h2>
        <div className="toolbar">
          <button className={tab === 'mcq' ? '' : 'secondary'} onClick={() => setTab('mcq')}>MCQ Era (2016-2024)</button>
          <button className={tab === 'descriptive' ? '' : 'secondary'} onClick={() => setTab('descriptive')}>2025 Descriptive (Reference)</button>
        </div>
      </div>
      {tab === 'mcq' ? <McqEra /> : <Descriptive2025 />}
    </div>
  )
}
