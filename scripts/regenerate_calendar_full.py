# -*- coding: utf-8 -*-
"""Full regeneration of MPSC_Daily_Reading_Calendar.pdf from schedule-2027.json /
schedule-2028.json / chapters.json (current, verified-correct source of truth),
replacing the old patched-together PDF. Preserves established visual conventions
(navy/tan color scheme) and the narrative appendix pages that aren't derived from
the schedule data.
"""
import json
import datetime
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
)

BASE = "D:/MPSC/StudyTracker/src/data"
OUT = "D:/MPSC/MPSC_Daily_Reading_Calendar.pdf"

NAVY = colors.HexColor('#1F3864')
TAN = colors.HexColor('#FFF2CC')
TAN_BORDER = colors.HexColor('#E0C070')
GREY_BORDER = colors.HexColor('#BFBFBF')

def esc(s):
    """ReportLab's Paragraph parses text as a small XML dialect -- a bare '&'
    (e.g. in 'G.C. Leong - Physical & Human Geography') silently truncates
    everything after it in that cell. Escape every dynamic/static string
    before it reaches a Paragraph()."""
    if s is None:
        return ''
    s = str(s)
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


with open(f"{BASE}/chapters.json", encoding="utf-8") as f:
    chapters = json.load(f)
with open(f"{BASE}/schedule-2027.json", encoding="utf-8") as f:
    sched27 = json.load(f)
with open(f"{BASE}/schedule-2028.json", encoding="utf-8") as f:
    sched28 = json.load(f)

REF_SUBJECTS = {
    'M. Laxmikanth - Indian Polity',
    'Spectrum - A Brief History of Modern India',
    'G.C. Leong - Physical & Human Geography',
    'Shankar IAS - Environment',
    'Ramesh Singh - Indian Economy',
}

# ---------------------------------------------------------------------------
# MANDATORY RECONCILIATION CHECK (per coordinator's explicit instruction):
# every chapter in chapters.json must be accounted for -- either scheduled
# somewhere in schedule-2027.json, or be one of the known 6 legacy "MH"
# duplicate rows already correctly excluded by an earlier pass.
# ---------------------------------------------------------------------------
chapter_by_id = {c['id']: c for c in chapters}
scheduled_ids = set()
for r in sched27:
    for ref in r.get('chapterRefs') or []:
        scheduled_ids.add(ref['id'])

all_ids = set(chapter_by_id.keys())
missing_ids = all_ids - scheduled_ids
known_legacy_mh = [c for c in chapters if c['id'] in missing_ids and c.get('book') == 'MH']
unexplained_missing = [c for c in chapters if c['id'] in missing_ids and c.get('book') != 'MH']

print("=== CHAPTER RECONCILIATION CHECK ===")
print(f"Total chapters in chapters.json: {len(all_ids)}")
print(f"Scheduled at least once in schedule-2027.json: {len(all_ids & scheduled_ids)}")
print(f"Missing from schedule: {len(missing_ids)}")
print(f"  of which known legacy 'MH' duplicates (expected/OK): {len(known_legacy_mh)}")
print(f"  of which UNEXPLAINED (real bug if > 0): {len(unexplained_missing)}")
for c in unexplained_missing:
    print("  UNEXPLAINED MISSING:", c['id'], c.get('subject'), c.get('book'), c.get('chapterNo'), c.get('title'))
if unexplained_missing:
    raise SystemExit("ABORTING: unexplained missing chapters found -- fix before generating PDF.")
print("Reconciliation check PASSED: all missing chapters are the known/expected 6 legacy MH rows.")
print()

# ---------------------------------------------------------------------------
# Phase date ranges (derived straight from the schedule, in document order)
# ---------------------------------------------------------------------------
def phase_ranges(sched):
    order = []
    ranges = {}
    for r in sched:
        p = r['phase']
        if p not in ranges:
            ranges[p] = [r['date'], r['date']]
            order.append(p)
        ranges[p][0] = min(ranges[p][0], r['date'])
        ranges[p][1] = max(ranges[p][1], r['date'])
    return order, ranges

