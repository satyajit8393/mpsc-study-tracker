import React, { useMemo } from 'react'
import chapters from '../data/chapters.json'
import PacingProjection, { computeProjection, fmtDate } from './PacingProjection.jsx'
import { usePersistentState, localDateISO } from '../store.js'
import { bookDisplayName } from '../bookNames.js'
import BookIcon from './BookIcon.jsx'
import { usePdfManifest, findPdf, openPdf } from '../booksPdf.js'
import { useLang, chapterTitle } from '../i18n.js'

function todayISO() {
  return localDateISO()
}

function computeStreak(schedule, dayDone) {
  // consecutive days (walking backward from today) with at least one task marked done
  const byDate = {}
  for (const row of schedule) {
    if (!byDate[row.date]) byDate[row.date] = []
    byDate[row.date].push(row.id)
  }
  let streak = 0
  let cursor = new Date()
  for (let i = 0; i < 400; i++) {
    const iso = localDateISO(cursor)
    const ids = byDate[iso]
    if (!ids) { cursor.setDate(cursor.getDate() - 1); continue }
    const anyDone = ids.some((id) => dayDone[id])
    if (!anyDone) break
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export default function Dashboard({ schedule, progress, setProgress, planYear, notebook }) {
  const today = todayISO()
  const pdfManifest = usePdfManifest()
  const [lang] = useLang()

  // Same priority filter as Books & Chapters / Daily Timetable: multi-select,
  // persisted across reloads.
  const [markerSel, setMarkerSel] = usePersistentState('mst_dashboard_marker_sel', { G: true, O: true, S: false })
  const toggleMarker = (m) => setMarkerSel((prev) => ({ ...prev, [m]: !prev[m] }))

  const timeline = useMemo(
    () => computeProjection(schedule, progress, markerSel),
    [schedule, progress, markerSel]
  )

  // Scope "Progress by Subject" to only the chapters THIS plan's schedule
  // actually references, so 2027 vs 2028 can show genuinely different
  // subject breakdowns instead of always the same global chapter list.
  const scheduledChapterIds = useMemo(() => {
    const ids = new Set()
    for (const row of schedule) {
      for (const ref of row.chapterRefs || []) ids.add(ref.id)
    }
    return ids
  }, [schedule])

  const bySubject = useMemo(() => {
    const map = {}
    for (const c of chapters) {
      if (!scheduledChapterIds.has(c.id)) continue
      if (!map[c.subject]) map[c.subject] = []
      map[c.subject].push(c)
    }
    return map
  }, [scheduledChapterIds])

  const filteredChapters = useMemo(
    () => chapters.filter((c) => !c.marker || markerSel[c.marker]),
    [markerSel]
  )
  const totalChapters = filteredChapters.length
  const readChapters = filteredChapters.filter((c) => progress.chapterRead[c.id]).length

  const totalDays = schedule.length
  const doneDays = schedule.filter((r) => progress.dayDone[r.id]).length

  const streak = useMemo(() => computeStreak(schedule, progress.dayDone), [schedule, progress.dayDone])

  const todaysAgenda = schedule.filter((r) => r.date === today)
  const dateRange = schedule.length
    ? [schedule[0].date, schedule[schedule.length - 1].date]
    : null
  const inRange = dateRange && today >= dateRange[0] && today <= dateRange[1]

  const markerLabel = (m) => (m === 'G' ? 'Green (must-read)' : m === 'O' ? 'Orange (if time permits)' : 'Skip')

  return (
    <div>
      <div className="card">
        <div className="toolbar">
          {['G', 'O', 'S'].map((m) => (
            <button
              key={m}
              type="button"
              className={markerSel[m] ? '' : 'secondary'}
              onClick={() => toggleMarker(m)}
              title={markerLabel(m)}
            >
              {markerLabel(m)}
            </button>
          ))}
          {(!markerSel.G || !markerSel.O || markerSel.S) && (
            <button type="button" className="secondary" onClick={() => setMarkerSel({ G: true, O: true, S: false })}>
              Clear Filters
            </button>
          )}
        </div>
      </div>

      <div className="grid-stats">
        <div className="stat-box">
          <div className="num">{readChapters}/{totalChapters}</div>
          <div className="label">Chapters read overall</div>
        </div>
        <div className="stat-box">
          <div className="num">{doneDays}/{totalDays}</div>
          <div className="label">Scheduled days completed</div>
        </div>
        <div className="stat-box">
          <div className="num">{streak}</div>
          <div className="label">Current day streak</div>
        </div>
        <div className="stat-box">
          <div className="num">{notebook.length}</div>
          <div className="label">Weak-topic notes logged</div>
        </div>
      </div>

      <div className="card">
        <h2>Today's Agenda — {today}</h2>
        {!inRange && (
          <p className="empty-hint">
            Today's date falls outside this plan's date range
            {dateRange ? ` (${dateRange[0]} to ${dateRange[1]})` : ''}.
          </p>
        )}
        {inRange && todaysAgenda.length === 0 && (
          <p className="empty-hint">No scheduled task found for today in this plan.</p>
        )}
        {todaysAgenda.map((r) => {
          const refs = r.chapterRefs || []
          const filteredRefs = refs.filter((ref) => !ref.marker || markerSel[ref.marker])
          const hasChapters = refs.length > 0
          const allRead = hasChapters && refs.every((ref) => progress.chapterRead[ref.id])
          const toggleDay = () => {
            if (hasChapters) {
              setProgress((prev) => {
                const next = { ...prev.chapterRead }
                for (const ref of refs) next[ref.id] = !allRead
                return { ...prev, chapterRead: next }
              })
            } else {
              setProgress((prev) => ({
                ...prev,
                dayDone: { ...prev.dayDone, [r.id]: !prev.dayDone[r.id] },
              }))
            }
          }
          return (
            <div className="day-row" key={r.id}>
              <input type="checkbox" checked={hasChapters ? allRead : !!progress.dayDone[r.id]} onChange={toggleDay} />
              <div className="task">
                <strong>{r.subject}</strong>
                {hasChapters ? (
                  <div className="chapter-sublist">
                    {filteredRefs.length === 0 && (
                      <div className="empty-hint">No chapters match the current priority filter.</div>
                    )}
                    {filteredRefs.map((ref) => {
                      const subject = ref.subject || r.subject
                      const bookName = bookDisplayName(subject, ref.book)
                      const pdf = findPdf(pdfManifest, subject, ref.book)
                      return (
                        <div key={ref.id} className="chapter-sub-row-wrap">
                          <label className="chapter-sub-row">
                            <input
                              type="checkbox"
                              checked={!!progress.chapterRead[ref.id]}
                              onChange={() =>
                                setProgress((prev) => ({
                                  ...prev,
                                  chapterRead: { ...prev.chapterRead, [ref.id]: !prev.chapterRead[ref.id] },
                                }))
                              }
                            />
                            <span>
                              <BookIcon subject={subject} book={ref.book} bookName={bookName} />
                              {bookName} Ch.{ref.chapterNo}: {chapterTitle(lang, ref)}
                              {ref.marker && <span className={`badge badge-${ref.marker}`}>{ref.marker}</span>}
                            </span>
                          </label>
                          {pdf && (
                            <button type="button" className="secondary open-pdf-btn" onClick={() => openPdf(pdf)} title={`Open ${bookName} PDF`}>
                              📖 Open PDF
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <> — {r.task}</>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <PacingProjection schedule={schedule} progress={progress} markerSel={markerSel} />

      <div className="card">
        <h2>Expected vs. Current Timeline</h2>
        {!timeline && <p className="empty-hint">No schedule data for this plan.</p>}
        {timeline && (
          <table className="timeline-table">
            <thead>
              <tr>
                <th>Target</th>
                <th>Expected Completion</th>
                <th>Current Projected Completion</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {timeline.map((r) => {
                const label = r.label
                if (r.status === 'none') return null
                const expected = r.originalDeadline ? fmtDate(r.originalDeadline) : 'n/a'
                let current = '—'
                let status = 'Not enough data yet'
                let statusClass = ''
                if (r.status === 'ok') {
                  current = fmtDate(r.projectedDeadline)
                  // A LATER projected deadline than the original means slower-than-planned
                  // pace, i.e. behind -- so the sign here must be original minus projected
                  // (positive = projected lands earlier = ahead), matching PacingProjection's
                  // own calculation exactly so the two never contradict each other again.
                  const delta = Math.round((r.originalDeadline - r.projectedDeadline) / 86400000)
                  if (delta > 0) { status = `${delta} day${delta === 1 ? '' : 's'} ahead`; statusClass = 'delta-ahead' }
                  else if (delta < 0) { status = `${-delta} day${delta === -1 ? '' : 's'} behind`; statusClass = 'delta-behind' }
                  else { status = 'On schedule' }
                }
                return (
                  <tr key={label}>
                    <td>{label} ({r.completed}/{r.total})</td>
                    <td>{expected}</td>
                    <td>{current}</td>
                    <td className={statusClass}>{status}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h2>Progress by Subject</h2>
        {Object.entries(bySubject).map(([subject, fullList]) => {
          const list = fullList.filter((c) => !c.marker || markerSel[c.marker])
          if (list.length === 0) return null
          const read = list.filter((c) => progress.chapterRead[c.id]).length
          const pct = Math.round((read / list.length) * 100)
          const green = list.filter((c) => c.marker === 'G').length
          const orange = list.filter((c) => c.marker === 'O').length
          const skip = list.filter((c) => c.marker === 'S').length
          return (
            <div key={subject} style={{ marginBottom: 12 }}>
              <div className="subject-row">
                <span>
                  {subject}{' '}
                  <span className="badge badge-G">{green}G</span>
                  <span className="badge badge-O">{orange}O</span>
                  <span className="badge badge-S">{skip}S</span>
                </span>
                <span>{read}/{list.length} ({pct}%)</span>
              </div>
              <div className="progress-bar-track">
                <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
