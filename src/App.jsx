import React, { useEffect, useState } from 'react'
import Login from './components/Login.jsx'
import Sidebar from './components/Sidebar.jsx'
import Dashboard from './components/Dashboard.jsx'
import Timetable from './components/Timetable.jsx'
import Books from './components/Books.jsx'
import Notebook from './components/Notebook.jsx'
import Practice from './components/Practice.jsx'
import Mains from './components/Mains.jsx'
import Revision from './components/Revision.jsx'
import NotificationBell from './components/NotificationBell.jsx'
import UpdateChecker from './components/UpdateChecker.jsx'
import SimpleDashboard from './components/SimpleDashboard.jsx'
import Resources from './components/Resources.jsx'
import GroupCRevision from './components/GroupCRevision.jsx'
import OtherExamsRevision from './components/OtherExamsRevision.jsx'
import WeakTopics from './components/WeakTopics.jsx'
import Chat from './components/Chat.jsx'
import PYQSearch from './components/PYQSearch.jsx'
import BooksPdf from './components/BooksPdf.jsx'
import Syllabus from './components/Syllabus.jsx'
import QuestionPapers from './components/QuestionPapers.jsx'
import { usePersistentState, useProgress } from './store.js'
import BackupRestore from './components/BackupRestore.jsx'
import { ensureDailyBackup } from './backup.js'
import { syncNow } from './sync.js'

import schedule2027 from './data/schedule-2027.json'
import schedule2027Fasttrack from './data/schedule-2027-fasttrack.json'
import schedule2028 from './data/schedule-2028.json'
import scheduleGroupC from './data/schedule-groupc.json'
import chaptersGroupC from './data/chapters-groupc.json'
import scheduleITPrep from './data/schedule-itprep.json'
import chaptersITPrep from './data/chapters-itprep.json'
import ITPrepRevision from './components/ITPrepRevision.jsx'
import Behavioral from './components/Behavioral.jsx'
import Companies from './components/Companies.jsx'