phase_order27, phase_ranges27 = phase_ranges(sched27)
phase_order28, phase_ranges28 = phase_ranges(sched28)

def fmt(d_iso):
    y, m, d = map(int, d_iso.split('-'))
    return datetime.date(y, m, d).strftime('%d %b %Y')

# ---------------------------------------------------------------------------
# Styles
# ---------------------------------------------------------------------------
styles = getSampleStyleSheet()
title_style = ParagraphStyle('TitleX', parent=styles['Title'], fontSize=18, textColor=NAVY)
h1 = ParagraphStyle('H1', parent=styles['Heading1'], textColor=NAVY, fontSize=14, spaceBefore=4, spaceAfter=6)
h2 = ParagraphStyle('H2', parent=styles['Heading2'], textColor=NAVY, fontSize=12, spaceBefore=8, spaceAfter=4)
normal = ParagraphStyle('NormalX', parent=styles['Normal'], fontSize=9.5, leading=12.5)
small = ParagraphStyle('SmallX', parent=styles['Normal'], fontSize=8.5, leading=11, textColor=colors.HexColor('#444444'))
cell = ParagraphStyle('Cell', parent=styles['Normal'], fontSize=8.5, leading=11)

doc = SimpleDocTemplate(
    OUT, pagesize=A4,
    topMargin=14*mm, bottomMargin=14*mm, leftMargin=14*mm, rightMargin=14*mm,
)
story = []

# ---------------------------------------------------------------------------
# PAGE 1 -- Title / intro / legend / phase table
# ---------------------------------------------------------------------------
story.append(Paragraph("MPSC DAILY READING CALENDAR", title_style))
story.append(Paragraph("Date-wise, Book and Chapter-wise Plan - Dec 2026 to 2028 Backup Cycle", h2))
story.append(Spacer(1, 4))
story.append(Paragraph(
    "This is a SEPARATE companion to your MPSC Master Preparation Plan PDF (that one stays unchanged). This document "
    "breaks every week down into exact daily reading: which book, which chapter, on which date. Tick 'Done' once read, "
    "'Rev' once revised. Sunday is always a Mock Test / weak-topic review day. [ASSUMPTION] Exact Prelims/Mains/Interview "
    "dates are not yet notified by MPSC for 2027 - the phase lengths below are a working estimate, anchored to real "
    "historical MPSC Rajyaseva exam-date patterns from 2022-2026. When MPSC releases the official calendar, shift these "
    "dates to match it.", normal))
story.append(Spacer(1, 4))
story.append(Paragraph(
    "This edition (regenerated in full from the app's verified schedule data): every reading item is tagged [G]/[O]/[S] "
    "by how often it was tested in the last 10 years of MPSC Prelims+Mains papers (see Master Prep Plan for the full "
    "legend and methodology) - treat [S] items as skippable if you are short on time. Every Saturday and Sunday has an "
    "added 2-HOUR EVENING REVISION row - this does not replace the existing reading or Mock test, it is a supplementary "
    "block for reviewing that week's material using active recall (see Master Plan's Pomodoro/Retention section for "
    "exactly how to run it). Phase A now follows a SEQUENTIAL, one-book-at-a-time reading order (complete every chapter "
    "of one book before moving to the next, Class 6 through 12) rather than a fixed weekday-subject rotation - the "
    "'Subject' column for each day shows whichever book is currently being read, which can change day to day within "
    "Phase A. Phases B onward (reference books, revision passes) also mostly follow this one-book/topic-at-a-time "
    "logic; Sunday is always Mock + Evening Revision regardless of phase.", normal))
story.append(Spacer(1, 8))

