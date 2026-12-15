import React, { useMemo, useState } from 'react'
import defaultChapters from '../data/chapters.json'
import { usePersistentState } from '../store.js'
import { bookDisplayName } from '../bookNames.js'
import BookIcon from './BookIcon.jsx'
import { usePdfManifest, findPdf, openPdf } from '../booksPdf.js'
import { useLang, chapterTitle } from '../i18n.js'

const MARKER_LABELS = { G: 'Green (must-read)', O: 'Orange (if time permits)', S: 'Skip' }

function Badge({ marker }) {
  if (!marker) return null
  const label = marker === 'G' ? 'Green' : marker === 'O' ? 'Orange' : 'Skip'
  return <span className={`badge badge-${marker}`}>{label}</span>
}

export default function Books({ progress, setProgress, chapters = defaultChapters, storagePrefix = 'mst_books' }) {
  const pdfManifest = usePdfManifest()
  const [lang] = useLang()
  // Priority (Green/Orange/Skip) selection persists across reloads, like the
  // other filters on this page.
  const [markerSel, setMarkerSel] = usePersistentState(`${storagePrefix}_marker_sel`, { G: true, O: true, S: false })
  const toggleMarker = (m) => setMarkerSel((prev) => ({ ...prev, [m]: !prev[m] }))

  const [readFilter, setReadFilter] = usePersistentState(`${storagePrefix}_read_filter`, 'ALL')
  const [subjectFilter, setSubjectFilter] = usePersistentState(`${storagePrefix}_subject_filter`, 'ALL')
  const [search, setSearch] = usePersistentState(`${storagePrefix}_search`, '')
  const [collapsed, setCollapsed] = usePersistentState(`${storagePrefix}_collapsed`, {})
  const [bookCollapsed, setBookCollapsed] = usePersistentState(`${storagePrefix}_book_collapsed`, {})

  const bySubject = useMemo(() => {
    const map = {}
    for (const c of chapters) {
      if (!map[c.subject]) map[c.subject] = []
      map[c.subject].push(c)
    }
    return map
  }, [chapters])

  const subjects = Object.keys(bySubject)

  const toggleRead = (id) => {
    setProgress((prev) => ({
      ...prev,
      chapterRead: { ...prev.chapterRead, [id]: !prev.chapterRead[id] },
    }))
  }

  const toggleAllRead = (chapters, markRead) => {
    setProgress((prev) => {
      const chapterRead = { ...prev.chapterRead }
      for (const c of chapters) chapterRead[c.id] = markRead
      return { ...prev, chapterRead }
    })
  }

  const toggleCollapsed = (subject) => {
    setCollapsed((prev) => {
      const current = prev[subject] === undefined ? true : prev[subject]
      return { ...prev, [subject]: !current }
    })
  }

  const toggleBookCollapsed = (key) => {
    setBookCollapsed((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Picking a specific subject in the filter auto-expands just that one, so the
  // user isn't left staring at a collapsed section they just asked to see.
  const onSubjectFilterChange = (value) => {
    setSubjectFilter(value)
    if (value !== 'ALL') {
      setCollapsed((prev) => ({ ...prev, [value]: false }))
    }
  }

  const passesFilters = (c) => {
    if (c.marker && !markerSel[c.marker]) return false
    const isRead = !!progress.chapterRead[c.id]
    if (readFilter === 'READ' && !isRead) return false
    if (readFilter === 'UNREAD' && isRead) return false
    if (search && !c.title.toLowerCase().includes(search.toLowerCase())) return false
    return true
  }

  const visibleSubjects = subjectFilter === 'ALL' ? subjects : subjects.filter((s) => s === subjectFilter)

  return (
    <div>
      <div className="card">
        <h2>Books & Chapters</h2>
        <div className="toolbar">
          <input
            type="search"
            placeholder="Search chapter title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={subjectFilter} onChange={(e) => onSubjectFilterChange(e.target.value)}>
            <option value="ALL">All subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <div style={{ display: 'flex', gap: 6 }}>
            {['G', 'O', 'S'].map((m) => (
              <button
                key={m}
                type="button"
                className={markerSel[m] ? '' : 'secondary'}
                onClick={() => toggleMarker(m)}
                title={MARKER_LABELS[m]}
              >
                {MARKER_LABELS[m]}
              </button>
            ))}
          </div>
          <select value={readFilter} onChange={(e) => setReadFilter(e.target.value)}>
            <option value="ALL">All</option>
            <option value="READ">Read only</option>
            <option value="UNREAD">Unread only</option>
          </select>
          {(search || subjectFilter !== 'ALL' || readFilter !== 'ALL' || !markerSel.G || !markerSel.O || markerSel.S) && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setSearch('')
                setSubjectFilter('ALL')
                setReadFilter('ALL')
                setMarkerSel({ G: true, O: true, S: false })
              }}
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {(() => {
        const allFiltered = visibleSubjects.flatMap((s) => bySubject[s].filter(passesFilters))
        const knownPages = allFiltered.filter((c) => c.pageCount != null)
        const totalPages = knownPages.reduce((sum, c) => sum + c.pageCount, 0)
        const unknownCount = allFiltered.length - knownPages.length
        return (
          <div className="card filter-summary">
            <strong>{allFiltered.length}</strong> chapter{allFiltered.length === 1 ? '' : 's'} match the current filters
            &nbsp;&middot;&nbsp; <strong>{totalPages}</strong> pages total
            {unknownCount > 0 && (
              <span className="empty-hint"> &nbsp;({unknownCount} chapter{unknownCount === 1 ? '' : 's'} with no known page count, not included in this total)</span>
            )}
          </div>
        )
      })()}

      {visibleSubjects.map((subject) => {
        const list = bySubject[subject].filter(passesFilters)
        const total = bySubject[subject].length
        const readCount = bySubject[subject].filter((c) => progress.chapterRead[c.id]).length
        const isCollapsed = collapsed[subject] === undefined ? true : collapsed[subject]
        const subjectKnownPages = list.filter((c) => c.pageCount != null)
        const subjectTotalPages = subjectKnownPages.reduce((sum, c) => sum + c.pageCount, 0)
        return (
          <div className="card" key={subject}>
            <h2
              style={{ cursor: 'pointer', userSelect: 'none' }}
              onClick={() => toggleCollapsed(subject)}
              title={isCollapsed ? 'Click to expand' : 'Click to collapse'}
            >
              <span style={{ display: 'inline-block', width: 18 }}>{isCollapsed ? '▸' : '▾'}</span>
              {subject}{' '}
              <span style={{ fontSize: 13, fontWeight: 400, color: '#666' }}>
                ({readCount}/{total} read &middot; {list.length} shown &middot; {subjectTotalPages} pages
                {subjectKnownPages.length < list.length ? `, ${list.length - subjectKnownPages.length} unknown` : ''})
              </span>
            </h2>
            {!isCollapsed && list.length > 0 && (() => {
              // Group this subject's chapters by class/book (e.g. Cl.6, Cl.7,
              // MH, Cl.11-PT...) so classes don't run together in one long
              // list -- each becomes its own collapsible sub-section.
              const byBook = {}
              const bookOrder = []
              for (const c of list) {
                const key = c.book || 'Other'
                if (!byBook[key]) { byBook[key] = []; bookOrder.push(key) }
                byBook[key].push(c)
              }
              return bookOrder.map((book) => {
                const bookKey = `${subject}::${book}`
                const bookName = bookDisplayName(subject, book)
                const bookList = byBook[book]
                const bookRead = bookList.filter((c) => progress.chapterRead[c.id]).length
                const bookAllRead = bookList.length > 0 && bookRead === bookList.length
                const bookIsCollapsed = !!bookCollapsed[bookKey]
                const pdf = findPdf(pdfManifest, subject, book)
                return (
                  <div className="book-group" key={bookKey}>
                    <h3
                      className="book-group-heading"
                      style={{ cursor: 'pointer', userSelect: 'none', display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <input
                        type="checkbox"
                        checked={bookAllRead}
                        onChange={() => toggleAllRead(bookList, !bookAllRead)}
                        onClick={(e) => e.stopPropagation()}
                        title={bookAllRead ? `Mark all of ${bookName} unread` : `Mark all of ${bookName} read`}
                      />
                      <span
                        onClick={() => toggleBookCollapsed(bookKey)}
                        title={bookIsCollapsed ? 'Click to expand' : 'Click to collapse'}
                        style={{ flex: 1 }}
                      >
                        <span style={{ display: 'inline-block', width: 16 }}>{bookIsCollapsed ? '▸' : '▾'}</span>
                        <BookIcon subject={subject} book={book} bookName={bookName} />
                        {bookName}{' '}
                        <span style={{ fontSize: 12, fontWeight: 400, color: '#666' }}>
                          ({bookRead}/{bookList.length} read)
                        </span>
                      </span>
                      {pdf && (
                        <button
                          type="button"
                          className="secondary open-pdf-btn"
                          onClick={(e) => { e.stopPropagation(); openPdf(pdf) }}
                          title={`Open ${bookName} PDF`}
                        >
                          📖 Open PDF
                        </button>
                      )}
                    </h3>
                    {!bookIsCollapsed && bookList.map((c) => (
                      <div
                        key={c.id}
                        className={`chapter-row ${progress.chapterRead[c.id] ? 'read' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={!!progress.chapterRead[c.id]}
                          onChange={() => toggleRead(c.id)}
                        />
                        <div className="title">
                          {c.chapterNo ? `Ch.${c.chapterNo}: ` : ''}
                          {chapterTitle(lang, c)}
                          <Badge marker={c.marker} />
                          <span className="page-count-tag">
                            {c.pageCount != null ? `${c.pageCount}p` : 'pages n/a'}
                          </span>
                        </div>
                        <div className="meta">{c.paperType || ''}</div>
                      </div>
                    ))}
                  </div>
                )
              })
            })()}
            {!isCollapsed && list.length === 0 && (
              <p className="empty-hint">No chapters match the current filters.</p>
            )}
          </div>
        )
      })}
    </div>
  )
}
