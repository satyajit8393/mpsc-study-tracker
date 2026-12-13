import React, { useEffect, useState } from 'react'
import { usePersistentState } from '../store.js'

// Polls the dev-server's /api/mpsc-notification-status endpoint (backed by
// a once-daily headless-browser check of the real mpsc.gov.in site -- see
// scripts/check_mpsc_notification.js) and surfaces a bell + popup when the
// Rajyaseva 2027 Prelims advertisement looks like it has gone live. The
// actual site can't be checked directly from the browser (CORS, and its API
// is encrypted client-side JS), hence the server-side proxy.
export default function NotificationBell() {
  const [status, setStatus] = useState(null)
  const [showPopup, setShowPopup] = useState(false)
  const [dismissedAt, setDismissedAt] = usePersistentState('mst_mpsc_notif_dismissed_at', null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/mpsc-notification-status')
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        setStatus(data)
        // Pop up automatically only if found AND not already dismissed for
        // this exact check (a fresh re-check that still finds it, e.g. the
        // next day, should pop up again even if an earlier one was dismissed).
        if (data.found && dismissedAt !== data.checkedAt) {
          setShowPopup(true)
        }
      })
      .catch((err) => {
        if (!cancelled) setStatus({ ok: false, error: String(err) })
      })
    return () => { cancelled = true }
  }, [])

  const openBell = () => setShowPopup(true)
  const closePopup = () => {
    setShowPopup(false)
    if (status?.found) setDismissedAt(status.checkedAt)
  }

  const hasAlert = !!status?.found

  return (
    <>
      <button
        type="button"
        onClick={openBell}
        title={
          !status ? 'Checking MPSC site…'
            : status.ok === false ? 'Last check failed — click for details'
            : hasAlert ? 'Rajyaseva 2027 notification may be out!' : 'No Rajyaseva 2027 notification yet'
        }
        style={{
          position: 'fixed',
          // Pushes below the iPhone notch/Dynamic Island when installed as a
          // PWA -- 0 on Android/desktop, so this never moves it there.
          top: 'calc(16px + env(safe-area-inset-top))',
          right: 24,
          zIndex: 50,
          width: 44,
          height: 44,
          borderRadius: '50%',
          border: 'none',
          background: hasAlert ? '#B3261E' : '#1F3864',
          color: '#fff',
          fontSize: 20,
          cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
        }}
      >
        🔔
        {hasAlert && (
          <span
            style={{
              position: 'absolute',
              top: -2,
              right: -2,
              width: 14,
              height: 14,
              borderRadius: '50%',
              background: '#FFD400',
              border: '2px solid #fff',
            }}
          />
        )}
      </button>

      {showPopup && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100,
          }}
          onClick={closePopup}
        >
          <div
            className="card"
            style={{ maxWidth: 480, margin: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            {!status && <p>Checking the MPSC site…</p>}

            {status && status.ok === false && (
              <>
                <h2>Check failed</h2>
                <p className="empty-hint">
                  Couldn't complete today's automatic check of mpsc.gov.in: {status.error || 'unknown error'}.
                  Please check <a href="https://mpsc.gov.in" target="_blank" rel="noreferrer">mpsc.gov.in</a> manually.
                </p>
              </>
            )}

            {status && status.ok && status.found && (
              <>
                <h2 style={{ color: '#B3261E' }}>Possible Rajyaseva 2027 notification!</h2>
                <p>Today's automatic check of mpsc.gov.in found an item that may be the Prelims 2027 recruitment advertisement:</p>
                <ul>
                  {status.matchedItems.map((t, i) => <li key={i} style={{ marginBottom: 6 }}>{t}</li>)}
                </ul>
                <p className="empty-hint">
                  This is an automated keyword match, not a guarantee — please verify on{' '}
                  <a href="https://mpsc.gov.in" target="_blank" rel="noreferrer">mpsc.gov.in</a> directly before relying on it.
                </p>
              </>
            )}

            {status && status.ok && !status.found && (
              <>
                <h2>No Rajyaseva 2027 notification yet</h2>
                <p className="empty-hint">
                  Last checked: {new Date(status.checkedAt).toLocaleString()}. The app checks automatically once a day
                  while it's open (it can't check while closed). You can also check{' '}
                  <a href="https://mpsc.gov.in" target="_blank" rel="noreferrer">mpsc.gov.in</a> yourself anytime.
                </p>
              </>
            )}

            <button className="secondary" onClick={closePopup} style={{ marginTop: 10 }}>Close</button>
          </div>
        </div>
      )}
    </>
  )
}