story.append(Paragraph("Marker Meaning", h2))
legend_rows = [
    ["Marker", "Meaning"],
    ["[G] Green", "High-yield - read in full"],
    ["[O] Orange", "Moderate - read if time permits"],
    ["[S] Grey", "Low-yield - skip if short on time"],
]
t = Table(legend_rows, colWidths=[35*mm, 140*mm])
t.setStyle(TableStyle([
    ('BACKGROUND', (0, 0), (-1, 0), NAVY), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
    ('GRID', (0, 0), (-1, -1), 0.5, GREY_BORDER), ('FONTSIZE', (0, 0), (-1, -1), 9),
    ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
]))
story.append(t)
story.append(Spacer(1, 8))

story.append(Paragraph("Phase Period (actual, from current schedule)", h2))
PHASE_DESC = {
    'A': 'Read every NCERT + Maharashtra State Board chapter once, sequentially one book at a time',
    'B': 'Advanced reference books: Laxmikanth, Spectrum, Leong, Shankar IAS, Ramesh Singh',
    'C': 'Faster re-read of all NCERT + State Board chapters',
    'D': 'Final revision pass before Prelims, sectional + full mocks',
    'PRELIMS': 'MPSC Rajyaseva Prelims Examination',
    'POST-PRELIMS': 'Light revision + current affairs while awaiting result/Mains notification',
    'E': 'Essay + GS I-IV daily answers, Ethics case studies',
    'MAINS': 'MPSC Rajyaseva Mains Examination',
    'F': 'Mock interviews, DAF-based Q and A, personality test prep',
    '2028': 'Condensed: redo ONLY weak chapters (per Mistake/Weak-Topics Notebook) + heavy mocks',
}
def short_phase_label(p):
    if p.startswith('PHASE A - NCERT FIRST'): return ('A', p)
    if p.startswith('PHASE B'): return ('B', p)
    if p.startswith('PHASE C'): return ('C', p)
    if p.startswith('PHASE D'): return ('D', p)
    if 'PRELIMS EXAMINATION' in p: return ('PRELIMS', p)
    if p.startswith('POST-PRELIMS'): return ('POST-PRELIMS', p)
    if p.startswith('PHASE E'): return ('E', p)
    if 'MAINS EXAMINATION' in p: return ('MAINS', p)
    if p.startswith('PHASE F'): return ('F', p)
    return ('?', p)

phase_table_rows = [["Phase", "Period (actual)", "What happens"]]
for p in phase_order27:
    key, full = short_phase_label(p)
    label = esc(full.split(' [ASSUMPTION')[0])
    phase_table_rows.append([
        Paragraph(label, cell),
        Paragraph(f"{fmt(phase_ranges27[p][0])} - {fmt(phase_ranges27[p][1])}", cell),
        Paragraph(esc(PHASE_DESC.get(key, '')), cell),
    ])
for p in phase_order28:
    phase_table_rows.append([
        Paragraph("2028 Backup Cycle (if repeating)", cell),
        Paragraph(f"{fmt(phase_ranges28[p][0])} - {fmt(phase_ranges28[p][1])}", cell),
        Paragraph(esc(PHASE_DESC['2028']), cell),
    ])
t = Table(phase_table_rows, colWidths=[50*mm, 40*mm, 85*mm], repeatRows=1)
t.setStyle(TableStyle([
    ('BACKGROUND', (0, 0), (-1, 0), NAVY), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
    ('GRID', (0, 0), (-1, -1), 0.5, GREY_BORDER), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
]))
story.append(t)
story.append(Spacer(1, 6))
story.append(Paragraph(
    "Note on the Prelims/Mains dates above: these are an [ASSUMPTION] anchored to real historical MPSC Rajyaseva exam-date "
    "patterns (Prelims has landed anywhere June-November and Mains 4-7.5 months later across 2022-2026) - MPSC has not yet "
    "officially notified the 2027 cycle. Verify against the official notification once released and shift these dates to match.",
    small))
story.append(Paragraph(
    "Known gap, flagged honestly rather than hidden: the '2028 Backup Cycle' row's dates above come from a separate "
    "backup-plan file that was last updated before the main Phase A-F schedule's most recent date corrections, so it "
    "currently starts before Phase F actually ends. Treat the 2028 Backup Cycle as starting only after Phase F "
    "genuinely finishes, not on the literal date printed above, until this is resynced in a follow-up pass.",
    small))
