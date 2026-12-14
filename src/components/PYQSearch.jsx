import React, { useMemo, useState } from 'react'
import { usePersistentState } from '../store.js'
import practiceQuestions from '../data/practice-questions.json'
import mainsMcq from '../data/mains-mcq-questions.json'
import mainsDescriptive from '../data/mains-2025-descriptive.json'
import { PC_SERVER } from '../pcServer.js'

const API_KEY_STORAGE = 'mst_claude_api_key'
const MODEL = 'claude-haiku-5-5'
const MAX_RESULTS = 8
const HISTORY_STORAGE = 'mst_pyq_search_history'
const MAX_HISTORY = 30

const PAPER_LABEL = {
  GS: 'Prelims GS',
  CSAT: 'Prelims CSAT',
  'GS-1': 'Mains GS-1',
  'GS-2': 'Mains GS-2',
  'GS-3': 'Mains GS-3',
  'GS-4': 'Mains GS-4',
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'of', 'in', 'on', 'at', 'to', 'for', 'and', 'or',
  'which', 'what', 'who', 'whom', 'with', 'by', 'from', 'as', 'that', 'this', 'these', 'those',
  'be', 'been', 'it', 'its', 'do', 'does', 'did', 'has', 'have', 'had', 'not', 'but', 'about',
  'following', 'above', 'below', 'correct', 'incorrect', 'statement', 'statements', 'consider',
])

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w))
}

// One flat, pre-tokenized index of every stored prelims/mains question, built
// once at module load (not per render) -- the datasets are static bundled
// JSON, so this never changes while the app is open.
const INDEX = [
  ...practiceQuestions.map((q) => ({
    id: q.id, year: q.year, paper: q.paper, questionText: q.questionText,
    options: q.options, correctAnswer: q.correctAnswer, kind: 'Prelims',
  })),
  ...mainsMcq.map((q) => ({
    id: q.id, year: q.year, paper: q.paper, questionText: q.questionText,
    options: q.options, correctAnswer: q.correctAnswer, kind: 'Mains (MCQ)',
  })),
  ...mainsDescriptive.map((q) => ({
    id: q.id, year: q.year, paper: q.paper, questionText: q.questionText,
    options: null, correctAnswer: null, modelAnswer: q.modelAnswer, kind: 'Mains (Descriptive)',
  })),
].map((q) => {
  const tokensArr = tokenize(q.questionText)
  return { ...q, tokens: new Set(tokensArr), tokensArr }
})

// Loose overlap: also counts a query word against a stored word when one is
// a prefix of the other (>=4 chars) -- catches typos, transliteration
// spelling variants (e.g. "shalbhogya" vs "shalabhoga") and plurals/suffixes
// that an exact-token match would otherwise miss entirely.
function fuzzyOverlap(qSet, qTokensArr, docTokensSet, docTokensArr) {
  let overlap = 0
  for (const t of qSet) {
    if (docTokensSet.has(t)) { overlap++; continue }
    if (t.length < 4) continue
    for (const d of docTokensArr) {
      if (d.length < 4) continue
      if (d.startsWith(t.slice(0, 4)) || t.startsWith(d.slice(0, 4))) { overlap += 0.6; break }
    }
  }
  return overlap
}

function search(query) {
  const qTokens = tokenize(query)
  if (qTokens.length === 0) return []
  const qSet = new Set(qTokens)
  const scored = INDEX.map((q) => {
    const overlap = fuzzyOverlap(qSet, qTokens, q.tokens, q.tokensArr)
    // Cosine-ish: reward matching a large fraction of both the query and the
    // stored question, not just raw overlap count (so a short query doesn't
    // automatically beat a precise one, and long questions aren't unfairly favored).
    const score = overlap === 0 ? 0 : overlap / Math.sqrt(qSet.size * q.tokens.size)
    return { q, overlap, score }
  })
  return scored
    .filter((s) => s.overlap >= Math.min(3, qSet.size) && s.score > 0.18)
    .sort((a, b) => b.score - a.score || b.overlap - a.overlap)
    .slice(0, MAX_RESULTS)
}

