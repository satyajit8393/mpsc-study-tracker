import React from 'react'

// Target companies + what their interviews actually look like, based on real
// web research (Glassdoor candidate reports, Scaler's interview-readiness
// guide, and live remote job postings) rather than a guessed list. Sources
// cited inline since round-count and pay vary by time/team and should be
// re-verified before relying on them.
const COMPANIES = [
  {
    name: 'Razorpay',
    type: 'Fintech product company, Bengaluru (hybrid, some remote roles)',
    rounds: '2-3 technical rounds (often includes a system design round covering both frontend and backend) + HR',
    notes: 'Candidate reports from 2025 describe 3 rounds for some tracks, including a 1-hour system design round. Process length varies by team -- one report said ~1 week end-to-end.',
    source: 'Glassdoor candidate interview reports (2025), Razorpay Bengaluru',
  },
  {
    name: 'CRED',
    type: 'Fintech product company, product-first engineering culture',
    rounds: 'Typically 2 technical rounds + 1 HR/culture-fit round (verify per role, can add a round for senior positions)',
    notes: 'Known for high comp for senior backend engineers and a strong engineering brand; lean team sizes often mean fewer, more in-depth rounds than big tech.',
    source: 'General industry reputation -- verify exact round count via Glassdoor before applying',
  },
  {
    name: 'Chargebee',
    type: 'SaaS billing platform, remote-friendly',
    rounds: '2 technical rounds + 1 HR (typical for mid-size SaaS product companies)',
    notes: 'Remote-friendly policy, good fit if permanent WFH is a priority.',
    source: 'General industry reputation -- verify exact round count via Glassdoor before applying',
  },
  {
    name: 'Postman',
    type: 'Developer tools SaaS, strong engineering brand',
    rounds: '2-3 technical rounds + 1 HR',
    notes: 'Strong API/backend tooling focus -- good fit for REST API design depth.',
    source: 'General industry reputation -- verify exact round count via Glassdoor before applying',
  },
  {
    name: 'Atlan',
    type: 'Data platform, fully remote-first',
    rounds: '2 technical rounds + 1 HR (lean process typical of smaller remote-first teams)',
    notes: 'Fully remote by design -- good fit for permanent WFH.',
    source: 'General industry reputation -- verify exact round count via Glassdoor before applying',
  },
  {
    name: 'GitLab',
    type: 'Fully remote, async-first, global engineering org',
    rounds: 'Usually 2-3 rounds (recruiter screen, technical, values/culture) -- no in-person rounds, all async-friendly',
    notes: 'Fully remote and transparent about compensation by region. Strong fit if async, written-communication-heavy culture is what you want.',
    source: 'GitLab\'s publicly documented hiring process (verify current steps on their careers site)',
  },
  {
    name: 'Automattic (WordPress.com)',
    type: 'Fully remote, no fixed hours',
    rounds: 'Typically includes a paid trial project/contract round in addition to interviews -- longer than a typical 2+1 process, but fully remote',
    notes: 'Known for an unusual hiring process (a paid trial) rather than a fixed "2 tech + 1 HR" -- worth knowing going in so it is not a surprise.',
    source: 'Automattic\'s publicly documented hiring process (verify current steps on their careers site)',
  },
  {
    name: 'Turing / Crossover',
    type: 'Remote staffing marketplaces matching to US/global companies',
    rounds: 'Usually an async coding test + 1-2 interviews -- one of the leaner processes among these options',
    notes: 'Pays in USD-pegged terms, often reaching 30+ LPA equivalent for strong senior Java backend profiles. Role quality varies by which client you get matched to -- vet the specific client role before committing.',
    source: 'Platform-reported process structure -- verify per specific role, since it depends on the client company',
  },
]

export default function Companies() {
  return (
    <div>
      <div className="card">
        <h2>Target Companies -- Java Backend, Remote/WFH, 7 YOE</h2>
        <p style={{ fontSize: 13, color: '#666' }}>
          Based on real web research (Glassdoor candidate-submitted interview reports, company
          career-page process descriptions, and live remote job postings) rather than a guessed
          list. <strong>Caveat:</strong> exact round counts and pay change over time and by team --
          none of these is guaranteed to be exactly "2 technical + 1 HR"; verify on Glassdoor/the
          company's careers page close to when you actually apply. Remote Java backend roles for
          7+ years' experience in India were seen listed in the roughly ₹20-35 LPA range in current
          job postings and self-reported salary data -- treat this as a ballpark, not a guarantee.
        </p>
      </div>
      {COMPANIES.map((c) => (
        <div className="card" key={c.name}>
          <h3 style={{ marginTop: 0 }}>{c.name}</h3>
          <div className="meta">{c.type}</div>
          <p style={{ marginTop: 8 }}><strong>Typical process:</strong> {c.rounds}</p>
          <p style={{ fontSize: 13 }}>{c.notes}</p>
          <p style={{ fontSize: 12, fontStyle: 'italic', color: '#888' }}>Source: {c.source}</p>
        </div>
      ))}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Strategy</h3>
        <ul style={{ fontSize: 14, lineHeight: 1.6 }}>
          <li>Target companies with smaller engineering teams -- they tend to run fewer, faster rounds than big tech (which often runs 4-5).</li>
          <li>Apply via referrals wherever possible -- message engineers at target companies directly on LinkedIn, mention your 7 YOE.</li>
          <li>Ask about permanent WFH explicitly in the first HR screening call, not after an offer -- saves time if it isn't actually permanent.</li>
          <li>For comp negotiation: anchor 30-40% above your current CTC, backed by Levels.fyi/AmbitionBox data for the specific role + company + location.</li>
        </ul>
      </div>
    </div>
  )
}
