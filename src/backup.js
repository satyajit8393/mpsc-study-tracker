import JSZip from 'jszip'
import { PC_SERVER, isPhone } from './pcServer.js'

// Backup & Restore. Everything the app saves lives in this device's browser storage under "mst_*" keys.
// A backup is a .zip with data.json (used for restore) + readable .csv files. It is built here and saved by
// the PC's dev server (backup-server.js, started by Start-StudyTracker.bat) into D:\MPSC\study-tracker-backups.
// The installed phone app reaches the same PC over Wi-Fi (same address as the update check).
export const BACKUP_FORMAT = 'mpsc-study-tracker-backup'
// Never put secrets into backup files
const EXCLUDE = new Set(['mst_claude_api_key'])

export { isPhone }
// Always the full PC address, not a relative path -- this file also runs from
// the phone (Android app, iPhone PWA), which isn't served by the PC at all.
const API = () => `${PC_SERVER}/api/backups`
const device = () => (isPhone() ? 'phone' : 'pc')

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Every saved "mst_*" value (except secrets), parsed. */
export function collectState() {
  const out = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (!k || !k.startsWith('mst_') || EXCLUDE.has(k)) continue
    const raw = localStorage.getItem(k)
    try { out[k] = JSON.parse(raw) } catch { out[k] = raw }
  }
  return out
}

export const hasAnyData = (state = collectState()) => Object.keys(state).some((k) => k !== 'mst_sidebar_width')

const csvCell = (v) => {
  const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const toCsv = (rows) => {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))]
  return '\uFEFF' + [cols, ...rows.map((r) => cols.map((c) => r[c]))].map((r) => r.map(csvCell).join(',')).join('\r\n')
}
const LABELS = {
  mst_notebook: 'Notebook (Rajyaseva)',
  mst_notebook_groupc: 'Notebook (Group C)',
  mst_notebook_itprep: 'Notebook (IT prep)',
  mst_practice_attempts: 'Practice exam attempts',
  mst_mains_mcq_attempts: 'Mains MCQ attempts',
}

export async function buildBackupZip(state = collectState()) {
  const zip = new JSZip()
  zip.file('data.json', JSON.stringify({ format: BACKUP_FORMAT, version: 1, created_at: new Date().toISOString(), device: device(), data: state }))
  // Readable copies: lists as spreadsheets, plus a one-line-per-item summary
  const summary = []
  for (const [k, v] of Object.entries(state)) {
    const n = Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : 1
    summary.push({ 'Saved item': LABELS[k] || k, Entries: n })
    if (Array.isArray(v) && v.length && v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
      zip.file(`${(LABELS[k] || k).replace(/[^\w ()-]/g, '')}.csv`, toCsv(v))
    }
  }
  const topics = state.mst_topic_stats
  if (topics && typeof topics === 'object') {
    zip.file('Weak topics.csv', toCsv(Object.entries(topics).map(([topic, t]) => ({ Topic: topic, Correct: t.correct, Wrong: t.wrong }))))
  }
  zip.file('Summary.csv', toCsv(summary))
  zip.file('README.txt',
    'MPSC Study Tracker backup.\r\nTo restore: open the app -> Backup & Restore -> Restore from backup -> choose this .zip file.\r\n' +
    'The .csv files open in Excel. data.json is what the app uses to restore. The Claude API key is not included.\r\n')
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}

/** Reads a backup .zip, or an older "Export Progress (JSON)" file. Returns { state, createdAt, device }. */
export async function readBackup(blob) {
  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer())
  let parsed
  if (head[0] === 0x50 && head[1] === 0x4b) {
    let zip
    try { zip = await JSZip.loadAsync(blob) } catch { throw new Error('This file is not a valid .zip backup.') }
    const entry = zip.file('data.json')
    if (!entry) throw new Error('data.json was not found inside the zip. Please choose a backup made by this app.')
    parsed = JSON.parse(await entry.async('string'))
  } else {
    try { parsed = JSON.parse(await blob.text()) } catch { throw new Error('This file is not a backup made by this app.') }
  }
  if (parsed.format === BACKUP_FORMAT && parsed.data) return { state: parsed.data, createdAt: parsed.created_at, device: parsed.device }
  // Older export: { mst_profile: ..., mst_progress_2027: ... }
  if (parsed && typeof parsed === 'object' && Object.keys(parsed).some((k) => k.startsWith('mst_'))) return { state: parsed }
  throw new Error('This file is not an MPSC Study Tracker backup.')
}

/** Replaces all saved app data with the backup's. The API key stays as it is. */
export function applyState(state) {
  const keep = new Set(EXCLUDE)
  for (const k of Object.keys(localStorage)) if (k.startsWith('mst_') && !keep.has(k)) localStorage.removeItem(k)
  for (const [k, v] of Object.entries(state)) {
    if (!k.startsWith('mst_') || keep.has(k)) continue
    localStorage.setItem(k, JSON.stringify(v))
  }
}

const ok = async (r) => {
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.error || `Server error ${r.status}`)
  return body
}
const withTimeout = (ms) => {
  const c = new AbortController()
  setTimeout(() => c.abort(), ms)
  return c.signal
}

export const listBackups = (page = 1, size = 15) =>
  fetch(`${API()}?page=${page}&size=${size}`, { cache: 'no-store', signal: withTimeout(5000) }).then(ok)

export async function saveBackup(label) {
  const zip = await buildBackupZip()
  return fetch(`${API()}?label=${label}&device=${device()}`, { method: 'POST', body: zip, headers: { 'Content-Type': 'application/zip' }, signal: withTimeout(30000) }).then(ok)
}

export const downloadUrl = (name) => `${API()}/${encodeURIComponent(name)}`

export async function fetchBackup(name) {
  const r = await fetch(downloadUrl(name), { cache: 'no-store' })
  if (!r.ok) throw new Error('Could not open that backup.')
  return r.blob()
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export const backupFileName = (label = '') => `mpsc-backup-${today()}-${device()}${label ? `-${label}` : ''}.zip`

/** Today's automatic backup, once per day per device. Quietly does nothing if the PC is off or unreachable. */
export async function ensureDailyBackup() {
  if (!hasAnyData()) return null
  try { return await saveBackup('daily') } catch { return null }
}
