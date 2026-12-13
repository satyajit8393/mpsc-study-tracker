import React, { useMemo } from 'react'
import gcQuestions from '../data/revision-questions-groupc.json'
import QuizBank from './QuizBank.jsx'

// Real MPSC Group C Combined Prelim papers for 2021-2025 are downloaded into
// D:\MPSC\exam_compare\MPSC_GroupC. Their question papers are SCANNED PDFs
// with no text layer, so OCR text came out garbled for dense Marathi+English
// text; every question below was instead transcribed by hand from the page
// images and cross-checked against that year's official final answer key
// (Set A column) -- every one is real, sourced, and verified, not
// fabricated. A few key entries that contradicted well-established facts
// were left out rather than guessed at.
export default function GroupCRevision() {
  const banks = useMemo(
    () => [{ key: 'gc_all', label: 'MPSC Group C Combined Prelim 2021-2025', questions: gcQuestions }],
    []
  )

  const count = gcQuestions.length

  return (
    <div>
      <QuizBank
        storageKey="mst_groupc_revision_attempts"
        banks={banks}
        intro={
          <div className="card">
            <p style={{ fontSize: 13, color: '#666' }}>
              Real questions transcribed from the official MPSC Group C Combined Prelim papers for
              2021, 2022, 2023, 2024 and 2025 (bilingual Marathi/English), each cross-checked
              against that year's final answer key and tagged with its question number as the
              source. {count} questions so far across all five years -- not the full paper for any
              single year, and more may be added over time.
            </p>
          </div>
        }
      />
    </div>
  )
}
