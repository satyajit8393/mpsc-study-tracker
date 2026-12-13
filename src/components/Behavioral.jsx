import React, { useState } from 'react'
import qa from '../data/behavioral-qa.json'

// Managerial & behavioral round prep -- grouped by the week it's scheduled
// (Saturdays, 2 questions/week), each with a researched answer framework
// rather than a canned script, since interviewers probe for genuine
// reasoning over a memorized answer.
export default function Behavioral() {
  const [expanded, setExpanded] = useState(null)
  const weeks = [...new Set(qa.map((q) => q.week))]

  return (
    <div>
      <div className="card">
        <h2>Managerial &amp; Behavioral Round Prep</h2>
        <p style={{ fontSize: 13, color: '#666' }}>
          16 frequently-reported questions (2/week, scheduled on Saturdays) grounded in real
          candidate interview reports and standard behavioral-interview guidance -- conflict
          management, project delivery, leadership/mentoring, ownership of incidents, feedback,
          prioritization, and negotiation. Each has a STAR-based answer framework to adapt with your
          own real examples, not a script to memorize word-for-word.
        </p>
      </div>
      {weeks.map((week) => (
        <div className="card" key={week}>
          <h3 style={{ marginTop: 0 }}>{week}</h3>
          {qa.filter((q) => q.week === week).map((q) => (
            <div className="chapter-row" key={q.id} style={{ display: 'block' }}>
              <div
                className="title"
                style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer' }}
                onClick={() => setExpanded(expanded === q.id ? null : q.id)}
              >
                <span>
                  <span className="badge badge-subject">{q.category}</span> {q.question}
                </span>
              </div>
              {expanded === q.id && (
                <div className="meta" style={{ marginTop: 8, whiteSpace: 'pre-line' }}>{q.framework}</div>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
