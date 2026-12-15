import React, { useMemo, useRef, useState } from 'react'
import PacingProjection, { fmtDate } from './PacingProjection.jsx'
import { usePersistentState, localDateISO } from '../store.js'
import { bookDisplayName } from '../bookNames.js'
import BookIcon from './BookIcon.jsx'
import { usePdfManifest, findPdf, openPdf } from '../booksPdf.js'
import { useLang, chapterTitle } from '../i18n.js'

function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
// The schedule's own stored `day` field (e.g. "Monday") went stale across
// several rounds of date-shifting fixes earlier in this project -- it no
// longer matches the real calendar for its `date`. Always derive the weekday
// live from the actual date instead of trusting that stored label.
function weekdayName(dateStr) {
  return WEEKDAY_NAMES[parseISO(dateStr).getDay()]
}

function todayISO() {
  return localDateISO()
}

export default function Timetable({ schedule, progress, setProgress, planYear, storagePrefix = 'mst_timetable', showPacing = true }) {
  const todayRef = useRef(null)
  const today = todayISO()
  const pdfManifest = usePdfManifest()
  const [lang] = useLang()

  // Same priority filter as Books & Chapters: multi-select, persisted across reloads.
  const [markerSel, setMarkerSel] = usePersistentState(`${storagePrefix}_marker_sel`, { G: true, O: true, S: false })
  const toggleMarker = (m) => setMarkerSel((prev) => ({ ...prev, [m]: !prev[m] }))

  // Per-week reference links (video / book links the user wants to attach to
  // that week's study timeline), keyed by phase+week so the same week label
  // in different phases doesn't collide.
  const [weekLinks, setWeekLinks] = usePersistentState(`${storagePrefix}_week_links`, {})
  const [openWeekKey, setOpenWeekKey] = useState(null)
  const [linkDraft, setLinkDraft] = useState({ label: '', url: '' })

  // Per-day reference links (video / book / channel links the user wants to
  // attach to that specific day), keyed by the day row's own id.
  const [dayLinks, setDayLinks] = usePersistentState(`${storagePrefix}_day_links`, {})
  const [openDayId, setOpenDayId] = useState(null)
  const [dayLinkDraft, setDayLinkDraft] = useState('')

  const addDayLink = (rowId) => {
    const url = dayLinkDraft.trim()
    if (!url) return
    setDayLinks((prev) => ({
      ...prev,
      [rowId]: [...(prev[rowId] || []), { id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, url }],
    }))
    setDayLinkDraft('')
  }

  const removeDayLink = (rowId, id) => {
    setDayLinks((prev) => ({ ...prev, [rowId]: (prev[rowId] || []).filter((l) => l.id !== id) }))
  }

  const addWeekLink = (weekKey) => {
    const url = linkDraft.url.trim()
    if (!url) return
    const label = linkDraft.label.trim() || url
    setWeekLinks((prev) => ({
      ...prev,
      [weekKey]: [...(prev[weekKey] || []), { id: `wl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, label, url }],
    }))
    setLinkDraft({ label: '', url: '' })
  }

  const removeWeekLink = (weekKey, id) => {
    setWeekLinks((prev) => ({ ...prev, [weekKey]: (prev[weekKey] || []).filter((l) => l.id !== id) }))
  }

  const grouped = useMemo(() => {
    const phases = []
    const phaseMap = {}
    for (const row of schedule) {
      if (!phaseMap[row.phase]) {
        phaseMap[row.phase] = { phase: row.phase, weeks: {}, weekOrder: [], startDate: row.date, endDate: row.date }
        phases.push(phaseMap[row.phase])
      }
      const pObj = phaseMap[row.phase]
      if (!pObj.weeks[row.week]) {
        pObj.weeks[row.week] = []
        pObj.weekOrder.push(row.week)
      }
      pObj.weeks[row.week].push(row)
      if (row.date < pObj.startDate) pObj.startDate = row.date
      if (row.date > pObj.endDate) pObj.endDate = row.date
    }
    return phases
  }, [schedule])

  // Phase collapse state: an explicit user choice (stored here) always wins;
  // with no stored choice yet, default to expanded only for the phase that
  // contains today's date, collapsed otherwise -- recomputed fresh each day
  // rather than baked into the stored default, so "today" stays accurate.
  const [phaseOverrides, setPhaseOverrides] = usePersistentState(
    `${storagePrefix}_phase_collapsed_${planYear}`,
    {}
  )
  const isPhaseCollapsed = (p) => {
    const override = phaseOverrides[p.phase]
    if (override !== undefined) return override
    const isCurrentPhase = today >= p.startDate && today <= p.endDate
    return !isCurrentPhase
  }
  const togglePhase = (phaseName, currentlyCollapsed) => {
    setPhaseOverrides((prev) => ({ ...prev, [phaseName]: !currentlyCollapsed }))
  }


  const toggle = (bucket, id) => {
    setProgress((prev) => ({
      ...prev,
      [bucket]: { ...prev[bucket], [id]: !prev[bucket][id] },
    }))
  }

  // Toggle every chapter in a day at once (the day-level checkbox's shortcut),
  // writing to the SAME `chapterRead` bucket that Books & Chapters reads from --
  // these are the same real-world action (reading that chapter), not two
  // separate tracking systems.
  const toggleAllChapters = (chapterRefs, setTo) => {
    setProgress((prev) => {
      const nextChapterRead = { ...prev.chapterRead }
      for (const ref of chapterRefs) nextChapterRead[ref.id] = setTo
      return { ...prev, chapterRead: nextChapterRead }
    })
  }

  const toggleChapter = (id) => {
    setProgress((prev) => ({
      ...prev,
      chapterRead: { ...prev.chapterRead, [id]: !prev.chapterRead[id] },
    }))
  }

  const jumpToToday = () => {
    if (todayRef.current) todayRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  if (schedule.length === 0) {
    return <div className="card"><p className="empty-hint">No schedule data for this plan.</p></div>
  }

  return (
    <div>
      <div className="card">
        <h2>Daily Timetable</h2>
        <div className="toolbar">
          <button className="secondary" onClick={jumpToToday}>Jump to Today</button>
          <button
            type="button"
            className={markerSel.G ? '' : 'secondary'}
            onClick={() => toggleMarker('G')}
            title="Green (must-read)"
          >
            Green (must-read)
          </button>
          <button
            type="button"
            className={markerSel.O ? '' : 'secondary'}
            onClick={() => toggleMarker('O')}
            title="Orange (if time permits)"
          >
            Orange (if time permits)
          </button>
          <button
            type="button"
            className={markerSel.S ? '' : 'secondary'}
            onClick={() => toggleMarker('S')}
            title="Skip"
          >
            Skip
          </button>
          {(!markerSel.G || !markerSel.O || markerSel.S) && (
            <button
              type="button"
              className="secondary"
              onClick={() => setMarkerSel({ G: true, O: true, S: false })}
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {showPacing && (
        <PacingProjection schedule={schedule} progress={progress} planYear={planYear} markerSel={markerSel} />
      )}

      {grouped.map((p) => {
        const collapsed = isPhaseCollapsed(p)
        return (
        <div className="card" key={p.phase}>
          <div
            className="phase-heading"
            style={{ cursor: 'pointer', userSelect: 'none' }}
            onClick={() => togglePhase(p.phase, collapsed)}
            title={collapsed ? 'Click to expand' : 'Click to collapse'}
          >
            <span style={{ display: 'inline-block', width: 18 }}>{collapsed ? '▸' : '▾'}</span>
            {p.phase}{' '}
            <span style={{ fontWeight: 400, fontSize: 13 }}>
              ({fmtDate(parseISO(p.startDate))} - {fmtDate(parseISO(p.endDate))})
            </span>
          </div>
          {!collapsed && p.weekOrder.map((weekLabel) => {
            const weekRows = p.weeks[weekLabel]
            const weekStart = weekRows[0]?.date
            const weekEnd = weekRows[weekRows.length - 1]?.date
            const weekKey = `${p.phase}::${weekLabel}`
            const links = weekLinks[weekKey] || []
            const panelOpen = openWeekKey === weekKey
            return (
            <div key={weekLabel}>
              <div className="week-heading" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span>
                  {weekLabel}
                  {weekStart && weekEnd && (
                    <span style={{ fontWeight: 400, fontSize: 13 }}>
                      {' '}({fmtDate(parseISO(weekStart))} - {fmtDate(parseISO(weekEnd))})
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  className="secondary week-links-btn"
                  onClick={() => { setOpenWeekKey(panelOpen ? null : weekKey); setLinkDraft({ label: '', url: '' }) }}
                  title="Weekly study timeline -- add video or book reference links for this week"
                >
                  {'\u{1F517}'} Weekly Study & Timeline{links.length > 0 ? ` (${links.length})` : ''}
                </button>
              </div>
              {panelOpen && (
                <div className="week-links-panel">
                  {links.length === 0 && <div className="empty-hint">No reference links added for this week yet.</div>}
                  {links.map((l) => (
                    <div key={l.id} className="week-link-row">
                      <a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>
                      <button type="button" className="secondary" onClick={() => removeWeekLink(weekKey, l.id)}>Remove</button>
                    </div>
                  ))}
                  <div className="week-link-form">
                    <input
                      type="text"
                      placeholder="Label (e.g. Polity Ch.4 video)"
                      value={linkDraft.label}
                      onChange={(e) => setLinkDraft((d) => ({ ...d, label: e.target.value }))}
                    />
                    <input
                      type="url"
                      placeholder="https://... video or book link"
                      value={linkDraft.url}
                      onChange={(e) => setLinkDraft((d) => ({ ...d, url: e.target.value }))}
                      onKeyDown={(e) => { if (e.key === 'Enter') addWeekLink(weekKey) }}
                    />
                    <button type="button" onClick={() => addWeekLink(weekKey)}>Add Link</button>
                  </div>
                </div>
              )}
              {weekRows.map((row) => {
                const isToday = row.date === today
                const refs = row.chapterRefs || []
                const filteredRefs = refs.filter((r) => !r.marker || markerSel[r.marker])
                const hasChapters = refs.length > 0
                const allChaptersRead = hasChapters && refs.every((r) => progress.chapterRead[r.id])
                const dayIsDone = hasChapters ? allChaptersRead : !!progress.dayDone[row.id]
                const classes = [
                  'day-row',
                  dayIsDone ? 'done' : '',
                  row.isRevision ? 'revision' : '',
                  row.isMock ? 'mock' : '',
                ].join(' ').trim()
                return (
                  <div
                    key={row.id}
                    className={classes}
                    ref={isToday ? todayRef : null}
                  >
                    <input
                      type="checkbox"
                      checked={dayIsDone}
                      onChange={() =>
                        hasChapters ? toggleAllChapters(refs, !allChaptersRead) : toggle('dayDone', row.id)
                      }
                      title={hasChapters ? 'Mark all chapters below read / unread' : 'Done'}
                    />
                    <div className="task">
                      <strong>{weekdayName(row.date)}</strong> · {row.date} · {row.subject}
                      {isToday && <span className="today-flag">TODAY</span>}
                      {hasChapters ? (
                        <div className="chapter-sublist">
                          {filteredRefs.length === 0 && (
                            <div className="empty-hint">No chapters match the current priority filter.</div>
                          )}
                          {filteredRefs.map((ref) => {
                            const subject = ref.subject || row.subject
                            const bookName = bookDisplayName(subject, ref.book)
                            const pdf = findPdf(pdfManifest, subject, ref.book)
                            return (
                              <div key={ref.id} className="chapter-sub-row-wrap">
                                <label className="chapter-sub-row">
                                  <input
                                    type="checkbox"
                                    checked={!!progress.chapterRead[ref.id]}
                                    onChange={() => toggleChapter(ref.id)}
                                  />
                                  <span>
                                    <BookIcon subject={subject} book={ref.book} bookName={bookName} />
                                    <span title={bookName}>{bookName}</span>{' '}
                                    Ch.{ref.chapterNo}: {chapterTitle(lang, ref)}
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
                        <div>{row.task}</div>
                      )}
                    </div>
                    <div className="meta">
                      <button
                        type="button"
                        className="secondary day-copy-btn"
                        onClick={() => { setOpenDayId(openDayId === row.id ? null : row.id); setDayLinkDraft('') }}
                        title="Paste a video/book/channel reference link for this day"
                      >
                        {'\u{1F517}'} Link{(dayLinks[row.id] || []).length > 0 ? ` (${dayLinks[row.id].length})` : ''}
                      </button>
                      <label>
                        <input
                          type="checkbox"
                          checked={!!progress.dayRev[row.id]}
                          onChange={() => toggle('dayRev', row.id)}
                        />{' '}
                        Rev
                      </label>
                    </div>
                    {openDayId === row.id && (
                      <div className="week-links-panel day-links-panel">
                        {(dayLinks[row.id] || []).length === 0 && (
                          <div className="empty-hint">No reference links added for this day yet.</div>
                        )}
                        {(dayLinks[row.id] || []).map((l) => (
                          <div key={l.id} className="week-link-row">
                            <a href={l.url} target="_blank" rel="noopener noreferrer">{l.url}</a>
                            <button type="button" className="secondary" onClick={() => removeDayLink(row.id, l.id)}>Remove</button>
                          </div>
                        ))}
                        <div className="week-link-form">
                          <input
                            type="url"
                            placeholder="Paste a video / book / channel link and press Enter"
                            value={dayLinkDraft}
                            onChange={(e) => setDayLinkDraft(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') addDayLink(row.id) }}
                            autoFocus
                          />
                          <button type="button" onClick={() => addDayLink(row.id)}>Add Link</button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            )
          })}
        </div>
        )
      })}
    </div>
  )
}