story.append(PageBreak())

# ---------------------------------------------------------------------------
# Day-by-day schedule tables (2027, then 2028)
# ---------------------------------------------------------------------------
def build_day_row_cells(r):
    is_special = r['subject'] in ('Evening Rev.', 'Mock') or r.get('isRevision') or r.get('isMock')
    task_text = esc(r['task'])
    return [
        Paragraph(esc(r['day']), cell),
        Paragraph(fmt(r['date']), cell),
        Paragraph(esc(r['subject']), cell),
        Paragraph(task_text, cell),
        '',  # Done
        '',  # Rev
    ], is_special

def render_schedule(sched, phase_order, pranges, section_title=None):
    if section_title:
        story.append(Paragraph(section_title, h1))
    weeks_seen = []
    weeks_rows = {}
    week_phase = {}
    for r in sched:
        wk = r['week']
        if wk not in weeks_rows:
            weeks_rows[wk] = []
            weeks_seen.append(wk)
            week_phase[wk] = r['phase']
        weeks_rows[wk].append(r)

    current_phase = None
    for wk in weeks_seen:
        rows = weeks_rows[wk]
        phase = week_phase[wk]
        if phase != current_phase:
            if current_phase is not None:
                story.append(PageBreak())
            label = esc(phase.split(' [ASSUMPTION')[0])
            date_range = f"({fmt(pranges[phase][0])} - {fmt(pranges[phase][1])})"
            story.append(Paragraph(f"{label} {date_range}", h1))
            current_phase = phase

        week_block = []
        if wk != 'EXAM DAY':
            first_d, last_d = rows[0]['date'], rows[-1]['date']
            week_block.append(Paragraph(f"{esc(wk)}: {fmt(first_d)} - {fmt(last_d)}", h2))

        table_data = [["Day", "Date", "Subject", "What to Read / Do", "Done", "Rev"]]
        row_styles_extra = []
        for i, r in enumerate(rows, start=1):
            cells, is_special = build_day_row_cells(r)
            table_data.append(cells)
            if is_special:
                row_styles_extra.append(i)

        t = Table(table_data, colWidths=[20*mm, 18*mm, 24*mm, 92*mm, 10*mm, 10*mm], repeatRows=1)
        ts = [
            ('BACKGROUND', (0, 0), (-1, 0), NAVY), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('GRID', (0, 0), (-1, -1), 0.4, GREY_BORDER), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 2.5), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
            ('FONTSIZE', (0, 1), (-1, -1), 8.5),
        ]
        for ridx in row_styles_extra:
            ts.append(('BACKGROUND', (0, ridx), (-1, ridx), TAN))
        t.setStyle(TableStyle(ts))
        week_block.append(t)
        # Keep each week's heading+table together where reasonably sized; very
        # long weeks (rare) just flow naturally rather than force an oversized
        # unsplittable block.
        if len(rows) <= 9:
            story.append(KeepTogether(week_block))
        else:
            story.extend(week_block)
        story.append(Spacer(1, 6))

render_schedule(sched27, phase_order27, phase_ranges27)
story.append(PageBreak())
render_schedule(sched28, phase_order28, phase_ranges28, section_title="2028 BACKUP PLAN")

# ---------------------------------------------------------------------------
# Preserved narrative appendix (verbatim content, not schedule-derived) --
# "Full-Read vs AI-Summary Books" + "Current Affairs Workflow"
# ---------------------------------------------------------------------------
story.append(PageBreak())
story.append(Paragraph("APPENDIX - FULL-READ vs AI-SUMMARY BOOKS, AND THE CURRENT AFFAIRS WORKFLOW", h1))
story.append(Paragraph("Added 2026-11-30. Everything before this appendix reflects the current, regenerated schedule.", small))
story.append(Spacer(1, 4))
story.append(Paragraph("1. Full-Read vs. AI-Summary Books", h2))
story.append(Paragraph(
    "Not every book deserves the same per-page time investment. Some are fact-dense and voluminous but low "
    "repeat-rate - you get most of the exam value from a condensed summary in a fraction of the time it takes to read "
    "cover-to-cover. Others are conceptually dense - skipping the full read genuinely costs you understanding, not just "
    "facts. Classify every reference book into one of these two buckets before you start:", normal))
