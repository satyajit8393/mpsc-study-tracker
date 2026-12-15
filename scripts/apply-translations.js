#!/usr/bin/env node
// Applies a {id: "titleMr"} map onto a chapters data file, or a
// {id: {questionTextMr, optionsMr: [...]}} map onto a questions data file.
// Usage: node scripts/apply-translations.js <dataFile.json> <translations.json>
import fs from 'node:fs'

const [, , dataFile, transFile] = process.argv
const data = JSON.parse(fs.readFileSync(dataFile, 'utf-8'))
const translations = JSON.parse(fs.readFileSync(transFile, 'utf-8'))

let applied = 0
for (const item of data) {
  const tr = translations[item.id]
  if (!tr) continue
  if (typeof tr === 'string') {
    item.titleMr = tr
    applied++
  } else {
    if (tr.questionTextMr) { item.questionTextMr = tr.questionTextMr; applied++ }
    if (Array.isArray(tr.optionsMr) && Array.isArray(item.options)) {
      item.options.forEach((o, i) => { if (tr.optionsMr[i]) o.textMr = tr.optionsMr[i] })
    }
  }
}
fs.writeFileSync(dataFile, JSON.stringify(data, null, 2))
console.log(`Applied ${applied} translations to ${dataFile}`)
