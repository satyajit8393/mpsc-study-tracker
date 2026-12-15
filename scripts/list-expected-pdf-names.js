#!/usr/bin/env node
// Prints every (subject, book) combination the app knows about, with the
// exact filename it expects for each -- use this as the download/renaming
// checklist when adding textbook PDFs to public/books-pdf/.
//
// Usage: node scripts/list-expected-pdf-names.js
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pdfFolderName } from '../src/bookNames.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, '..', 'src', 'data')

const FILES = ['chapters.json', 'chapters-groupc.json', 'chapters-itprep.json']

function main() {
  const seen = new Map() // subject -> Set(book)
  for (const f of FILES) {
    const p = path.join(DATA_DIR, f)
    if (!fs.existsSync(p)) continue
    const chapters = JSON.parse(fs.readFileSync(p, 'utf-8'))
    for (const c of chapters) {
      if (!c.subject || !c.book) continue
      if (!seen.has(c.subject)) seen.set(c.subject, new Set())
      seen.get(c.subject).add(c.book)
    }
  }
  for (const [subject, books] of [...seen.entries()].sort()) {
    const folder = pdfFolderName(subject)
    console.log(`\n${subject}/  (folder: ${folder})`)
    for (const book of [...books].sort()) {
      console.log(`  public/books-pdf/${folder}/${book}.pdf`)
    }
  }
  console.log('\nAfter adding files, run: node scripts/generate-pdf-manifest.js')
}

main()
