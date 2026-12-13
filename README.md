# MPSC Study Tracker

A local, no-backend React app for tracking your MPSC Rajyaseva daily study progress —
replaces manually ticking boxes in the PDF plans.

## Running it

```
npm install
npm run dev
```

Then open the printed `http://localhost:5173` URL in a browser. This is meant to be run
locally as a personal desktop-use tool — there is no deployment, no server, and no login
system beyond a local display-name screen.

**All progress lives in this browser's `localStorage` only.** It is not backed up
anywhere else and will not sync across browsers/devices/profiles. Use the
**Export Progress (JSON)** button in the sidebar regularly to download a backup file,
and **Import Progress (JSON)** to restore it (e.g. after clearing browser data, or on
a different machine).

## What's inside

- **Two independent plans** in the left sidebar: **2027 Exam Plan** and **2028 Backup
  Plan**, each with its own Dashboard, Daily Timetable, and Books & Chapters progress —
  tracked separately, since the 2028 cycle is a full fresh re-read if you ever need it.
- **Dashboard**: overall % chapters read, days completed, a day-streak counter, today's
  agenda (matched to your system clock), and a per-subject progress breakdown.
- **Daily Timetable**: the full Phase → Week → Day schedule from the Daily Reading
  Calendar PDF, a "Jump to Today" button, and Evening-Revision/Mock rows visually
  tinted. Where a day's task text names individual chapters (most NCERT/State Board
  reading days, and most reference-book reading days), each chapter gets its own
  Read checkbox instead of one shared whole-day checkbox — and it's the SAME
  underlying chapter id "Books & Chapters" uses, so ticking it off here marks it read
  there too (and vice versa), not a second, separate tracking system. The day-level
  checkbox becomes a "mark all of today's chapters at once" shortcut for those days;
  for days with no individually-parsed chapters (Mock, Interview, Mains, Evening
  Revision, etc.) it stays exactly as before, a plain whole-day Done toggle.
- **Books & Chapters**: every chapter from the Master Prep Plan PDF (NCERT, Maharashtra
  State Board, and the 5 reference-book priority lists), grouped by subject, with a
  Read/Unread checkbox, a colour-coded Green/Orange/Skip badge, and filters.
- **Pacing Projection** (Dashboard and Timetable, both plans independently): compares
  your actual chapter-completion rate so far against the plan's own original pace, and
  projects a NEW estimated finish date for (a) NCERT/State Board reading and (b) the 5
  reference books, shown next to the original planned deadline so you can see whether
  you're running ahead or behind. Needs a few days of real activity first — shows
  "not enough data yet" until then rather than a meaningless Day-1 projection.
- **Mistake / Weak-Topics Notebook**: a free-text log (subject + note) for anything you
  got wrong in a mock or keep forgetting — meant to be revisited during the
  Saturday/Sunday Evening Revision blocks described in the Master Plan.
- **Practice Exam** (Prelims General Studies & CSAT only — Mains is descriptive, no
  discrete answer options to quiz on): real MCQ questions OCR'd from the actual scanned
  question papers for every available year, with the official MPSC answer key wired in
  wherever one was published. Pick a year, answer the paper, submit, and see a
  right/wrong breakdown per question plus your score — same idea as an exam portal.
  Past attempts persist per year/paper. Expect an occasional OCR rough edge (garbled
  word, a rare stem/option mismatch) since these come from scanning old exam booklets,
  not a clean digital source — questions that came out too garbled to trust were
  dropped during extraction rather than shipped broken.

## Re-extracting data from the PDFs

If the Master Plan or Daily Reading Calendar PDFs change later (new chapters, a
corrected edition, etc.), the seed data can be regenerated:

```
cd scripts
python extract_chapters.py          # rebuilds src/data/chapters.json
python extract_schedule.py          # rebuilds src/data/schedule-2027.json and schedule-2028.json
python link_schedule_chapters.py    # run AFTER the two above: adds each day's
                                     # per-chapter "chapterRefs" (Timetable <-> Books
                                     # & Chapters linkage) — re-run this any time
                                     # either of the two scripts above is re-run,
                                     # since it reads their output
python extract_questions.py         # rebuilds src/data/practice-questions.json
                                     # (OCR, slow — ~20-30 min for all years; results
                                     # are cached per-file in scripts/.ocr_cache so a
                                     # re-run only redoes papers that actually changed)
```

These scripts use `pdfplumber`/`pypdf` (and, for `extract_questions.py`, Tesseract OCR
with an English+Marathi model — see `scripts/.tessdata/`, copied there because this
machine's Tesseract install directory under `C:\Program Files\` isn't writable without
admin rights) to read the PDFs directly from `D:\MPSC\`, so re-run them any time those
files are updated — the app itself does not read PDFs or run OCR at runtime, it only
reads the pre-extracted JSON in `src/data/`.

**Known limitations**:
- Because the Calendar PDF's tables sometimes wrap a chapter title across a column
  boundary, a small number of day-entries' task text may have a missing or extra space
  around a word join. This doesn't affect any chapter data or markers — it's a cosmetic
  text-reconstruction artifact in the Timetable view only.
- `link_schedule_chapters.py` can't match every day's chapter mention to a real
  `chapters.json` entry: a handful of Class 6-10 Science/Maths chapters and 5
  Maharashtra-Economy chapters that the Calendar schedules were never captured by
  `extract_chapters.py` in the first place (a pre-existing gap in the Master Plan's own
  source tables, not something this linking step can fix), and most of the Phase B
  "reference book" reading days name a specific weekly topic that's more granular than
  the 5-10 broad chapter-groups `extract_chapters.py` pulled from the Master Plan's
  reference-book priority tables, so most of those can't be matched to one of those
  broad groups either. Unmatched mentions still get their own individually-checkable
  line in the Timetable — they just don't also mark anything as read in Books &
  Chapters, since there's no real chapter entry to link to.
- `extract_questions.py`'s answer-key parsing assumes every downloaded question paper
  is booklet "Set A" (confirmed true for every year checked — MPSC's own cover page
  prints a large "A" explicitly labelled as the booklet-set code) and reads that
  column of the key. If a future year's download ever turns out to be a different
  booklet set, its answers would be wrong until that's corrected here.

## Publishing an update to the phone app

1. Build the APK as usual and copy it to **`releases/latest.apk`** (project root, *not* `public/`).
2. Raise `version` in `public/version.json` (and `APP_VERSION` in `src/version.js` for the new build).
3. Keep `Start-StudyTracker.bat` running: phones on the same Wi-Fi see the update banner and
   download `http://<PC-IP>:5173/releases/latest.apk`, which the dev server serves from `releases/`.

Do not put APKs in `public/`: everything there is copied into the app build, so each new APK
would contain the previous one (this is why builds had grown to ~120 MB).
