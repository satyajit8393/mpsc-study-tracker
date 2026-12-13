import React, { useMemo } from 'react'
import defaultChapters from '../data/chapters.json'

const REF_BOOK_SUBJECTS = new Set([
  'M. Laxmikanth - Indian Polity',
  'Spectrum - A Brief History of Modern India',
  'G.C. Leong - Physical & Human Geography',
  'Shankar IAS - Environment',
  'Ramesh Singh - Indian Economy',
  // Scheduled the same way as the 5 subjects above -- first introduced in
  // Phase B/C as advanced/state-board material, never in Phase A's NCERT
  // first reading -- so it belongs in this bucket too, not the NCERT one.
  'Maharashtra Economy',
])

// Default two-bucket split (NCERT vs reference books) is specific to the
// 2027/2028 Rajyaseva plans. Other sections (e.g. B.Ed CET / Group C) pass
// their own single-bucket config since they have no such NCERT/ref split.
const DEFAULT_BUCKETS = [
  { label: 'NCERT / State Board reading', test: (subject) => !REF_BOOK_SUBJECTS.has(subject) },
  { label: 'Reference books (Laxmikanth, Spectrum, Leong, Shankar IAS, Ramesh Singh, Maharashtra Economy)', test: (subject) => REF_BOOK_SUBJECTS.has(subject) },
]

function buildIndexes(chapters) {
  const subjectOf = {}
  const markerOf = {}
  for (const c of chapters) {
    subjectOf[c.id] = c.subject
    markerOf[c.id] = c.marker
  }
  return { subjectOf, markerOf }
}

