#!/usr/bin/env node
// Imports PDFs from the source "Question Papers" folder (Exam/Year/Subject
// [/Language]/*.pdf) into public/question-papers/, deduplicating identical
// files (the English/Marathi split folders are often the exact same
// combined bilingual PDF) so only one physical copy ships in the APK.
// Writes public/question-papers/manifest.json describing the full
// Exam -> Year -> Subject -> Language tree, each entry pointing at its
// (possibly shared) content file.
//
// Usage: node scripts/import-question-papers.js "D:\MPSC\Question Papers"
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SRC = process.argv[2]
const OUT_DIR = path.join(__dirname, '..', 'public', 'question-papers')
const CONTENT_DIR = path.join(OUT_DIR, 'content')

if (!SRC || !fs.existsSync(SRC)) {
  console.error('Usage: node scripts/import-question-papers.js <source folder>')
  process.exit(1)
}

function hashFile(p) {
  return crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex').slice(0, 16)
}

function walk(dir, depthLabels, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(full, [...depthLabels, entry.name], out)
    } else if (entry.name.toLowerCase().endsWith('.pdf')) {
      out.push({ path: full, labels: depthLabels, fileName: entry.name })
    }
  }
}

function main() {
  fs.mkdirSync(CONTENT_DIR, { recursive: true })
  const files = []
  walk(SRC, [], files)

  const hashToContentFile = {}
  const manifest = []

  for (const f of files) {
    const [exam, year, subject, language] = f.labels
    if (!exam || !year || !subject) continue // skip loose files like README.md's siblings
    const h = hashFile(f.path)
    let contentFile = hashToContentFile[h]
    if (!contentFile) {
      contentFile = `content/${h}.pdf`
      fs.copyFileSync(f.path, path.join(OUT_DIR, contentFile))
      hashToContentFile[h] = contentFile
    }
    const isAnswerKey = /answerkey/i.test(f.fileName)
    manifest.push({
      exam,
      year,
      subject,
      language: language || null,
      label: f.fileName.replace(/\.pdf$/i, '').replace(/_/g, ' '),
      isAnswerKey,
      file: contentFile,
    })
  }

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2))
  console.log(`Imported ${files.length} source PDFs -> ${Object.keys(hashToContentFile).length} unique files bundled.`)
  console.log(`Manifest: ${manifest.length} entries written to public/question-papers/manifest.json`)
}

main()
