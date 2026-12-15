import { useEffect, useState } from 'react'
import { Browser } from '@capacitor/browser'
import { pdfFolderName } from './bookNames.js'

const manifestCache = {}
const manifestInflight = {}

// A public/<folder>/manifest.json is a plain static JSON file (regenerated
// by its generator script whenever PDFs are added/removed) listing every
// PDF actually present -- fetched once per folder and cached for the
// session, so every "Open PDF" button check is just a lookup, not a fetch.
function loadManifestAt(folder) {
  if (manifestCache[folder]) return Promise.resolve(manifestCache[folder])
  if (manifestInflight[folder]) return manifestInflight[folder]
  manifestInflight[folder] = fetch(`${folder}/manifest.json`)
    .then((r) => (r.ok ? r.json() : []))
    .then((data) => { manifestCache[folder] = Array.isArray(data) ? data : []; return manifestCache[folder] })
    .catch(() => { manifestCache[folder] = []; return manifestCache[folder] })
  return manifestInflight[folder]
}

export function useManifestAt(folder) {
  const [manifest, setManifest] = useState(manifestCache[folder] || [])
  useEffect(() => {
    let alive = true
    loadManifestAt(folder).then((m) => { if (alive) setManifest(m) })
    return () => { alive = false }
  }, [folder])
  return manifest
}

export function usePdfManifest() {
  return useManifestAt('books-pdf')
}

export function findPdf(manifest, subject, book) {
  const folder = pdfFolderName(subject)
  return manifest.find((e) => e.subject === folder && e.book === book) || null
}

export async function openPdfAt(baseFolder, file) {
  const url = new URL(`${baseFolder}/${file}`, window.location.href).toString()
  try {
    await Browser.open({ url })
  } catch {
    window.open(url, '_blank')
  }
}

export async function openPdf(entry) {
  return openPdfAt('books-pdf', entry.file)
}
