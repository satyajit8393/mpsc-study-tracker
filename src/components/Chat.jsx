import React, { useRef, useState, useEffect } from 'react'
import { usePersistentState } from '../store.js'

// Per-track chat so Rajyaseva and B.Ed CET/Group C conversations never mix --
// same reasoning as the separate Notebooks in App.jsx. The API key itself is
// shared across tracks (one Anthropic account pays for both), stored once.
const SYSTEM_PROMPTS = {
  rajyaseva: 'You are a focused study assistant for a student preparing for the MPSC (Maharashtra Public Service Commission) Rajyaseva exam (Prelims + Mains, GS and CSAT). Answer exam-prep questions -- explaining concepts, clarifying NCERT/State Board topics, polity/history/geography/economy doubts, current affairs relevant to MPSC, answering practice questions, and giving study strategy advice. Keep answers concise and exam-focused unless asked for more depth.',
  groupc: 'You are a focused study assistant for a student preparing for the Maharashtra B.Ed CET / Group C exams. Answer exam-prep questions -- explaining concepts, clarifying syllabus topics, answering practice questions, and giving study strategy advice. Keep answers concise and exam-focused unless asked for more depth.',
}

const MODEL = 'claude-haiku-5-5'
const API_KEY_STORAGE = 'mst_claude_api_key'

function ApiKeySetup({ onSaved }) {
  const [input, setInput] = useState('')
  return (
    <div className="card">
      <h2>Connect Claude</h2>
      <p style={{ fontSize: 13, color: '#666' }}>
        To use this chat, paste your own Anthropic (Claude) API key -- get one at{' '}
        <strong>console.anthropic.com</strong>. It's stored only on this phone (never sent
        anywhere except directly to Anthropic's API when you send a message), and usage is billed
        to your own Anthropic account.
      </p>
      <input
        type="password"
        placeholder="sk-ant-..."
        value={input}
        onChange={(e) => setInput(e.target.value)}
        style={{ width: '100%', padding: 8, marginBottom: 10 }}
      />
      <button onClick={() => input.trim() && onSaved(input.trim())}>Save &amp; Continue</button>
    </div>
  )
}

export default function Chat({ track }) {
  const isGroupC = track === 'groupc'
  const storageKey = isGroupC ? 'mst_chat_groupc' : 'mst_chat_rajyaseva'
  const [apiKey, setApiKey] = usePersistentState(API_KEY_STORAGE, '')
  const [messages, setMessages] = usePersistentState(storageKey, [])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [changingKey, setChangingKey] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  if (!apiKey || changingKey) {
    return (
      <ApiKeySetup
        onSaved={(key) => {
          setApiKey(key)
          setChangingKey(false)
        }}
      />
    )
  }

  const send = async () => {
    const text = draft.trim()
    if (!text || sending) return
    const next = [...messages, { role: 'user', content: text }]
    setMessages(next)
    setDraft('')
    setSending(true)
    setError(null)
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
          max_tokens: 1024,
          system: SYSTEM_PROMPTS[isGroupC ? 'groupc' : 'rajyaseva'],
          messages: next.map((m) => ({ role: m.role, content: m.content })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.error?.message || `Request failed (${res.status})`)
      }
      const reply = (data.content || []).map((b) => b.text).join('')
      setMessages((prev) => [...prev, { role: 'assistant', content: reply || '(empty response)' }])
    } catch (e) {
      setError(e.message || 'Could not reach Claude -- check your internet connection and API key.')
    } finally {
      setSending(false)
    }
  }

  const clearChat = () => {
    if (window.confirm('Clear this chat history? This cannot be undone.')) setMessages([])
  }

  return (
    <div>
      <div className="card">
        <h2>Ask Claude -- {isGroupC ? 'B.Ed CET / Group C' : 'Rajyaseva'}</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="secondary" onClick={() => setChangingKey(true)}>Change API Key</button>
          <button className="secondary" onClick={clearChat}>Clear Chat</button>
        </div>
      </div>

      <div className="card" style={{ minHeight: 200 }}>
        {messages.length === 0 && (
          <p className="empty-hint">
            Ask anything about your {isGroupC ? 'B.Ed CET / Group C' : 'MPSC Rajyaseva'} prep --
            a concept you're stuck on, a practice question, revision strategy, etc.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              margin: '10px 0',
              padding: '8px 12px',
              borderRadius: 8,
              background: m.role === 'user' ? '#eef3fb' : '#f6f6f6',
              whiteSpace: 'pre-wrap',
            }}
          >
            <strong>{m.role === 'user' ? 'You' : 'Claude'}:</strong> {m.content}
          </div>
        ))}
        {sending && <p className="empty-hint">Claude is thinking...</p>}
        {error && <p style={{ color: '#B3261E', fontSize: 13 }}>{error}</p>}
        <div ref={bottomRef} />
      </div>

      <div className="card" style={{ position: 'sticky', bottom: 0 }}>
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="Type your question... (Enter to send, Shift+Enter for new line)"
          style={{ width: '100%', padding: 8, marginBottom: 8 }}
        />
        <button onClick={send} disabled={sending || !draft.trim()}>Send</button>
      </div>
    </div>
  )
}