fr_rows = [
    ["Book", "Bucket", "Why"],
    ["M. Laxmikanth - Indian Polity", "READ FULLY",
     "Conceptual depth matters - Mains GS-2 answers need genuine understanding of how institutions relate, not just isolated facts. Skipping this costs real marks."],
    ["Ramesh Singh / Datt & Sundharam - Economy", "READ FULLY",
     "Economic mechanisms (fiscal policy, monetary tools, budget concepts) build on each other - a summary without the reasoning chain leads to wrong answers on applied questions."],
    ["Spectrum - Modern History", "READ FULLY",
     "Narrative/causal history (why the independence movement unfolded as it did) doesn't compress well into bullet points without losing the connections exam questions often probe."],
    ["G.C. Leong - Geography", "READ FULLY (core chapters)",
     "Physical geography mechanisms (monsoon formation, ocean currents) need the explanatory diagrams/logic, not just conclusions."],
    ["Nitin Singhania - Art & Culture", "AI-SUMMARY SUFFICIENT",
     "Hundreds of monuments/dance forms/schools of art/UNESCO sites - per this plan's frequency analysis, only a minority of these repeat across years. It's a list-heavy reference book, not a reasoning book - condensed notes capture most of the exam value per hour spent."],
    ["Lexicon / Ethics reference", "AI-SUMMARY + PRACTICE, not full read",
     "Ethics (GS-4) rewards practised case-study answer writing far more than memorised theory. Get the core frameworks (utilitarianism, deontology, civil-service values) via condensed notes, then spend saved time on practice answers instead."],
    ["Disaster Management reference (NCERT/NDMA)", "AI-SUMMARY SUFFICIENT",
     "A narrow, fact-list topic (phases of DM cycle, key acts/authorities, major disaster types) with low year-on-year repeat volume - summarise once, revise from the summary."],
    ["Indian Society (NCERT Sociology, once downloaded)", "AI-SUMMARY SUFFICIENT",
     "Broad descriptive sociology content with limited direct repeat pattern observed - a condensed thematic summary (diversity, social change drivers, key terms) is enough."],
]
fr_table_data = [[Paragraph(esc(c), cell) for c in row] for row in fr_rows]
t = Table(fr_table_data, colWidths=[48*mm, 34*mm, 88*mm], repeatRows=1)
t.setStyle(TableStyle([
    ('BACKGROUND', (0, 0), (-1, 0), NAVY), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
    ('GRID', (0, 0), (-1, -1), 0.4, GREY_BORDER), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
]))
story.append(t)
story.append(Spacer(1, 6))
story.append(Paragraph(
    "How to actually generate the AI-summary: for an 'AI-summary sufficient' book/chapter, ask Claude (or another AI) "
    "something like: \"Give me condensed, exam-oriented notes on [chapter/topic], covering only high-yield facts a "
    "Maharashtra Rajyaseva aspirant needs - skip anecdotal detail, keep it to the level of specificity actually tested.\" "
    "Save the output as a note in the relevant D:\\MPSC\\Current Affairs\\&lt;subject&gt;\\ folder or a new "
    "D:\\MPSC\\AI-Summaries\\ folder so it's revisable later. In the week-by-week calendar entries elsewhere in this "
    "document, any slot for one of the above 'AI-SUMMARY SUFFICIENT' books should read as 'AI-summary: [topic]' rather "
    "than 'Read Chapter X' - update those specific slots accordingly as you revise your weekly plan.", normal))