export default function App() {
  const [profile, setProfile] = usePersistentState('mst_profile', null)
  const [track, setTrack] = useState('rajyaseva')
  const [plan, setPlan] = useState('2027')
  const [view, setView] = useState('dashboard')
  // Separate notebooks per track -- B.Ed CET/Group C mistakes must never mix
  // with or overwrite the Rajyaseva 2027/2028 notebook, and vice versa.
  const [notebookRajyaseva, setNotebookRajyaseva] = usePersistentState('mst_notebook', [])
  const [notebookGroupC, setNotebookGroupC] = usePersistentState('mst_notebook_groupc', [])
  const [notebookITPrep, setNotebookITPrep] = usePersistentState('mst_notebook_itprep', [])
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [progress2027, setProgress2027] = useProgress(2027)
  const [progress2028, setProgress2028] = useProgress(2028)
  const [progressGroupC, setProgressGroupC] = useProgress('groupc')
  const [progressITPrep, setProgressITPrep] = useProgress('itprep')

  // Today's automatic backup (to the PC's backup folder), a few seconds after opening, re-checked every 15 min
  useEffect(() => {
    const first = setTimeout(ensureDailyBackup, 5000)
    const t = setInterval(ensureDailyBackup, 15 * 60 * 1000)
    return () => { clearTimeout(first); clearInterval(t) }
  }, [])

  // Cross-device progress sync (chapter-read ticks, notebook entries) with
  // the PC, whenever it's reachable on the same Wi-Fi -- a few seconds after
  // opening, then every 2 min so it picks up as soon as you join the network,
  // without needing to reopen the app.
  useEffect(() => {
    const first = setTimeout(syncNow, 3000)
    const t = setInterval(syncNow, 2 * 60 * 1000)
    return () => { clearTimeout(first); clearInterval(t) }
  }, [])

  if (!profile) {
    return <Login onLogin={(name) => setProfile({ name })} />
  }

  const isGroupC = track === 'groupc'
  const isITPrep = track === 'itprep'
  const isSimpleTrack = isGroupC || isITPrep
  const schedule = isITPrep ? scheduleITPrep : plan === '2027' ? schedule2027 : plan === '2028' ? schedule2028 : scheduleGroupC
  const progress = isITPrep ? progressITPrep : plan === '2027' ? progress2027 : plan === '2028' ? progress2028 : progressGroupC
  const setProgress = isITPrep ? setProgressITPrep : plan === '2027' ? setProgress2027 : plan === '2028' ? setProgress2028 : setProgressGroupC
  const notebook = isITPrep ? notebookITPrep : isGroupC ? notebookGroupC : notebookRajyaseva
  const setNotebook = isITPrep ? setNotebookITPrep : isGroupC ? setNotebookGroupC : setNotebookRajyaseva


  return (
    <div className="app-shell">
      <NotificationBell />
      <UpdateChecker />
      <Sidebar
        profileName={profile.name}
        track={track}
        setTrack={setTrack}
        plan={plan}
        setPlan={setPlan}
        view={view}
        setView={setView}
        onOpenNotebook={() => setView('notebook')}
        onOpenPractice={() => setView('practice')}
        onOpenMains={() => setView('mains')}
        onOpenRevision={() => setView('revision')}
        onOpenGroupCRevision={() => setView('groupc-revision')}
        onOpenResources={() => setView('resources')}
        onOpenOtherExams={() => setView('other-exams')}
        onOpenWeakTopics={() => setView('weak-topics')}
        onOpenChat={() => setView('chat')}
        onOpenPYQSearch={() => setView('pyq-search')}
        onOpenBooksPdf={() => setView('books-pdf')}
        onOpenSyllabus={() => setView('syllabus')}
        onOpenQuestionPapers={() => setView('question-papers')}
        onOpenFasttrack={() => setView('fasttrack')}
        onOpenITPrepRevision={() => setView('itprep-revision')}
        onOpenBehavioral={() => setView('behavioral')}
        onOpenCompanies={() => setView('companies')}
        onOpenBackup={() => setView('backup')}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <button
        type="button"
        className="hamburger-btn"
        onClick={() => setSidebarOpen((v) => !v)}
        aria-label="Toggle menu"
      >
        &#9776;
      </button>
      <div className="main">
        {view === 'dashboard' && isGroupC && (
          <SimpleDashboard
            schedule={schedule} progress={progress} setProgress={setProgress}
            chapters={chaptersGroupC} storagePrefix="mst_groupc" title="B.Ed CET / Group C Dashboard"
          />
        )}
        {view === 'dashboard' && isITPrep && (
          <SimpleDashboard
            schedule={schedule} progress={progress} setProgress={setProgress}
            chapters={chaptersITPrep} storagePrefix="mst_itprep" title="IT Interview Prep Dashboard"
          />
        )}
        {view === 'dashboard' && !isSimpleTrack && (
          <Dashboard schedule={schedule} progress={progress} setProgress={setProgress} planYear={plan} notebook={notebook} />
        )}
        {view === 'timetable' && (
          <Timetable
            schedule={schedule} progress={progress} setProgress={setProgress} planYear={plan}
            storagePrefix={isGroupC ? 'mst_groupc_timetable' : isITPrep ? 'mst_itprep_timetable' : 'mst_timetable'}
            showPacing={!isSimpleTrack}
          />
        )}
        {view === 'fasttrack' && (
          <Timetable
            schedule={schedule2027Fasttrack} progress={progress2027} setProgress={setProgress2027} planYear="2027"
            storagePrefix="mst_fasttrack_timetable"
            showPacing={true}
          />
        )}
        {view === 'books' && (
          <Books
            progress={progress} setProgress={setProgress}
            chapters={isGroupC ? chaptersGroupC : isITPrep ? chaptersITPrep : undefined}
            storagePrefix={isGroupC ? 'mst_groupc_books' : isITPrep ? 'mst_itprep_books' : 'mst_books'}
          />
        )}
        {view === 'notebook' && (
          <Notebook notebook={notebook} setNotebook={setNotebook} />
        )}
        {view === 'practice' && <Practice />}
        {view === 'mains' && <Mains />}
        {view === 'revision' && <Revision />}
        {view === 'resources' && <Resources />}
        {view === 'groupc-revision' && <GroupCRevision />}
        {view === 'other-exams' && <OtherExamsRevision />}
        {view === 'weak-topics' && <WeakTopics />}
        {view === 'chat' && <Chat track={track} />}
        {view === 'pyq-search' && <PYQSearch />}
        {view === 'books-pdf' && <BooksPdf />}
        {view === 'syllabus' && <Syllabus />}
        {view === 'question-papers' && <QuestionPapers />}
        {view === 'itprep-revision' && <ITPrepRevision />}
        {view === 'behavioral' && <Behavioral />}
        {view === 'companies' && <Companies />}
        {view === 'backup' && <BackupRestore />}
      </div>
    </div>
  )
}
