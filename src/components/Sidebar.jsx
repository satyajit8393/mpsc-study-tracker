import React, { useEffect, useRef, useState } from 'react'
import { usePersistentState } from '../store.js'
import { useLang, t } from '../i18n.js'
import ApexLogo from './ApexLogo.jsx'

const MIN_WIDTH = 220
const MAX_WIDTH = 480

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 861px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 861px)')
    const onChange = (e) => setIsDesktop(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isDesktop
}

const VIEWS = [
  { id: 'dashboard', label: 'Dashboard', icon: '\u{1F4CA}' },
  { id: 'timetable', label: 'Daily Timetable', icon: '\u{1F4C5}' },
  { id: 'books', label: 'Books & Chapters', icon: '\u{1F4DA}' },
]

// Each tool nav-item gets its own icon + accent color so the Tools section
// reads as a set of distinct destinations rather than a flat list.
const TOOL_ICONS = {
  notebook: { icon: '\u{1F4D3}', color: '#E07A5F' },
  'other-exams': { icon: '\u{1F3DB}️', color: '#3D8BFD' },
  'weak-topics': { icon: '\u{1F4C9}', color: '#D62246' },
  chat: { icon: '\u{1F4AC}', color: '#7C4DFF' },
  'pyq-search': { icon: '\u{1F50E}', color: '#C1440E' },
  'books-pdf': { icon: '\u{1F4D6}', color: '#5C6AC4' },
  'syllabus': { icon: '\u{1F4CB}', color: '#2E8B57' },
  'question-papers': { icon: '\u{1F4DD}', color: '#B8860B' },
  practice: { icon: '✍️', color: '#2A9D8F' },
  mains: { icon: '\u{1F4DD}', color: '#E9A62A' },
  backup: { icon: '\u{1F5C4}️', color: '#5C9EAD' },
  resources: { icon: '\u{1F4C1}', color: '#8D6E63' },
  revision: { icon: '\u{1F501}', color: '#43AA8B' },
  behavioral: { icon: '\u{1F91D}', color: '#F4A259' },
  companies: { icon: '\u{1F3E2}', color: '#4D9DE0' },
  fasttrack: { icon: '\u{26A1}', color: '#E63946' },
}