story.append(Spacer(1, 6))
story.append(Paragraph("2. Current Affairs Workflow (The Hindu)", h2))
story.append(Paragraph(
    "A folder structure now exists at D:\\MPSC\\Current Affairs\\ with one subfolder per subject: Polity, Economy, "
    "Environment, History, International Relations, Science and Technology, Art and Culture, Ethics, Geography, "
    "Government Schemes, and Miscellaneous. Each has a _template.md showing the note format.", normal))
story.append(Paragraph("Daily habit (budget ~20-30 minutes, separate from your main reading blocks):", normal))
for bullet in [
    "Read The Hindu - prioritise the Editorial page and the National/International/Business sections. Skim the rest.",
    "For each article that's genuinely exam-relevant (not every article is - be selective), copy the dated block from "
    "that subject's _template.md and fill it in: 2-4 line summary, why it's exam-relevant, which GS paper it maps to.",
    "File it in the matching subject folder. An article that's hard to classify goes in Miscellaneous rather than "
    "being forced into the wrong folder.",
    "During your Saturday/Sunday revision blocks (see the main weekend-revision sections of this calendar), skim "
    "that week's new Current Affairs entries alongside your book revision - this is exactly the kind of short, "
    "spaced recheck the Pomodoro/retention section of the Master Plan recommends.",
]:
    story.append(Paragraph("&#8226; " + bullet, normal))

# ---------------------------------------------------------------------------
# EXCLUDED CHAPTERS appendix -- regenerated from CURRENT data (not copied)
# ---------------------------------------------------------------------------
story.append(PageBreak())
story.append(Paragraph("EXCLUDED CHAPTERS (not present anywhere in the current day-by-day schedule)", h1))
story.append(Paragraph(
    "The chapters below exist in the full chapter checklist (MPSC_Master_Prep_Plan.pdf / chapters.json) but do not "
    "appear anywhere in this Calendar's day-by-day schedule. Regenerated directly from the current, verified schedule "
    "data (not copied from a prior edition).", small))
story.append(Spacer(1, 4))

excluded = sorted(
    (c for c in chapters if c['id'] in missing_ids),
    key=lambda c: (c.get('subject') or '', c.get('class') or '', str(c.get('chapterNo') or ''))
)
if not excluded:
    story.append(Paragraph("None - every chapter in chapters.json is scheduled at least once.", normal))
else:
    by_subj_class = {}
    order = []
    for c in excluded:
        key = (c.get('subject'), c.get('class'), c.get('book'))
        if key not in by_subj_class:
            by_subj_class[key] = []
            order.append(key)
        by_subj_class[key].append(c)
    grand_total = 0
    for key in order:
        subj, cls, book = key
        rows = by_subj_class[key]
        story.append(Paragraph(esc(f"{subj} - Class {cls} ({book})"), h2))
        data = [["Chapter No.", "Chapter Title"]] + [
            [Paragraph(esc(c.get('chapterNo') or ''), cell), Paragraph(esc(c.get('title') or ''), cell)]
            for c in rows
        ]
        t = Table(data, colWidths=[25*mm, 145*mm])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), NAVY), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('GRID', (0, 0), (-1, -1), 0.4, GREY_BORDER), ('FONTSIZE', (0, 0), (-1, -1), 9),
        ]))
        story.append(t)
        story.append(Paragraph(f"Subtotal: {len(rows)} chapter(s)", small))
        story.append(Spacer(1, 4))
        grand_total += len(rows)
    story.append(Paragraph(f"Total excluded: {grand_total} chapters.", normal))
    story.append(Paragraph(
        "Note: these are legacy duplicate rows (book code 'MH') superseded by the real, verified Maharashtra State "
        "Board chapters elsewhere in this document and in chapters.json - not a sign of lost content.", small))

