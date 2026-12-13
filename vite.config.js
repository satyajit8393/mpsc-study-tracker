import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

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

export default defineConfig({
  plugins: [react(), mpscNotificationPlugin()],
  server: { port: 5173, strictPort: false, host: '0.0.0.0' }
})