export default function Sidebar({ profileName, track, setTrack, plan, setPlan, view, setView, onOpenNotebook, onOpenPractice, onOpenMains, onOpenRevision, onOpenGroupCRevision, onOpenResources, onOpenOtherExams, onOpenWeakTopics, onOpenChat, onOpenPYQSearch, onOpenBooksPdf, onOpenSyllabus, onOpenQuestionPapers, onOpenFasttrack, onOpenITPrepRevision, onOpenBehavioral, onOpenCompanies, onOpenBackup, open, onClose }) {
  const [lang, setLang] = useLang()
  // On mobile the sidebar is an off-canvas drawer -- any navigation choice
  // should also close it, same as a normal mobile nav drawer behaves.
  const go = (fn) => { fn(); if (onClose) onClose() }
  const isGroupC = track === 'groupc'
  const isITPrep = track === 'itprep'
  // Marathi only applies within the Rajyaseva track (where the toggle is
  // shown) -- GroupC/ITPrep keep English even if lang was set to 'mr' while
  // on Rajyaseva, since they have no way to switch it back.
  const uiLang = !isGroupC && !isITPrep ? lang : 'en'

  const isDesktop = useIsDesktop()
  const [sidebarWidth, setSidebarWidth] = usePersistentState('mst_sidebar_width', 320)
  const dragRef = useRef(null)

  const startResize = (e) => {
    if (!isDesktop) return
    e.preventDefault()
    const startX = e.clientX
    const startWidth = sidebarWidth
    dragRef.current = { startX, startWidth }
    const onMove = (ev) => {
      if (!dragRef.current) return
      const delta = ev.clientX - dragRef.current.startX
      const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, dragRef.current.startWidth + delta))
      setSidebarWidth(next)
    }
    const onUp = () => {
      dragRef.current = null
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  return (
    <>
      {open && <div className="sidebar-overlay" onClick={onClose} />}
      <div
        className={`sidebar ${open ? 'open' : ''}`}
        style={isDesktop ? { width: sidebarWidth } : undefined}
      >
      <div className="sidebar-header">
        <h1>MPSC Study Tracker</h1>
        <button className="sidebar-close" onClick={onClose} aria-label="Close menu">&times;</button>
      </div>
      <div className="profile">Welcome back, {profileName}</div>

      <div className="track-tabs">
        <button
          type="button"
          className={`track-tab ${!isGroupC && !isITPrep ? 'active' : ''}`}
          onClick={() => go(() => { setTrack('rajyaseva'); if (plan === 'groupc' || plan === 'itprep') setPlan('2027'); setView('dashboard') })}
        >
          Rajyaseva (2027/2028)
        </button>
        <button
          type="button"
          className={`track-tab ${isGroupC ? 'active' : ''}`}
          onClick={() => go(() => { setTrack('groupc'); setPlan('groupc'); setView('dashboard') })}
        >
          B.Ed CET / Group C
        </button>
        <button
          type="button"
          className={`track-tab ${isITPrep ? 'active' : ''}`}
          onClick={() => go(() => { setTrack('itprep'); setPlan('itprep'); setView('dashboard') })}
        >
          IT Interview Prep
        </button>
      </div>

      {!isGroupC && !isITPrep && (
        <div className="track-tabs" style={{ marginTop: 6 }}>
          <button type="button" className={`track-tab ${lang === 'en' ? 'active' : ''}`} onClick={() => setLang('en')}>English</button>
          <button type="button" className={`track-tab ${lang === 'mr' ? 'active' : ''}`} onClick={() => setLang('mr')}>मराठी</button>
        </div>
      )}

      {!isGroupC && !isITPrep && (
        <div
          className={`nav-item ${view === 'syllabus' ? 'active' : ''}`}
          style={{ color: TOOL_ICONS.syllabus.color }}
          onClick={() => go(onOpenSyllabus)}
        >
          <span className="nav-icon">{TOOL_ICONS.syllabus.icon}</span>{lang === 'mr' ? 'अभ्यासक्रम' : 'Syllabus'}
        </div>
      )}

      {!isGroupC && !isITPrep && (
        <div
          className={`nav-item ${view === 'question-papers' ? 'active' : ''}`}
          style={{ color: TOOL_ICONS['question-papers'].color }}
          onClick={() => go(onOpenQuestionPapers)}
        >
          <span className="nav-icon">{TOOL_ICONS['question-papers'].icon}</span>{lang === 'mr' ? 'प्रश्नपत्रिका' : 'Question Papers'}
        </div>
      )}

      {!isGroupC && !isITPrep && ['2027', '2028'].map((yr) => (
        <div className="plan-section" key={yr}>
          <div className="plan-section-title">
            {yr === '2027' ? '2027 Exam Plan' : '2028 Backup Plan'}
          </div>
          {VIEWS.map((v) => (
            <div
              key={v.id}
              className={`nav-item ${plan === yr && view === v.id ? 'active' : ''}`}
              onClick={() => go(() => { setPlan(yr); setView(v.id) })}
            >
              <span className="nav-icon">{v.icon}</span>{t(lang, v.label)}
            </div>
          ))}
          {yr === '2027' && (
            <div
              className={`nav-item ${view === 'revision' ? 'active' : ''}`}
              style={{ color: TOOL_ICONS.revision.color }}
              onClick={() => go(() => { setPlan(yr); onOpenRevision() })}
            >
              <span className="nav-icon">{TOOL_ICONS.revision.icon}</span>{t(lang, 'Subject Revision Test')}
            </div>
          )}
          {yr === '2027' && (
            <div
              className={`nav-item ${view === 'fasttrack' ? 'active' : ''}`}
              style={{ color: TOOL_ICONS.fasttrack.color }}
              onClick={() => go(() => { setPlan(yr); onOpenFasttrack() })}
              title="Same syllabus as Daily Timetable, compressed to finish by 28 Feb 2027"
            >
              <span className="nav-icon">{TOOL_ICONS.fasttrack.icon}</span>{t(lang, 'Fasttrack Batch')}
            </div>
          )}
        </div>
      ))}

      {isGroupC && (
        <div className="plan-section">
          <div className="plan-section-title">B.Ed CET / Group C</div>
          {VIEWS.map((v) => (
            <div
              key={v.id}
              className={`nav-item ${view === v.id ? 'active' : ''}`}
              onClick={() => go(() => setView(v.id))}
            >
              <span className="nav-icon">{v.icon}</span>{v.label}
            </div>
          ))}
          <div
            className={`nav-item ${view === 'groupc-revision' ? 'active' : ''}`}
            style={{ color: TOOL_ICONS.revision.color }}
            onClick={() => go(onOpenGroupCRevision)}
          >
            <span className="nav-icon">{TOOL_ICONS.revision.icon}</span>Subject Revision Test
          </div>
          <div
            className={`nav-item ${view === 'resources' ? 'active' : ''}`}
            style={{ color: TOOL_ICONS.resources.color }}
            onClick={() => go(onOpenResources)}
          >
            <span className="nav-icon">{TOOL_ICONS.resources.icon}</span>Resources (PDFs)
          </div>
        </div>
      )}

      {isITPrep && (
        <div className="plan-section">
          <div className="plan-section-title">IT Interview Prep (Java Backend)</div>
          {VIEWS.map((v) => (
            <div
              key={v.id}
              className={`nav-item ${view === v.id ? 'active' : ''}`}
              onClick={() => go(() => setView(v.id))}
            >
              <span className="nav-icon">{v.icon}</span>{v.label}
            </div>
          ))}
          <div
            className={`nav-item ${view === 'itprep-revision' ? 'active' : ''}`}
            style={{ color: TOOL_ICONS.revision.color }}
            onClick={() => go(onOpenITPrepRevision)}
          >
            <span className="nav-icon">{TOOL_ICONS.revision.icon}</span>Sunday Revision (50 MCQ + 2 Coding)
          </div>
          <div
            className={`nav-item ${view === 'behavioral' ? 'active' : ''}`}
            style={{ color: TOOL_ICONS.behavioral.color }}
            onClick={() => go(onOpenBehavioral)}
          >
            <span className="nav-icon">{TOOL_ICONS.behavioral.icon}</span>Managerial &amp; Behavioral Q&amp;A
          </div>
          <div
            className={`nav-item ${view === 'companies' ? 'active' : ''}`}
            style={{ color: TOOL_ICONS.companies.color }}
            onClick={() => go(onOpenCompanies)}
          >
            <span className="nav-icon">{TOOL_ICONS.companies.icon}</span>Target Companies
          </div>
        </div>
      )}

      <div className="plan-section">
        <div className="plan-section-title">Tools</div>
        <div className={`nav-item ${view === 'notebook' ? 'active' : ''}`} style={{ color: TOOL_ICONS.notebook.color }} onClick={() => go(onOpenNotebook)}>
          <span className="nav-icon">{TOOL_ICONS.notebook.icon}</span>{t(uiLang, 'Mistake / Weak-Topics Notebook')}
        </div>
        {!isITPrep && (
          <div className={`nav-item ${view === 'other-exams' ? 'active' : ''}`} style={{ color: TOOL_ICONS['other-exams'].color }} onClick={() => go(onOpenOtherExams)}>
            <span className="nav-icon">{TOOL_ICONS['other-exams'].icon}</span>{t(uiLang, 'Other Exams (SSC / RRB)')}
          </div>
        )}
        <div className={`nav-item ${view === 'weak-topics' ? 'active' : ''}`} style={{ color: TOOL_ICONS['weak-topics'].color }} onClick={() => go(onOpenWeakTopics)}>
          <span className="nav-icon">{TOOL_ICONS['weak-topics'].icon}</span>{t(uiLang, 'Weak Topics Analysis')}
        </div>
        <div className={`nav-item ${view === 'chat' ? 'active' : ''}`} style={{ color: TOOL_ICONS.chat.color }} onClick={() => go(onOpenChat)}>
          <span className="nav-icon">{TOOL_ICONS.chat.icon}</span>{t(uiLang, 'Ask Claude (Chat)')}
        </div>
        {!isGroupC && !isITPrep && (
          <>
            <div className={`nav-item ${view === 'practice' ? 'active' : ''}`} style={{ color: TOOL_ICONS.practice.color }} onClick={() => go(onOpenPractice)}>
              <span className="nav-icon">{TOOL_ICONS.practice.icon}</span>{t(uiLang, 'Practice Exam (Prelims MCQ)')}
            </div>
            <div className={`nav-item ${view === 'mains' ? 'active' : ''}`} style={{ color: TOOL_ICONS.mains.color }} onClick={() => go(onOpenMains)}>
              <span className="nav-icon">{TOOL_ICONS.mains.icon}</span>{t(uiLang, 'Mains Exam')}
            </div>
            <div className={`nav-item ${view === 'pyq-search' ? 'active' : ''}`} style={{ color: TOOL_ICONS['pyq-search'].color }} onClick={() => go(onOpenPYQSearch)}>
              <span className="nav-icon">{TOOL_ICONS['pyq-search'].icon}</span>{t(uiLang, 'Has This Been Asked Before?')}
            </div>
          </>
        )}
        <div className={`nav-item ${view === 'books-pdf' ? 'active' : ''}`} style={{ color: TOOL_ICONS['books-pdf'].color }} onClick={() => go(onOpenBooksPdf)}>
          <span className="nav-icon">{TOOL_ICONS['books-pdf'].icon}</span>{t(uiLang, 'Study Material (PDFs)')}
        </div>
        <div className={`nav-item ${view === 'backup' ? 'active' : ''}`} style={{ color: TOOL_ICONS.backup.color }} onClick={() => go(onOpenBackup)}>
          <span className="nav-icon">{TOOL_ICONS.backup.icon}</span>{t(uiLang, 'Backup & Restore')}
        </div>
      </div>
      <div className="powered-by">
        <ApexLogo />
        <div>Powered by Apex Intelligence</div>
        <div>Developed by Satyajit Mali</div>
      </div>
      </div>
      {isDesktop && (
        <div
          className="sidebar-resize-handle"
          onMouseDown={startResize}
          onDoubleClick={() => setSidebarWidth(320)}
          title="Drag to resize -- double-click to reset"
        />
      )}
    </>
  )
}
