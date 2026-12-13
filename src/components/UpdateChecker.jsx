import React, { useEffect, useState } from 'react'
import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { APP_VERSION } from '../version.js'
import { PC_SERVER } from '../pcServer.js'

// On the PC (running `npm run dev`/Start-StudyTracker.bat), public/version.json
// is served live at the LAN IP below and always reflects the CURRENT release --
// no rebuild needed to update it, Vite serves it fresh from disk each request.
// This is the only thing the installed (offline, bundled) phone app ever talks
// to on the network: a single version check, once per app open. If the PC is
// off or unreachable, this silently does nothing -- the app works fully
// offline either way.
const VERSION_URL = `${PC_SERVER}/version.json`

export default function UpdateChecker() {
  const [remote, setRemote] = useState(null)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    // This update check only makes sense for the installed (offline, bundled)
    // Android app -- it points at the PC's LAN-only dev server. On the web
    // build (GitHub Pages/PWA) that server isn't reachable, and HTTPS pages
    // block the plain-HTTP request outright (mixed content), so skip it there.
    if (!Capacitor.isNativePlatform()) return
    let cancelled = false
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 4000)
    fetch(VERSION_URL, { signal: controller.signal, cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.version > APP_VERSION) setRemote(data)
      })
      .catch(() => { /* PC/server unreachable -- stay silent, app works offline */ })
      .finally(() => clearTimeout(timeout))
    return () => { cancelled = true; controller.abort() }
  }, [])

  if (!remote || dismissed) return null

  const openUpdate = async () => {
    try {
      await Browser.open({ url: remote.apkUrl })
    } catch {
      window.open(remote.apkUrl, '_system')
    }
  }

  return (
    <div
      style={{
        position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)',
        zIndex: 60, background: '#1F3864', color: '#fff', borderRadius: 8,
        padding: '10px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
        display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, maxWidth: '90vw',
      }}
    >
      <span>A new app version is available{remote.notes ? ` — ${remote.notes}` : ''}</span>
      <button onClick={openUpdate} style={{ background: '#FFD400', color: '#1F3864', fontWeight: 700 }}>
        Update
      </button>
      <button className="secondary" onClick={() => setDismissed(true)} style={{ background: 'transparent', color: '#cfe0ff', border: '1px solid #cfe0ff' }}>
        Later
      </button>
    </div>
  )
}