export function fmtDate(d) {
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function daysBetween(a, b) {
  return Math.round((b - a) / (1000 * 60 * 60 * 24))
}

function addDays(d, n) {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}

// Build one bucket's projection: which chapter ids belong to it (by subject),
// where the plan schedules them (for the original deadline), and how many the
// user has actually marked read (for the actual-pace projection).
function buildBucket(schedule, progress, bucketTest, today, markerSel, subjectOf, markerOf) {
  const idsInBucket = new Set()
  const earliestScheduled = {}
  for (const row of schedule) {
    for (const ref of row.chapterRefs || []) {
      const subj = subjectOf[ref.id]
      const belongs = subj !== undefined && bucketTest(subj)
      if (!belongs) continue
      // Honor the Timetable's Green/Orange/Skip priority filter: a chapter with
      // no marker (e.g. a day's own task text, not a real chapter ref) is never
      // excluded by this filter.
      const marker = markerOf[ref.id]
      if (markerSel && marker && !markerSel[marker]) continue
      idsInBucket.add(ref.id)
      const d = parseISO(row.date)
      // Track only the FIRST time each chapter is scheduled -- a chapter also
      // appearing later in an R2/R3 revision pass must not push the "original
      // deadline" (completion of its first reading) out to that later date.
      if (!earliestScheduled[ref.id] || d < earliestScheduled[ref.id]) earliestScheduled[ref.id] = d
    }
  }
  const total = idsInBucket.size
  const completed = [...idsInBucket].filter((id) => progress.chapterRead[id]).length
  const expectedByToday = [...idsInBucket].filter((id) => earliestScheduled[id] <= today).length
  // The bucket's "original deadline" is the date by which every chapter in it
  // has been introduced for first reading at least once -- i.e. the latest
  // among each chapter's EARLIEST scheduled date, not the latest occurrence
  // across all revision passes.
  let originalDeadline = null
  for (const id of idsInBucket) {
    const d = earliestScheduled[id]
    if (!originalDeadline || d > originalDeadline) originalDeadline = d
  }
  // The real schedule packs a different number of chapters onto different
  // days (that's the whole point of the page-based balancing), so dividing
  // by a flat average rate mis-measures "how many scheduled days of work does
  // this represent". Instead, keep the sorted list of each chapter's own
  // first-scheduled date: its Nth entry is exactly the date by which the plan
  // itself expects N chapters to have been introduced, so completing exactly
  // one real scheduled day's chapters always moves the estimate by exactly
  // one day, however light or heavy that day's load actually is.
  const sortedScheduledDates = [...idsInBucket]
    .map((id) => earliestScheduled[id])
    .sort((a, b) => a - b)
  return { total, completed, expectedByToday, originalDeadline, sortedScheduledDates }
}

// Shared computation, reused by both this component's bars and Dashboard's
// explicit Expected/Current timeline table -- one source of truth.
export function computeProjection(schedule, progress, markerSel, chapters = defaultChapters, buckets = DEFAULT_BUCKETS) {
  if (schedule.length === 0) return null
  let startDate = null
  for (const row of schedule) {
    const d = parseISO(row.date)
    if (!startDate || d < startDate) startDate = d
  }
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const elapsedDays = Math.max(daysBetween(startDate, today), 0)

  const { subjectOf, markerOf } = buildIndexes(chapters)
  const results = buckets.map((b) => buildBucket(schedule, progress, b.test, today, markerSel, subjectOf, markerOf))

  const project = (bucket) => {
    if (bucket.total === 0) return { status: 'none' }
    const base = {
      completed: bucket.completed,
      total: bucket.total,
      expectedByToday: bucket.expectedByToday,
      originalDeadline: bucket.originalDeadline,
    }
    if (elapsedDays < 1 || !bucket.originalDeadline) return { ...base, status: 'insufficient' }

    // A flat average rate (total chapters / total days) mis-measures this,
    // because the real schedule packs different numbers of chapters onto
    // different days (the whole point of the page-based balancing) -- e.g.
    // one Science day might carry 6 chapters while the average day carries
    // only ~2.6, so finishing that ONE real day looked like "2+ days of
    // progress" under a flat-rate division instead of the 1 day it actually
    // was. Look up the real schedule instead: the Nth-earliest scheduled
    // date among this bucket's chapters is exactly the date by which the
    // plan itself expects N chapters done, so this always converts your
    // completed count into real plan days, however uneven the daily load.
    const dates = bucket.sortedScheduledDates
    const n = Math.min(Math.max(bucket.completed, 0), dates.length)
    let dayShift
    if (bucket.expectedByToday === 0 && n === 0) {
      // Nothing in THIS bucket is due yet AND nothing completed -- genuinely
      // on schedule, not "behind". Using the shared overall schedule start
      // date here (rather than this bucket's own first scheduled date) was
      // the bug: it made an unstarted bucket look however many days "behind"
      // the whole plan's start was, even with 0/0 expected and completed.
      // (If something HAS been completed despite nothing being due yet --
      // e.g. jumping ahead into a later phase for testing or because you're
      // genuinely racing ahead -- that's handled by the branches below
      // instead, so it correctly shows as ahead, not flattened to zero.)
      dayShift = 0
    } else if (n === 0) {
      // Due dates exist for this bucket, but genuinely nothing completed yet
      // -- anchor on its own first scheduled date (not the shared plan start).
      dayShift = daysBetween(today, dates[0])
    } else {
      // The Nth-earliest scheduled date among this bucket's chapters is
      // exactly the date by which the plan itself expects N chapters done,
      // so this always converts your completed count into real plan days,
      // however uneven the daily load.
      dayShift = daysBetween(today, dates[n - 1]) // +ve = ahead, -ve = behind
    }
    const projectedDeadline = addDays(bucket.originalDeadline, -dayShift)

    return {
      ...base,
      status: 'ok',
      // Flag it as a volatile early read only while there's truly nothing to
      // go on yet; the gap-based method above is far more stable than the
      // old full-rate-recompute, so this threshold can stay low.
      lowConfidence: bucket.completed < 5,
      originalDeadline: bucket.originalDeadline,
      projectedDeadline,
    }
  }

  return buckets.map((b, i) => ({ label: b.label, ...project(results[i]) }))
}

export default function PacingProjection({ schedule, progress, markerSel, chapters, buckets }) {
  const result = useMemo(
    () => computeProjection(schedule, progress, markerSel, chapters, buckets),
    [schedule, progress, markerSel, chapters, buckets]
  )

  if (!result) return null

  const renderBox = (label, r) => {
    if (r.status === 'none') return null
    const expectedPct = r.total > 0 ? Math.min(100, Math.round((r.expectedByToday / r.total) * 100)) : 0
    const actualPct = r.total > 0 ? Math.min(100, Math.round((r.completed / r.total) * 100)) : 0
    return (
      <div className="pacing-box" key={label}>
        <div className="label">{label}</div>

        <div className="pacing-bar-row">
          <div className="pacing-bar-caption">
            Expected by today: {r.expectedByToday}/{r.total} ({expectedPct}%)
          </div>
          <div className="pacing-bar-track">
            <div className="pacing-bar-fill expected" style={{ width: `${expectedPct}%` }} />
          </div>
        </div>
        <div className="pacing-bar-row">
          <div className="pacing-bar-caption">
            Actual so far: {r.completed}/{r.total} ({actualPct}%)
          </div>
          <div className="pacing-bar-track">
            <div
              className={`pacing-bar-fill actual ${actualPct >= expectedPct ? 'ahead' : 'behind'}`}
              style={{ width: `${actualPct}%` }}
            />
          </div>
        </div>

        {r.status === 'insufficient' && (
          <div className="dates">
            Original deadline: {r.originalDeadline ? fmtDate(r.originalDeadline) : 'n/a'}
            <br />
            Not enough data yet — complete a few more days to see your projected pace.
          </div>
        )}
        {r.status === 'ok' && (() => {
          const deltaDays = daysBetween(r.projectedDeadline, r.originalDeadline)
          return (
            <div className="dates">
              {r.completed}/{r.total} done &middot; Original deadline: {r.originalDeadline ? fmtDate(r.originalDeadline) : 'n/a'}
              <br />
              At your current pace: {fmtDate(r.projectedDeadline)}{' '}
              {deltaDays > 0 && <span className="delta-ahead">({deltaDays} day{deltaDays === 1 ? '' : 's'} ahead)</span>}
              {deltaDays < 0 && <span className="delta-behind">({-deltaDays} day{deltaDays === -1 ? '' : 's'} behind)</span>}
              {deltaDays === 0 && <span>(on schedule)</span>}
              {r.lowConfidence && (
                <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>
                  Early-stage estimate — this will swing a lot day-to-day until you've logged a few weeks of progress.
                </div>
              )}
            </div>
          )
        })()}
      </div>
    )
  }

  if (result.every((r) => r.status === 'none')) return null

  return (
    <div className="card">
      <h2>Pacing Projection</h2>
      <div className="pacing-row">
        {result.map((r) => renderBox(r.label, r))}
      </div>
    </div>
  )
}
