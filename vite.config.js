import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, existsSync, statSync, createReadStream } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { backupPlugin } from './backup-server.js'
import { syncPlugin } from './sync-server.js'
import { askPlugin } from './ask-server.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const STATUS_PATH = path.join(__dirname, 'src', 'data', 'mpsc_notification_status.json')

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function readStatus() {
  if (!existsSync(STATUS_PATH)) return null
  try { return JSON.parse(readFileSync(STATUS_PATH, 'utf-8')) } catch { return null }
}

// Runs the Puppeteer MPSC-notification check once per real calendar day,
// the first time the dev server is asked for it after midnight -- not on
// every request. Kept as a dynamic import so the (heavy) puppeteer module
// only loads when the check actually fires, not on every dev-server start.
let checkInFlight = null
async function ensureTodaysCheck() {
  const cached = readStatus()
  if (cached && cached.checkedDateLocal === todayISO()) return cached
  if (!checkInFlight) {
    checkInFlight = import('./scripts/check_mpsc_notification.js')
      .then((mod) => mod.runCheck())
      .finally(() => { checkInFlight = null })
  }
  return checkInFlight
}

// Dev-server middleware exposing GET /api/mpsc-notification-status --
// the Bell icon's only way to reach this (the real site can't be fetched
// directly from the browser: CORS + its API is encrypted client-side JS).
function mpscNotificationPlugin() {
  return {
    name: 'mpsc-notification-status',
    configureServer(server) {
      server.middlewares.use('/api/mpsc-notification-status', async (req, res) => {
        try {
          const result = await ensureTodaysCheck()
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(result))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }))
        }
      })
    },
  }
}

// Serves APKs from ./releases at /releases/<name>.apk (the URL in public/version.json).
// They live OUTSIDE public/ on purpose: everything in public/ is copied into every
// build, so an APK kept there got packed inside the next APK (which then grew by
// the size of the previous one on every release).
const RELEASES_DIR = path.join(__dirname, 'releases')
function apkReleasesPlugin() {
  const serve = (req, res, next) => {
    const name = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
    if (!/^[\w.-]+\.apk$/i.test(name)) return next()
    const file = path.join(RELEASES_DIR, name)
    if (!existsSync(file)) return next()
    res.setHeader('Content-Type', 'application/vnd.android.package-archive')
    res.setHeader('Content-Length', statSync(file).size)
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`)
    res.setHeader('Cache-Control', 'no-store')
    createReadStream(file).pipe(res)
  }
  return {
    name: 'apk-releases',
    configureServer(server) { server.middlewares.use('/releases', serve) },
    configurePreviewServer(server) { server.middlewares.use('/releases', serve) },
  }
}

export default defineConfig({
  plugins: [
    react(),
    mpscNotificationPlugin(),
    apkReleasesPlugin(),
    // Stamps a fresh build-time query string onto the service worker
    // registration URL on every production build -- a changed registration
    // URL is what makes an already-installed PWA (iPhone/Android) actually
    // notice and fetch the new sw.js instead of running the one it cached
    // from install, which otherwise can keep serving an old, stale build
    // indefinitely (this is what broke Fasttrack Batch on an installed copy
    // after a mid-session fix had already shipped to the live site).
    {
      name: 'sw-build-stamp',
      transformIndexHtml(html) {
        return html.replace('__BUILD_TIME__', String(Date.now()))
      },
    },
    // Backups in a folder next to (not inside) the app folder: D:\MPSC\study-tracker-backups.
    // allowLan: the phone app on the same Wi-Fi can save its backups here too.
    backupPlugin({ prefix: 'mpsc-backup', dir: process.env.BACKUP_DIR || path.resolve(__dirname, '..', 'study-tracker-backups'), allowLan: true }),
    syncPlugin({ file: path.resolve(__dirname, '..', 'study-tracker-backups', 'sync-state.json'), allowLan: true }),
    askPlugin({ model: 'llama3.2:latest', allowLan: true }),
  ],
  // strictPort: never move to another port (5174 belongs to the finance tracker, and phones look for 5173)
  server: { port: 5173, strictPort: true, host: '0.0.0.0' },
  // Daily use (Start-StudyTracker.bat) now serves the production build via
  // `vite preview` instead of the dev server -- preview is a static file
  // server with no WebSocket/HMR, so it can't suffer the "Invalid hook call"
  // / blank-page glitch that dev mode did whenever its HMR websocket got
  // blocked (ad blockers, some corporate/antivirus proxies, etc.). Same
  // port as dev so every existing http://192.168.1.2:5173 reference
  // (PC_SERVER, the Android app, bookmarks) keeps working unchanged.
  preview: { port: 5173, strictPort: true, host: '0.0.0.0' }
})