export default function PYQSearch() {
  const [apiKey] = usePersistentState(API_KEY_STORAGE, '')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [searched, setSearched] = useState('')
  const [aiAnswer, setAiAnswer] = useState(null)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState(null)
  const [history, setHistory] = usePersistentState(HISTORY_STORAGE, [])

  const totalIndexed = useMemo(() => INDEX.length, [])

  const runSearch = (overrideText) => {
    const text = (overrideText ?? query).trim()
    if (!text) return
    const found = search(text)
    setResults(found)
    setSearched(text)
    setQuery(text)
    setAiAnswer(null)
    setAiError(null)
    setHistory((prev) => [
      { text, matchCount: found.length, at: new Date().toISOString() },
      ...prev.filter((h) => h.text.toLowerCase() !== text.toLowerCase()),
    ].slice(0, MAX_HISTORY))
  }

  const clearHistory = () => {
    if (window.confirm('Clear your search history? This cannot be undone.')) setHistory([])
  }

  const askAi = async () => {
    if (!searched) return
    setAiBusy(true)
    setAiError(null)
    const context = (results || []).slice(0, 5).map((r, i) => {
      const opts = r.q.options ? r.q.options.map((o) => `${o.label}. ${o.text}`).join(' | ') : ''
      return `${i + 1}. [${r.q.year} ${PAPER_LABEL[r.q.paper] || r.q.paper}] ${r.q.questionText}${opts ? `\nOptions: ${opts}` : ''}`
    }).join('\n\n')

    if (!apiKey) {
      // No Claude key set -- fall back to the PC's local Ollama instead
      // (free, no API key, but only reachable while the PC is on and on
      // the same Wi-Fi).
      try {
        const res = await fetch(`${PC_SERVER}/api/ask`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ question: searched, context }),
          signal: AbortSignal.timeout(90000),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`)
        setAiAnswer(data.answer || '(empty response)')
      } catch (e) {
        setAiError(e.message || "Could not reach your PC's Ollama -- make sure the PC is on, Ollama is running, and this device is on the same Wi-Fi.")
      } finally {
        setAiBusy(false)
      }
      return
    }

    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 600,
          system: 'You are a focused study assistant for a student preparing for the MPSC Rajyaseva exam. Answer the question directly and concisely, in exam-ready terms.',
          messages: [{
            role: 'user',
            content: context
              ? `Question: ${searched}\n\nFor reference, here are similar questions found in the student's stored past MPSC prelims/mains papers:\n${context}\n\nAnswer the question directly.`
              : `Question: ${searched}\n\n(No matching question was found in the student's stored past MPSC prelims/mains papers.) Answer it directly.`,
          }],
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error?.message || `Request failed (${res.status})`)
      setAiAnswer((data.content || []).map((b) => b.text).join(''))
    } catch (e) {
      setAiError(e.message || 'Could not reach Claude.')
    } finally {
      setAiBusy(false)
    }
  }

  return (
    <div>
      <div className="card">
        <h2>Has This Been Asked Before?</h2>
        <p className="empty-hint" style={{ margin: 0 }}>
          Type any question and it's checked against {totalIndexed.toLocaleString()} questions from
          MPSC Prelims (GS + CSAT) and Mains papers, 2016-2026.
        </p>
      </div>

      <div className="card">
        <textarea
          rows={3}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); runSearch() }
          }}
          placeholder="Paste or type a question... (Enter to search, Shift+Enter for new line)"
          style={{ width: '100%', padding: 8, marginBottom: 8 }}
        />
        <button onClick={() => runSearch()} disabled={!query.trim()}>🔎 Search Past Papers</button>
      </div>

      {history.length > 0 && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <strong style={{ fontSize: 14 }}>Recent searches</strong>
            <button className="secondary" style={{ padding: '2px 8px', fontSize: 12 }} onClick={clearHistory}>Clear</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {history.map((h, i) => (
              <div
                key={i}
                onClick={() => runSearch(h.text)}
                style={{ cursor: 'pointer', fontSize: 13, padding: '4px 6px', borderRadius: 4 }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#f3f5fa' }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
              >
                {h.text} <span style={{ color: '#888' }}>({h.matchCount} match{h.matchCount === 1 ? '' : 'es'})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {results !== null && (
        <div className="card">
          {results.length === 0 ? (
            <p className="empty-hint" style={{ margin: 0 }}>
              No match found -- this question (or a close variant of it) hasn't appeared in any
              stored Prelims or Mains paper from 2016-2026.
            </p>
          ) : (
            <>
              <p style={{ margin: '0 0 10px', fontWeight: 600 }}>
                Yes -- found {results.length} matching question{results.length > 1 ? 's' : ''}:
              </p>
              {results.map(({ q, score }) => (
                <div key={q.id} style={{ padding: '10px 0', borderTop: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>
                    {q.kind} &middot; {q.year} &middot; {PAPER_LABEL[q.paper] || q.paper}
                    {score >= 0.6 && <span style={{ color: '#2A9D8F', marginLeft: 6 }}>&middot; strong match</span>}
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap', marginBottom: q.options ? 6 : 0 }}>{q.questionText}</div>
                  {q.options && (
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 14 }}>
                      {q.options.map((o) => (
                        <li key={o.label} style={{ fontWeight: q.correctAnswer === o.label ? 700 : 400, color: q.correctAnswer === o.label ? '#2A9D8F' : undefined }}>
                          {o.label}. {o.text}{q.correctAnswer === o.label ? ' ✓' : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                  {q.modelAnswer && <div style={{ fontSize: 13, color: '#555', marginTop: 4 }}>{q.modelAnswer}</div>}
                </div>
              ))}
            </>
          )}

          <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <button className="secondary" onClick={() => askAi()} disabled={aiBusy}>
              {aiBusy ? 'Asking...' : apiKey ? '🤖 Get an answer from Claude' : "🤖 Get an answer (via your PC's Ollama)"}
            </button>
            {!apiKey && (
              <p className="empty-hint" style={{ margin: '6px 0 0' }}>
                No Claude API key set -- this uses Ollama running on your PC instead (free, no key needed),
                reachable only while the PC is on and this device is on the same Wi-Fi.
              </p>
            )}
            {aiError && <p style={{ color: '#B3261E', fontSize: 13, marginTop: 8 }}>{aiError}</p>}
            {aiAnswer && (
              <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 8, background: '#f6f6f6', whiteSpace: 'pre-wrap' }}>
                {aiAnswer}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
