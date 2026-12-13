// Pure merge logic for cross-device progress sync -- no DOM/localStorage/fetch.
// Imported both by the client (src/sync.js, via Vite) and by the plain-Node
// sync server (sync-server.js) at the project root, so both sides agree on
// exactly how a merge works.

// Everything the devices need to agree on. Deliberately NOT the whole app
// state (markers/filters/week-links/sidebar width etc. stay device-local) --
// only progress, which is what should never get lost when switching devices.
export const SYNC_KEYS = [
  'mst_progress_2027',
  'mst_progress_2028',
  'mst_progress_groupc',
  'mst_progress_itprep',
  'mst_notebook',
  'mst_notebook_groupc',
  'mst_notebook_itprep',
]

// Read-state maps (chapterRead/dayDone/dayRev) only ever go false -> true on
// a merge, never back. That's the point: once a chapter is marked read on
// any device, every device should end up showing it read -- a merge must
// never silently un-mark something you already did.
function mergeBoolMap(a, b) {
  const out = { ...(a || {}) }
  for (const k in (b || {})) {
    if (b[k]) out[k] = true
  }
  return out
}

function mergeProgress(a, b) {
  if (!a) return b || null
  if (!b) return a
  return {
    chapterRead: mergeBoolMap(a.chapterRead, b.chapterRead),
    dayDone: mergeBoolMap(a.dayDone, b.dayDone),
    dayRev: mergeBoolMap(a.dayRev, b.dayRev),
  }
}

// Notebook entries are appended, never edited in place -- union by id, keep
// both sides' entries.
function mergeNotebook(a, b) {
  if (!Array.isArray(a)) return Array.isArray(b) ? b : []
  if (!Array.isArray(b)) return a
  const seen = new Map()
  for (const item of a) if (item && item.id != null) seen.set(item.id, item)
  for (const item of b) if (item && item.id != null && !seen.has(item.id)) seen.set(item.id, item)
  return [...seen.values()]
}

const isProgressKey = (key) => key.startsWith('mst_progress_')
const isNotebookKey = (key) => key.startsWith('mst_notebook')

/** Merge two { [SYNC_KEYS[i]]: value } objects into one. Either side may be partial/missing. */
export function mergeState(a = {}, b = {}) {
  const out = {}
  for (const key of SYNC_KEYS) {
    const av = a[key]
    const bv = b[key]
    if (isProgressKey(key)) out[key] = mergeProgress(av, bv)
    else if (isNotebookKey(key)) out[key] = mergeNotebook(av, bv)
    else out[key] = av !== undefined ? av : bv
  }
  return out
}
