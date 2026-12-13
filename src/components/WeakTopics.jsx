import React, { useState } from 'react'
import { usePersistentState, TOPIC_STATS_KEY } from '../store.js'

// Reads the cross-feature topic-stats store that Practice.jsx and
// QuizBank.jsx write to on every submit (see recordTopicStats in store.js)
// and surfaces a ranked "weakest first" breakdown -- this is the auto
// analysis the Notebook never did on its own.
export default function WeakTopics() {
  const [topicStats] = usePersistentState(TOPIC_STATS_KEY, {})
  const [expanded, setExpanded] = useState(null)

  const rows = Object.entries(topicStats)
    .map(([topic, s]) => {
      const total = s.correct + s.wrong
      const accuracy = total > 0 ? Math.round((s.correct / total) * 100) : 0
      return { topic, ...s, total, accuracy }
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.wrong - a.wrong)

  const accuracyColor = (acc) => (acc < 50 ? '#B3261E' : acc < 75 ? '#B8860B' : '#1E7B34')

  return (
    <div>
      <div className="card">
        <h2>Weak Topics / Chapters</h2>
        <p style={{ fontSize: 13, color: '#666' }}>
          Auto-built from every MCQ test you submit (Practice Exam, Revision tests, Other Exams
          SSC/RRB) — no manual logging needed. Topics are ranked weakest-accuracy first. Only
          questions you actually answered, with a known correct answer, count.
        </p>
      </div>

      {rows.length === 0 && (
        <div className="card">
          <p className="empty-hint">
            No data yet — attempt and submit a test anywhere in the app (Practice Exam, Revision,
            Other Exams) and this page will automatically fill in with your weak chapters/topics.
          </p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="card">
          {rows.map((r) => (
            <div key={r.topic} className="chapter-row" style={{ display: 'block' }}>
              <div
                className="title"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: r.wrong > 0 ? 'pointer' : 'default' }}
                onClick={() => r.wrong > 0 && setExpanded(expanded === r.topic ? null : r.topic)}
              >
                <span>{r.topic}</span>
                <span style={{ color: accuracyColor(r.accuracy), fontWeight: 700 }}>
                  {r.accuracy}% ({r.correct}/{r.total})
                </span>
              </div>
              {r.wrong > 0 && expanded === r.topic && (
                <div style={{ marginTop: 8 }}>
                  {r.wrongQuestions.map((q, i) => (
                    <div key={i} className="meta" style={{ marginBottom: 10, whiteSpace: 'pre-line' }}>
                      <strong>Q:</strong> {q.text}
                      <br />
                      Your answer: <span style={{ color: '#B3261E' }}>{q.yourAnswer}</span>
                      {' '}&middot; Correct: <span style={{ color: '#1E7B34' }}>{q.correctAnswer}</span>
                      {q.bank && <div style={{ fontStyle: 'italic', fontSize: 12 }}>From: {q.bank}</div>}
                    </div>
                  ))}
                </div>
              )}
              {r.wrong > 0 && expanded !== r.topic && (
                <div className="meta" style={{ fontSize: 12 }}>Tap to see the {r.wrong} question(s) you got wrong here</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
