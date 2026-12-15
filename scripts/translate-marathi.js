#!/usr/bin/env node
// Fills in the missing Marathi translations for chapter titles and PYQ
// questions, using the local Ollama instance (free, no API key -- same
// model the in-app "Ask AI" fallback uses). Resumable: writes progress back
// to the JSON files every BATCH_SAVE items, and skips anything already
// translated, so it is safe to stop (Ctrl+C) and re-run later.
//
// Usage: node scripts/translate-marathi.js
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, '..', 'src', 'data')
const MODEL = 'llama3.2:latest'
const OLLAMA_URL = 'http://localhost:11434/api/chat'
const BATCH_SAVE = 20

let done = 0
let failed = 0

async function askOllama(prompt) {
  const res = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      messages: [
        {
          role: 'system',
          content: 'You translate Indian MPSC/UPSC exam text from English to Marathi. Respond with ONLY a single JSON object, no other text, no markdown fences.',
        },
        { role: 'user', content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(120000),
  })
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`)
  const data = await res.json()
  const text = data?.message?.content || ''
  const match = text.match(/\{[\s\S]*\}/)
  if (!match) throw new Error('No JSON in response: ' + text.slice(0, 200))
  return JSON.parse(match[0])
}

function saveJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2))
}

async function translateChapters() {
  for (const f of ['chapters.json', 'chapters-groupc.json', 'chapters-itprep.json']) {
    const file = path.join(DATA_DIR, f)
    if (!fs.existsSync(file)) continue
    const chapters = JSON.parse(fs.readFileSync(file, 'utf-8'))
    let changed = false
    let sinceSave = 0
    for (const c of chapters) {
      if (c.titleMr || !c.title) continue
      try {
        const result = await askOllama(
          `Translate this MPSC exam syllabus chapter title to Marathi. Subject: ${c.subject || ''}. Title: "${c.title}". Respond as JSON: {"titleMr": "<translation>"}`
        )
        if (result.titleMr) {
          c.titleMr = result.titleMr
          changed = true
          done++
        } else {
          failed++
        }
      } catch (e) {
        failed++
        console.error(`[chapters] failed "${c.title}": ${e.message}`)
      }
      sinceSave++
      if (sinceSave >= BATCH_SAVE) {
        saveJson(file, chapters)
        sinceSave = 0
        console.log(`[${f}] progress saved -- done=${done} failed=${failed}`)
      }
    }
    if (changed) saveJson(file, chapters)
    console.log(`[${f}] complete.`)
  }
}

async function translateQuestions(fileName, { hasOptions }) {
  const file = path.join(DATA_DIR, fileName)
  if (!fs.existsSync(file)) return
  const questions = JSON.parse(fs.readFileSync(file, 'utf-8'))
  let sinceSave = 0
  for (const q of questions) {
    const needsQ = q.questionText && !q.questionTextMr
    const needsOpts = hasOptions && Array.isArray(q.options) && q.options.some((o) => o.text && !o.textMr)
    if (!needsQ && !needsOpts) continue
    try {
      const optionsPayload = hasOptions && q.options ? q.options.map((o) => o.text) : null
      const prompt = optionsPayload
        ? `Translate this MPSC exam question and its options to Marathi.\nQuestion: "${q.questionText}"\nOptions: ${JSON.stringify(optionsPayload)}\nRespond as JSON: {"questionTextMr": "<translation>", "optionsMr": ["<option1 translation>", ...]} (same order and count as Options).`
        : `Translate this MPSC exam question to Marathi.\nQuestion: "${q.questionText}"\nRespond as JSON: {"questionTextMr": "<translation>"}`
      const result = await askOllama(prompt)
      if (needsQ && result.questionTextMr) {
        q.questionTextMr = result.questionTextMr
        done++
      }
      if (needsOpts && Array.isArray(result.optionsMr) && result.optionsMr.length === q.options.length) {
        q.options.forEach((o, i) => { if (!o.textMr && result.optionsMr[i]) o.textMr = result.optionsMr[i] })
        done++
      }
      if (!result.questionTextMr) failed++
    } catch (e) {
      failed++
      console.error(`[${fileName}] failed "${q.id}": ${e.message}`)
    }
    sinceSave++
    if (sinceSave >= BATCH_SAVE) {
      saveJson(file, questions)
      sinceSave = 0
      console.log(`[${fileName}] progress saved -- done=${done} failed=${failed}`)
    }
  }
  saveJson(file, questions)
  console.log(`[${fileName}] complete.`)
}

async function main() {
  console.log('Starting Marathi translation pass (resumable)...')
  await translateChapters()
  await translateQuestions('practice-questions.json', { hasOptions: true })
  await translateQuestions('mains-mcq-questions.json', { hasOptions: true })
  await translateQuestions('mains-2025-descriptive.json', { hasOptions: false })
  console.log(`\nAll done. Translated=${done} Failed=${failed}`)
}

main().catch((e) => {
  console.error('Fatal error:', e)
  process.exit(1)
})
