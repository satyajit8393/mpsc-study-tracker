#!/usr/bin/env node
// schedule-*.json files embed their own copy of each chapter's fields
// (chapterRefs[]) rather than referencing chapters.json live, so a titleMr
// added to chapters.json doesn't automatically show up in the Timetable /
// Dashboard. This copies titleMr across by id whenever it changes.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, '..', 'src', 'data')

const SOURCES = ['chapters.json', 'chapters-groupc.json', 'chapters-itprep.json']
const SCHEDULES = ['schedule-2027.json', 'schedule-2027-fasttrack.json', 'schedule-2028.json', 'schedule-groupc.json', 'schedule-itprep.json']

const titleMrById = {}
for (const f of SOURCES) {
  const p = path.join(DATA_DIR, f)
  if (!fs.existsSync(p)) continue
  for (const c of JSON.parse(fs.readFileSync(p, 'utf-8'))) {
    if (c.titleMr) titleMrById[c.id] = c.titleMr
  }
}

for (const f of SCHEDULES) {
  const p = path.join(DATA_DIR, f)
  if (!fs.existsSync(p)) continue
  const schedule = JSON.parse(fs.readFileSync(p, 'utf-8'))
  let changed = 0
  for (const day of schedule) {
    if (!Array.isArray(day.chapterRefs)) continue
    for (const ref of day.chapterRefs) {
      const mr = titleMrById[ref.id]
      if (mr && ref.titleMr !== mr) { ref.titleMr = mr; changed++ }
    }
  }
  if (changed) fs.writeFileSync(p, JSON.stringify(schedule, null, 2))
  console.log(`${f}: ${changed} refs updated`)
}
