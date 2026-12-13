import React, { useMemo, useState } from 'react'
import subjects from '../data/revision-questions.json'
import weeks from '../data/revision-weekly-questions.json'
import QuizBank from './QuizBank.jsx'
import { fmtDate } from './PacingProjection.jsx'

function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export default function Revision() {
  const [tab, setTab] = useState('week') // week | subject

  const subjectBanks = useMemo(
    () => subjects.map((s) => ({ key: s.subject, label: s.subject, questions: s.questions })),
    []
  )
  const weekBanks = useMemo(
    () => weeks.map((w) => ({
      key: w.weekId,
      label: `${w.weekLabel} — Revision on ${fmtDate(parseISO(w.revisionDate))}`,
      meta: `${fmtDate(parseISO(w.startDate))} – ${fmtDate(parseISO(w.endDate))}`,
      questions: w.questions,
      chaptersCovered: w.chaptersCovered,
    })),
    []
  )

  return (
    <div>
      <div className="card">
        <h2>Revision Test</h2>
        <div className="toolbar">
          <button className={tab === 'week' ? '' : 'secondary'} onClick={() => setTab('week')}>
            By Week (Sat/Sun revision)
          </button>
          <button className={tab === 'subject' ? '' : 'secondary'} onClick={() => setTab('subject')}>
            By Subject
          </button>
        </div>
      </div>

      {tab === 'week' && (
        <QuizBank
          storageKey="mst_revision_attempts_week"
          banks={weekBanks}
          intro={
            <div className="card">
              <p style={{ fontSize: 13, color: '#666' }}>
                One test per week, generated only from that week's actually-scheduled Green/Orange
                NCERT &amp; State-Board chapters — meant for the Saturday/Sunday revision block.
                Covers every week from the start of Phase A through its 16 May 2027 NCERT deadline.
                Self-authored in MPSC Prelims style, not an official paper, so there is no official
                key to cross-check — a wrong answer is a prompt to re-read that chapter.
              </p>
            </div>
          }
        />
      )}

      {tab === 'subject' && (
        <QuizBank
          storageKey="mst_revision_attempts_subject"
          banks={subjectBanks}
          intro={
            <div className="card">
              <p style={{ fontSize: 13, color: '#666' }}>
                One MCQ bank per GS/CSAT subject, covering the full NCERT/State-Board and
                reference-book syllabus for that subject. Self-authored, written in the real MPSC
                Prelims style — multi-statement "which of the above is/are correct", match-the-pairs,
                and assertion-based items — based on analysing the real past-paper bank in Practice
                Exam. A revision drill, not an official answer key.
              </p>
            </div>
          }
        />
      )}
    </div>
  )
}
