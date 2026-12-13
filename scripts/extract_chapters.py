import json, re, hashlib
import pdfplumber

def stable_id(subject, book, chapter_no, title):
    key = f"{subject}|{book}|{chapter_no}|{title}".lower()
    return "c_" + hashlib.sha1(key.encode("utf-8")).hexdigest()[:12]

PLAN = "../../MPSC_Master_Prep_Plan.pdf"

MAIN_SUBJECTS = {"HISTORY", "GEOGRAPHY", "POLITY", "SCIENCE", "ECONOMICS",
                  "MAHARASHTRA ECONOMY", "MATHS/CSAT", "MATHS / CSAT"}
SB_SUBJECTS = {
    "Maharashtra History & Civics (State Board)": "Maharashtra History & Civics",
    "Maharashtra Geography (State Board)": "Maharashtra Geography",
    "Maharashtra Polity / Local Self-Government (State Board)": "Maharashtra Polity / Local Self-Government",
    "Maharashtra Polity / Local Self-Govt (State Board)": "Maharashtra Polity / Local Self-Government",
}
REF_BOOKS = [
    "M. Laxmikanth - Indian Polity",
    "Spectrum - A Brief History of Modern India",
    "G.C. Leong - Physical & Human Geography",
    "Shankar IAS - Environment",
    "Ramesh Singh - Indian Economy",
]

def clean(s):
    if s is None:
        return ""
    return re.sub(r"\s+", " ", s.replace("\n", " ")).strip()

def marker_of(s):
    m = re.search(r"\[(G|O|S)\]", s or "")
    return m.group(1) if m else None

def class_of(book):
    m = re.match(r"Cl\.(\d+)", book)
    return m.group(1) if m else None

chapters = []
cid = 0

with pdfplumber.open(PLAN) as pdf:
    pages = pdf.pages

    # ---- Pass A: main NCERT subject tables (Std/Book Ch. Chapter Title P/M Freq ...) ----
    # Auto-detect which subject each table belongs to by walking each page's text lines
    # in order and tracking the most recent subject heading before each table-header line.
    current_subject = None
    for page in pages:
        text = page.extract_text() or ""
        lines = [l.strip() for l in text.split("\n")]
        table_subjects_this_page = []
        for line in lines:
            if line in MAIN_SUBJECTS:
                current_subject = "Maths/CSAT" if line.startswith("MATHS") else line.title()
                continue
            if line.startswith("Std/Book Ch. Chapter Title"):
                table_subjects_this_page.append(current_subject)

        tables = page.extract_tables()
        std_tables = [t for t in tables if t and t[0] and t[0][0] == "Std/Book" and t[0][1] == "Ch."]
        if len(std_tables) != len(table_subjects_this_page):
            print(f"WARNING: table/heading count mismatch on a page: "
                  f"{len(std_tables)} tables vs {len(table_subjects_this_page)} headings "
                  f"({table_subjects_this_page})")
        for table, subject in zip(std_tables, table_subjects_this_page):
            if subject is None:
                continue
            for row in table[1:]:
                if not row or len(row) < 5:
                    continue
                book, ch, title, pm, freq = row[0], row[1], row[2], row[3], row[4]
                book = clean(book)
                title = clean(title)
                if not title or title.lower().startswith("std/book"):
                    continue
                marker = marker_of(freq)
                # Old NCERT has no Economics subject below Class 9 - any "Economics"-tagged
                # row using a Cl.6/7/8 or plain "CSAT" book code is actually Maths/CSAT
                # content that the PDF doesn't give its own divider heading for.
                if subject == "Economics" and (book == "CSAT" or re.match(r"^Cl\.[678]$", book)):
                    subject = "Maths/CSAT"
                cid += 1
                chapters.append({
                    "id": stable_id(subject, book, clean(ch), title),
                    "subject": subject,
                    "book": book,
                    "class": class_of(book),
                    "chapterNo": clean(ch),
                    "title": title,
                    "marker": marker,
                    "paperType": clean(pm) or None,
                })

    # ---- Pass B: Maharashtra State Board tables (Ch. Topic P/M Freq) ----
    current_sb_subject = None
    for page in pages:
        text = page.extract_text() or ""
        lines = [l.strip() for l in text.split("\n")]
        table_subjects_this_page = []
        for line in lines:
            if line in SB_SUBJECTS:
                current_sb_subject = SB_SUBJECTS[line]
                continue
            if line == "Ch. Topic P/M Freq":
                table_subjects_this_page.append(current_sb_subject)

        tables = page.extract_tables()
        sb_tables = [t for t in tables if t and t[0] == ["Ch.", "Topic", "P/M", "Freq"]]
        for table, subject in zip(sb_tables, table_subjects_this_page):
            if subject is None:
                continue
            for row in table[1:]:
                if not row or len(row) < 4:
                    continue
                ch, topic, pm, freq = row[0], row[1], row[2], row[3]
                topic = clean(topic)
                if not topic:
                    continue
                marker = marker_of(freq)
                cid += 1
                chapters.append({
                    "id": stable_id(subject, "Maharashtra State Board", clean(ch), topic),
                    "subject": subject,
                    "book": "Maharashtra State Board",
                    "class": None,
                    "chapterNo": clean(ch),
                    "title": topic,
                    "marker": marker,
                    "paperType": clean(pm) or None,
                })

    # ---- Pass C: reference book tables (Topic / Chapter Group | Freq) ----
    # These sit back-to-back; collect every ['Topic / Chapter Group','Freq'] table AND any
    # stray 1-2-col tables of plain [topic, '[marker]'] rows that pdfplumber splits off
    # (continuation of the table before/after a page break), then assign them to the 5
    # ref-book names in the order those names' headings appear in the document.
    ref_table_groups = []  # list of list-of-rows, one group per heading encountered
    pending_rows = []
    seen_heading = False
    for page in pages:
        text = page.extract_text() or ""
        lines = [l.strip() for l in text.split("\n")]
        heading_hits = [l for l in lines if l in REF_BOOKS]

        tables = page.extract_tables()
        for table in tables:
            if not table:
                continue
            if table[0] == ["Topic / Chapter Group", "Freq"]:
                if seen_heading:
                    ref_table_groups.append(pending_rows)
                pending_rows = list(table[1:])
                seen_heading = True
            else:
                # a stray table (e.g. a single [topic, marker] row split by a page break)
                is_marker_row_table = all(
                    len(r) == 2 and re.match(r"^\[(G|O|S)\]$", (r[1] or "").strip())
                    for r in table if r
                )
                if is_marker_row_table and seen_heading:
                    pending_rows.extend(table)
    if seen_heading:
        ref_table_groups.append(pending_rows)

    for name, rows in zip(REF_BOOKS, ref_table_groups):
        n = 0
        for row in rows:
            if not row or len(row) < 2:
                continue
            topic, freq = row[0], row[1]
            topic = clean(topic)
            if not topic or topic.lower().startswith("topic"):
                continue
            marker = marker_of(freq)
            n += 1
            cid += 1
            chapters.append({
                "id": stable_id(name, name, str(n), topic),
                "subject": name,
                "book": name,
                "class": None,
                "chapterNo": str(n),
                "title": topic,
                "marker": marker,
                "paperType": None,
            })

print("total chapters extracted:", len(chapters))
from collections import Counter
print(Counter(c["subject"] for c in chapters))
print(Counter(c["marker"] for c in chapters))

with open("../src/data/chapters.json", "w", encoding="utf-8") as f:
    json.dump(chapters, f, ensure_ascii=False, indent=2)
