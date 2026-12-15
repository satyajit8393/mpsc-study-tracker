import React, { useState } from 'react'
import ApexLogo from './ApexLogo.jsx'

export default function Login({ onLogin }) {
  const [name, setName] = useState('')

  const submit = (e) => {
    e.preventDefault()
    const trimmed = name.trim() || 'Aspirant'
    onLogin(trimmed)
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1>MPSC Study Tracker</h1>
        <p>Enter your name to personalize your dashboard.</p>
        <form onSubmit={submit}>
          <input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <button type="submit">Start Tracking</button>
        </form>
        <div className="login-note">
          This is a local profile only — stored in this browser's storage.
          There is no account system or server; nobody else can see this,
          and it won't sync across devices. Use Export/Import (in the sidebar)
          to back up or move your progress.
        </div>
        <div className="powered-by">
          <ApexLogo />
          <div>Powered by Apex Intelligence</div>
          <div>Developed by Satyajit Mali</div>
        </div>
      </div>
    </div>
  )
}
