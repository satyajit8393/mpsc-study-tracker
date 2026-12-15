#!/usr/bin/env node
// Scans public/books-pdf/<Subject>/<Book>.pdf and writes
// public/books-pdf/manifest.json listing what's actually there, so the app
// (both the "Open PDF" button on each chapter and the Study Material
// section) only ever shows PDFs that really exist -- no code change needed
// when you add or remove a file, just re-run this (it also runs
// automatically as part of the release build script, if wired in).
//
// Usage: node scripts/generate-pdf-manifest.js
//
// File layout expected:
//   public/books-pdf/<Subject>/<Book>.pdf
// <Subject> and <Book> must exactly match the "subject" and "book" fields
// used in src/data/chapters.json (e.g. "History/Cl.6.pdf",
// "Geography/MH.pdf"). Run `node scripts/list-expected-pdf-names.js` for the
// exact list of names the app knows about.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..', 'public', 'books-pdf')

function main() {
  const entries = []
  if (fs.existsSync(ROOT)) {
    for (const subject of fs.readdirSync(ROOT)) {
      const subjectDir = path.join(ROOT, subject)
      if (!fs.statSync(subjectDir).isDirectory()) continue
      for (const fileName of fs.readdirSync(subjectDir)) {
        if (!fileName.toLowerCase().endsWith('.pdf')) continue
        const book = fileName.slice(0, -4)
        entries.push({ subject, book, file: `${subject}/${fileName}` })
      }
    }
  }
  fs.mkdirSync(ROOT, { recursive: true })
  fs.writeFileSync(path.join(ROOT, 'manifest.json'), JSON.stringify(entries, null, 2))
  console.log(`Wrote ${entries.length} PDF(s) to public/books-pdf/manifest.json`)
}

main()
