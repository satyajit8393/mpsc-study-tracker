import { useState, useEffect, useCallback } from 'react'

// Local-calendar-date ISO string (YYYY-MM-DD), NOT `.toISOString()` -- that
// method always converts to UTC first, which silently shows the wrong "today"
// for any user outside UTC (e.g. in India, UTC+5:30, it shows yesterday's
// date for part of the day). All "what day is it" comparisons in this app
// must use this instead.
export function localDateISO(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function usePersistentState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? JSON.parse(raw) : initial
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // ignore quota / private-mode errors
    }
  }, [key, value])

  // A background progress sync (src/sync.js) writes straight to localStorage
  // and announces it via this event, since a plain setItem() doesn't by
  // itself re-render anything already mounted with the old value.
  useEffect(() => {
    function onSync(e) {
      if (e.detail?.key === key) setValue(e.detail.value)
    }
    window.addEventListener('mst-sync-update', onSync)
    return () => window.removeEventListener('mst-sync-update', onSync)
  }, [key])

  return [value, setValue]
}

export const PROGRESS_KEYS = {
  2027: 'mst_progress_2027',
  2028: 'mst_progress_2028',
  groupc: 'mst_progress_groupc',
  itprep: 'mst_progress_itprep',
}

export const emptyProgress = () => ({ chapterRead: {}, dayDone: {}, dayRev: {} })

export function useProgress(planYear) {
  return usePersistentState(PROGRESS_KEYS[planYear], emptyProgress())
}

export function toggle(setProgress, bucket, id) {
  setProgress((prev) => ({
    ...prev,
    [bucket]: { ...prev[bucket], [id]: !prev[bucket][id] },
  }))
}

// ---- Weak-topic auto-tracking ----
// Every MCQ attempt (Practice Exam, Revision/Other-Exams QuizBanks) calls this
// on submit so wrong answers accumulate into a single cross-feature topic
// stats store, instead of the user having to notice and log them by hand in
// the Notebook. Only scored questions (a known correctAnswer) and only
// questions the user actually answered count -- an unanswered MCQ is not
// evidence the topic is weak, just skipped.
export const TOPIC_STATS_KEY = 'mst_topic_stats'

export function recordTopicStats(setTopicStats, { questions, answers, bankLabel, getTopic }) {
  setTopicStats((prev) => {
    const next = { ...prev }
    const now = new Date().toISOString()
    for (const q of questions) {
      const given = answers[q.id]
      if (!given || q.correctAnswer == null) continue
      const topic = getTopic(q) || 'Uncategorized'
      const prior = next[topic] || { correct: 0, wrong: 0, wrongQuestions: [] }
      const entry = { ...prior }
      if (given === q.correctAnswer) {
        entry.correct = prior.correct + 1
      } else {
        entry.wrong = prior.wrong + 1
        const opt = (q.options || []).find((o) => String(o.label) === String(given))
        const correctOpt = (q.options || []).find((o) => String(o.label) === String(q.correctAnswer))
        entry.wrongQuestions = [
          {
            id: q.id,
            text: q.questionText,
            yourAnswer: opt ? `(${given}) ${opt.text}` : given,
            correctAnswer: correctOpt ? `(${q.correctAnswer}) ${correctOpt.text}` : q.correctAnswer,
            bank: bankLabel,
            at: now,
          },
          ...prior.wrongQuestions,
        ].slice(0, 15)
      }
      next[topic] = entry
    }
    return next
  })
}

// ---- Export / Import all app state as one JSON file ----
const ALL_KEYS = ['mst_profile', 'mst_progress_2027', 'mst_progress_2028', 'mst_notebook', 'mst_practice_attempts', TOPIC_STATS_KEY]

export function exportAllState() {
  const dump = {}
  for (const k of ALL_KEYS) {
    const raw = localStorage.getItem(k)
    if (raw != null) dump[k] = JSON.parse(raw)
  }
  const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `mpsc-study-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function importAllState(file, onDone) {
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const dump = JSON.parse(reader.result)
      for (const k of ALL_KEYS) {
        if (dump[k] !== undefined) localStorage.setItem(k, JSON.stringify(dump[k]))
      }
      onDone(true)
    } catch {
      onDone(false)
    }
  }
  reader.readAsText(file)
}
