import React, { useMemo, useState } from 'react'
import weeks from '../data/itprep-revision-weekly.json'
import QuizBank from './QuizBank.jsx'
import { fmtDate } from './PacingProjection.jsx'

function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Sunday revision test for the IT Interview Prep track -- 50 self-authored
// MCQs per week (interview-style, not from an official exam) plus 2 real,
// well-known coding problems matching that week's DSA topics, each with a
// worked Java solution to study since this app has no code execution.
export default function ITPrepRevision() {
  const [tab, setTab] = useState('mcq') // mcq | coding
  const [codingWeekKey, setCodingWeekKey] = useState(weeks[0]?.weekId ?? null)

  const weekBanks = useMemo(
    () => weeks.map((w) => ({
      key: w.weekId,
      label: `${w.weekLabel} Revision Test`,
      meta: `${fmtDate(parseISO(w.startDate))} - ${fmtDate(parseISO(w.endDate))} -- test on ${fmtDate(parseISO(w.revisionDate))}`,
      questions: w.questions,
      chaptersCovered: w.chaptersCovered,
    })),
    []
  )

  const codingWeek = weeks.find((w) => w.weekId === codingWeekKey)

  return (
    <div>
      <div className="card">
        <h2>Sunday Revision Test</h2>
        <div className="toolbar">
          <button className={tab === 'mcq' ? '' : 'secondary'} onClick={() => setTab('mcq')}>
            50 MCQs / Week
          </button>
          <button className={tab === 'coding' ? '' : 'secondary'} onClick={() => setTab('coding')}>
            Coding Problems (2 / Week)
          </button>
        </div>
      </div>

      {tab === 'mcq' && (
        <QuizBank
          storageKey="mst_itprep_revision_attempts"
          banks={weekBanks}
          intro={
            <div className="card">
              <p style={{ fontSize: 13, color: '#666' }}>
                One 50-question MCQ test per week, generated only from that week's actually-scheduled
                DSA and review topics -- meant for the Sunday revision slot. Self-authored at a level
                appropriate for a 7-year-experienced Java backend candidate, not an official exam, so
                there is no official key to cross-check against -- a wrong answer is a prompt to
                re-read that topic.
              </p>
            </div>
          }
        />
      )}

      {tab === 'coding' && (
        <div>
          <div className="card">
            <p style={{ fontSize: 13, color: '#666', marginBottom: 10 }}>
              2 real, commonly-asked interview coding problems per week, matching that week's DSA
              topics. This app has no code runner -- solve each on paper/IDE first, then compare
              against the worked Java solution below.
            </p>
            <div className="toolbar" style={{ flexWrap: 'wrap' }}>
              {weeks.map((w) => (
                <button
                  key={w.weekId}
                  className={codingWeekKey === w.weekId ? '' : 'secondary'}
                  onClick={() => setCodingWeekKey(w.weekId)}
                >
                  {w.weekLabel}
                </button>
              ))}
            </div>
          </div>
          {codingWeek?.codingQuestions.map((c) => (
            <div className="card" key={c.id}>
              <h3 style={{ marginTop: 0 }}>{c.title}</h3>
              <div className="meta" style={{ marginBottom: 8 }}>
                {c.difficulty} &middot; {c.companyTag}
              </div>
              <p style={{ whiteSpace: 'pre-line' }}>{c.problemStatement}</p>
              {c.exampleInput && (
                <p style={{ fontSize: 13 }}>
                  <strong>Example input:</strong> {c.exampleInput}<br />
                  <strong>Example output:</strong> {c.exampleOutput}
                </p>
              )}
              {c.approachHint && (
                <details style={{ marginTop: 8 }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Approach hint</summary>
                  <p style={{ marginTop: 6, whiteSpace: 'pre-line' }}>{c.approachHint}</p>
                </details>
              )}
              <details style={{ marginTop: 8 }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Sample Java solution</summary>
                <pre style={{ background: '#1e1e2e', color: '#e4ebf7', padding: 12, borderRadius: 6, overflowX: 'auto', fontSize: 13, marginTop: 6 }}>
                  {c.sampleSolution}
                </pre>
              </details>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
