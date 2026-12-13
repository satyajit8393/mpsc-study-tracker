import React from 'react'
import { Browser } from '@capacitor/browser'

// Reference PDFs for the B.Ed CET / Group C section. Files live in
// public/resources/ -- Vite copies public/* straight into dist/ at build
// time, so these are bundled into the offline APK exactly like any other
// static asset, no network/PC dependency to view them.
const DOCS = [
  { label: 'Govt. Exam Comparison 2027 (English)', file: 'Govt_Exam_Comparison_2027_English.pdf' },
  { label: 'Govt. Exam Comparison 2027 (Marathi)', file: 'Govt_Exam_Comparison_2027_Marathi.pdf' },
  { label: 'MAH B.Ed CET Study Plan (English)', file: 'MAH_BEd_CET_Study_Plan_English.pdf' },
  { label: 'MAH B.Ed CET Study Plan (Marathi)', file: 'MAH_BEd_CET_Study_Plan_Marathi.pdf' },
]

export default function Resources() {
  const openDoc = async (file) => {
    const url = new URL(`resources/${file}`, window.location.href).toString()
    try {
      await Browser.open({ url })
    } catch {
      window.open(url, '_blank')
    }
  }

  return (
    <div>
      <div className="card">
        <h2>Resources</h2>
        <p className="empty-hint">
          Reference PDFs for the B.Ed CET / MPSC Group C Prelim plan — exam comparisons and the full study plan.
        </p>
        {DOCS.map((d) => (
          <div className="doc-row" key={d.file} onClick={() => openDoc(d.file)}>
            <span className="doc-icon">📄</span>
            <span>{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
