import React, { useState } from 'react'
import sscQuestions from '../data/revision-questions-ssc.json'
import rrbQuestions from '../data/revision-questions-rrb.json'
import QuizBank from './QuizBank.jsx'

// Real previous-year question papers for other competitive exams (SSC, RRB,
// etc.), downloaded into D:\MPSC\exam_compare\<post name>. Each question was
// transcribed from the official paper (or an official response-sheet with
// the correct option marked) and cross-checked against independently known
// facts before being added here -- not fabricated.
const EXAMS = [
  {
    key: 'ssc',
    label: 'SSC CGL',
    fullName: 'Staff Selection Commission — Combined Graduate Level',
    questions: sscQuestions,
  },
  {
    key: 'rrb',
    label: 'RRB NTPC',
    fullName: 'Railway Recruitment Board — Non-Technical Popular Categories',
    questions: rrbQuestions,
  },
]

export default function OtherExamsRevision() {
  const [examKey, setExamKey] = useState(null)
  const exam = EXAMS.find((e) => e.key === examKey)

  if (!exam) {
    return (
      <div>
        <div className="card">
          <h2>Other Exams — Post-wise Question Papers</h2>
          <p style={{ fontSize: 13, color: '#666' }}>
            Real previous-year question papers for other competitive exams, organised by exam post.
            Pick a post below to see its questions with answers, each tagged with its exact source
            (exam, year, shift, question number).
          </p>
        </div>
        <div className="card">
          {EXAMS.map((e) => (
            <button
              type="button"
              key={e.key}
              className="doc-row"
              style={{ width: '100%', textAlign: 'left', background: 'none', border: '1px solid #ddd', cursor: 'pointer' }}
              onClick={() => setExamKey(e.key)}
            >
              <span className="doc-icon">📝</span>
              <span>
                <strong>{e.label}</strong> — {e.fullName} ({e.questions.length} questions)
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const banks = [{ key: exam.key, label: exam.label, questions: exam.questions }]

  return (
    <div>
      <button className="secondary" onClick={() => setExamKey(null)} style={{ marginBottom: 12 }}>&larr; All Exams</button>
      <QuizBank
        storageKey={`mst_other_exam_attempts_${exam.key}`}
        banks={banks}
        intro={
          <div className="card">
            <h2>{exam.label}</h2>
            <p style={{ fontSize: 13, color: '#666' }}>
              Real questions transcribed from official {exam.fullName} papers, each tagged with its
              source question number and verified before inclusion.
            </p>
          </div>
        }
      />
    </div>
  )
}
