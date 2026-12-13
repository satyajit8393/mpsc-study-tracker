// Launches headless Chrome (Puppeteer), loads the real MPSC homepage (its
// content is JS-rendered and its API responses are encrypted, so a plain
// fetch can't see "Latest Updates" -- only a real browser engine can), reads
// the rendered "Latest Updates" / "Important Notices" lists, and checks them
// for keywords indicating the Rajyaseva Prelims 2027 recruitment
// advertisement has gone live. Writes the result to
// src/data/mpsc_notification_status.json for the app's Bell icon to read.
import puppeteer from 'puppeteer'
import { writeFileSync, readFileSync, existsSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const STATUS_PATH = path.join(__dirname, '..', 'src', 'data', 'mpsc_notification_status.json')

// The thing we're actually watching for is the Rajyaseva 2027 Prelims
// recruitment ADVERTISEMENT going live -- not just any mention of "state
// service" or "preliminary" (revised-syllabus notices, older-year merit
// lists, etc. use that language too and would be false positives). Require
// BOTH a subject keyword AND the target year in the same snippet.
const SUBJECT_KEYWORDS = ['rajyaseva', 'राज्यसेवा', 'state service', 'राज्य सेवा']
const EXAM_KEYWORDS = ['prelim', 'पूर्व परीक्षा', 'preliminary']
const TARGET_YEAR = '2027'

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export async function runCheck() {
  let browser
  const result = {
    checkedAt: new Date().toISOString(),
    checkedDateLocal: todayISO(),
    ok: false,
    found: false,
    matchedItems: [],
    allItems: [],
    error: null,
  }
  try {
    browser = await puppeteer.launch({ headless: 'new' })
    const page = await browser.newPage()
    await page.goto('https://mpsc.gov.in/home', { waitUntil: 'networkidle2', timeout: 60000 })
    // Give the SPA a moment to decrypt/render its "Latest Updates" lists.
    await new Promise((r) => setTimeout(r, 3000))

    const items = await page.evaluate(() => {
      const texts = []
      document.querySelectorAll('a, li, p, span').forEach((el) => {
        const t = el.textContent?.trim()
        if (t && t.length > 15 && t.length < 400) texts.push(t)
      })
      return [...new Set(texts)]
    })

    result.allItems = items.slice(0, 200)
    const matched = items.filter((t) => {
      const lower = t.toLowerCase()
      const hasSubject = SUBJECT_KEYWORDS.some((kw) => lower.includes(kw.toLowerCase()))
      const hasExam = EXAM_KEYWORDS.some((kw) => lower.includes(kw.toLowerCase()))
      const hasYear = t.includes(TARGET_YEAR)
      // Require the target year plus at least one of (subject, exam-type)
      // keyword -- this is deliberately narrower than "any 2027 mention" so
      // an unrelated advertisement that happens to reference 2027 doesn't
      // false-positive, while still catching the real notification however
      // it's phrased ("Rajyaseva 2027", "State Services ... 2027 ... Prelim").
      return hasYear && (hasSubject || hasExam)
    })
    result.matchedItems = matched
    result.found = matched.length > 0
    result.ok = true
  } catch (err) {
    result.error = String(err?.message || err)
  } finally {
    if (browser) await browser.close()
  }

  // Preserve a "dismissedIds" style ack list isn't needed server-side (the
  // app tracks dismissal client-side in localStorage); just write the latest
  // check result, keeping the previous one as `previous` for debugging.
  let previous = null
  if (existsSync(STATUS_PATH)) {
    try { previous = JSON.parse(readFileSync(STATUS_PATH, 'utf-8')) } catch { /* ignore */ }
  }
  writeFileSync(STATUS_PATH, JSON.stringify({ ...result, previous: previous ? { checkedAt: previous.checkedAt, found: previous.found } : null }, null, 2))
  return result
}

// Allow running directly: node scripts/check_mpsc_notification.js
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('check_mpsc_notification.js')) {
  runCheck().then((r) => {
    console.log('Check complete:', r.ok ? 'ok' : 'error', '| found:', r.found, '| matched:', r.matchedItems.length)
    if (r.error) console.error('Error:', r.error)
  })
}
