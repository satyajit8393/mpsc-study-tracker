import { SYNC_KEYS, mergeState } from './sync-merge.js'
import { PC_SERVER } from './pcServer.js'

const API = `${PC_SERVER}/api/sync`

function collectLocal() {
  const out = {}
  for (const k of SYNC_KEYS) {
    const raw = localStorage.getItem(k)
    if (raw == null) continue
    try { out[k] = JSON.parse(raw) } catch { /* ignore corrupt value */ }
  }
  return out
}

// Writes the merged result into localStorage and tells every open
// usePersistentState hook for that key to pick it up immediately (plain
// localStorage.setItem doesn't re-render anything already mounted).
function applyMerged(merged) {
  for (const key of SYNC_KEYS) {
    if (merged[key] === undefined) continue
    const raw = localStorage.getItem(key)
    const current = raw ? JSON.parse(raw) : undefined
    const nextJSON = JSON.stringify(merged[key])
    if (raw === nextJSON) continue
    localStorage.setItem(key, nextJSON)
    if (JSON.stringify(current) !== nextJSON) {
      window.dispatchEvent(new CustomEvent('mst-sync-update', { detail: { key, value: merged[key] } }))
    }
  }
}

/**
 * One round of sync: send this device's progress, merge with whatever the PC
 * already has (and whatever other devices already pushed), write the merged
 * result back here. Silently does nothing if the PC is off/unreachable --
 * same philosophy as backups and the update check.
 */
export async function syncNow() {
  try {
    const local = collectLocal()
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(local),
      signal: AbortSignal.timeout(6000),
    })
    if (!r.ok) return false
    const merged = await r.json()
    // Merge again locally in case something changed on this device between
    // collectLocal() above and the response coming back.
    applyMerged(mergeState(collectLocal(), merged))
    return true
  } catch {
    return false
  }
}