# ---------------------------------------------------------------------------
# Preserved: Maharashtra State Board verification-status page (verbatim)
# ---------------------------------------------------------------------------
story.append(PageBreak())
story.append(Paragraph("MAHARASHTRA STATE BOARD CONTENT - VERIFICATION STATUS", h1))
story.append(Paragraph(
    "Added 2026-12-03. Every \"SB\" / \"St.Bd\" (Maharashtra State Board) chapter reference in this document was "
    "originally added by an earlier pass WITHOUT the actual Balbharati textbooks ever being downloaded - the chapter "
    "titles were approximated, not sourced from a real book. Six real Balbharati books (Class 8/9/10 Geography and "
    "History/Civics/Political Science, English medium, from the official books.ebalbharati.in portal) have now been "
    "downloaded and checked against these entries. Full details and the exact source files are in "
    "D:\\MPSC\\NCERT Books\\English\\Maharashtra State Board (Balbharati)\\README.md.", normal))
story.append(Spacer(1, 4))
story.append(Paragraph("CONFIRMED REAL (topic verified present in the actual book)", h2))
confirmed_rows = [
    ["Subject", "Topic", "Real source"],
    ["History", "Shivaji Maharaj, Peshwa Period, Phule, Agarkar/Ranade, Ambedkar, Karve, Tilak/Freedom Movement, Formation of Maharashtra (1960)",
     "Class 8 History & Civics (Balbharati) - confirmed by keyword match; exact chapter numbers not yet individually re-verified"],
    ["Polity", "Vidhan Sabha/Vidhan Parishad, Panchayati Raj/Zilla Parishad, Urban Local Bodies, State Election Commission",
     "Class 10 History & Political Science (Balbharati) - topic-level match only"],
    ["Geography", "Physical Divisions (Konkan/Sahyadri/Desh/Vidarbha/Marathwada), Minerals & Industries, Irrigation, Administrative Divisions",
     "Found via keyword match across the 3 Geography books - chapter-level detail not confirmed"],
]
confirmed_data = [[Paragraph(esc(c), cell) for c in row] for row in confirmed_rows]
t = Table(confirmed_data, colWidths=[22*mm, 90*mm, 58*mm], repeatRows=1)
t.setStyle(TableStyle([
    ('BACKGROUND', (0, 0), (-1, 0), NAVY), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
    ('GRID', (0, 0), (-1, -1), 0.4, GREY_BORDER), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
]))
story.append(t)
story.append(Spacer(1, 6))
story.append(Paragraph("NOT FOUND - DO NOT TREAT AS CONFIRMED (likely fabricated by an earlier pass)", h2))
for bullet in [
    "\"River Systems of Maharashtra: Godavari, Krishna, Tapi, Narmada basins\" - misleading. The real chapter "
    "(\"Physiography and Drainage\", Class 10 Geography) covers India's national river systems; Maharashtra's rivers "
    "appear only as examples within that national picture, not as a dedicated Maharashtra chapter.",
    "\"Climate and Rainfall Pattern of Maharashtra\" - no matching chapter found in any of the 3 Geography books "
    "searched. The real \"Climate\" chapter (Class 10) is an India-vs-Brazil comparison, not Maharashtra-specific.",
    "\"Soil Types of Maharashtra\" - no dedicated Soils chapter exists in any of the 3 Geography books (confirmed: "
    "the phrase \"soil type\" appears only once across all three, in passing).",
    "\"Agriculture and Major Crops of Maharashtra\" - no matching dedicated chapter found.",
]:
    story.append(Paragraph("&#9632; " + bullet, normal))
story.append(Spacer(1, 4))
story.append(Paragraph(
    "Recommendation: treat the four flagged items above as unverified and skip reading them until a dedicated "
    "follow-up pass either finds their real source or removes them from the schedule tables entirely. The "
    "confirmed-real History/Polity/Geography topics above are safe to study, but match them to the actual downloaded "
    "book (see folder path above) rather than relying on the exact chapter numbers currently printed elsewhere in "
    "this document, which have not yet been individually re-verified.", normal))

doc.build(story)
print("\nPDF written to", OUT)
