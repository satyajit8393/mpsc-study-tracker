# -*- coding: utf-8 -*-
"""
Post-process schedule-2027.json / schedule-2028.json: split each day's "task" text
into its individual chapter mentions and resolve each one to the SAME stable chapter
id used in chapters.json (by book+chapterNo+title match), so the Timetable's
per-chapter checkboxes read/write the identical progress key as Books & Chapters.

Run after extract_chapters.py and extract_schedule.py.
"""
import json
import re
import hashlib

DATA_DIR = "../src/data"


def norm(s):
    return re.sub(r"\s+", " ", (s or "")).strip().lower()


# chapters.json's book CODES (e.g. "Cl.11-FPG", "Cl.12-TIH1") sometimes have a stray
# space injected mid-token by pdfplumber's column-wrap text extraction (e.g.
# "Cl.11-FP G", "Cl.12-TIH 1"). Codes never legitimately contain a space, so it's
# always safe to strip ALL whitespace from them (never done to chapter titles,
# which are real prose and do need their spaces).
def norm_book(s):
    return re.sub(r"\s+", "", (s or "")).strip().lower()


# The Calendar's day-by-day task text uses a shorter "St.Bd" abbreviation for
# Maharashtra State Board chapters where the Master Plan's chapter table (the
# source of chapters.json) spells out the full "Maharashtra State Board" book name.
BOOK_ALIASES = {
    "st.bd": "maharashtrastateboard",
    "sb": "maharashtrastateboard",
}


def canon_book(s):
    b = norm_book(s)
    return BOOK_ALIASES.get(b, b)


# The Calendar's Phase B "advanced books" days use a different, book-name-led
# format with no "Ch.N:" marker at all, e.g. "Laxmikanth: Making of the
# Constitution" -- short name for the subject, colon, then a short phrase that's
# usually a SUBSTRING of the full chapters.json topic title (e.g. the full title
# is "Historical Background & Making of the Constitution"). Map the short names
# used in the Calendar text to their full chapters.json subject name.
REF_BOOK_SHORT_NAMES = {
    "laxmikanth": "M. Laxmikanth - Indian Polity",
    "spectrum": "Spectrum - A Brief History of Modern India",
    "g.c. leong": "G.C. Leong - Physical & Human Geography",
    "leong": "G.C. Leong - Physical & Human Geography",
    "shankar ias": "Shankar IAS - Environment",
    "ramesh singh": "Ramesh Singh - Indian Economy",
}
REF_MENTION_RE = re.compile(r"^(Laxmikanth|Spectrum|G\.C\. Leong|Leong|Shankar IAS|Ramesh Singh):\s*(.+)$", re.I)


def load_chapters():
    with open(f"{DATA_DIR}/chapters.json", encoding="utf-8") as f:
        chapters = json.load(f)
    exact = {}  # (book, chapterNo, title) -> id
    by_book_ch = {}  # (book, chapterNo) -> [ (title, id, subject) ]
    by_subject = {}  # subject -> [ (title, id) ]
    for c in chapters:
        key = (canon_book(c["book"]), norm(c["chapterNo"]), norm(c["title"]))
        exact[key] = c["id"]
        by_book_ch.setdefault((canon_book(c["book"]), norm(c["chapterNo"])), []).append(
            (norm(c["title"]), c["id"], c["subject"])
        )
        by_subject.setdefault(c["subject"], []).append((norm(c["title"]), c["id"]))
    return chapters, exact, by_book_ch, by_subject


def resolve_ref_book_mention(segment, by_subject):
    m = REF_MENTION_RE.match(segment.strip())
    if not m:
        return None
    short_name, phrase = m.group(1), m.group(2).strip()
    subject = REF_BOOK_SHORT_NAMES.get(norm(short_name))
    if not subject:
        return None
    phrase_n = norm(phrase)
    candidates = by_subject.get(subject, [])
    best = None
    for title_n, cid in candidates:
        if phrase_n in title_n or title_n in phrase_n:
            best = cid
            break
    matched = best is not None
    if best is None:
        best = fallback_id(f"{subject}|{phrase}")
    return {
        "id": best,
        "book": subject,
        "chapterNo": None,
        "title": phrase,
        "marker": None,
        "matched": matched,
    }


MENTION_RE = re.compile(r"^(\S+)\s+Ch\.([\w\-]+):\s*(.+?)\s*(?:\[(G|O|S)\])?$")


def fallback_id(text):
    return "u_" + hashlib.sha1(text.lower().encode("utf-8")).hexdigest()[:12]


def resolve_mention(segment, exact, by_book_ch, row_subject):
    m = MENTION_RE.match(segment.strip())
    if not m:
        return None
    book, chno, title, marker = m.groups()
    key = (canon_book(book), norm(chno), norm(title))
    cid = exact.get(key)
    if cid is None:
        # Title text might differ by a trailing punctuation/spacing quirk -- try a
        # title-prefix match within the same book+chapterNo bucket before giving up.
        candidates = by_book_ch.get((canon_book(book), norm(chno)), [])
        for cand_title, cand_id, cand_subject in candidates:
            if cand_title == norm(title) or cand_title.startswith(norm(title)[:20]):
                cid = cand_id
                break
    matched = cid is not None
    if cid is None:
        cid = fallback_id(f"{book}|{chno}|{title}")
    return {
        "id": cid,
        "book": book,
        "chapterNo": chno,
        "title": title.strip(),
        "marker": marker,
        "matched": matched,
    }


def link_file(path, exact, by_book_ch, by_subject):
    with open(path, encoding="utf-8") as f:
        rows = json.load(f)

    total_mentions = 0
    matched_mentions = 0
    rows_with_refs = 0

    for row in rows:
        task = row.get("task", "")
        # Strip a leading "R1: " / "R2: " / "R3: " reading-pass marker if present.
        task = re.sub(r"^R[123]:\s*", "", task)
        segments = [s.strip() for s in task.split(";") if s.strip()]
        refs = []
        for seg in segments:
            resolved = resolve_mention(seg, exact, by_book_ch, row.get("subject"))
            if resolved is None:
                resolved = resolve_ref_book_mention(seg, by_subject)
            if resolved:
                refs.append(resolved)
                total_mentions += 1
                if resolved["matched"]:
                    matched_mentions += 1
        row["chapterRefs"] = refs
        if refs:
            rows_with_refs += 1

    with open(path, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)

    print(f"{path}: {len(rows)} rows, {rows_with_refs} with chapter mentions, "
          f"{total_mentions} mentions ({matched_mentions} matched to a real chapter id)")


def main():
    chapters, exact, by_book_ch, by_subject = load_chapters()
    print(f"Loaded {len(chapters)} chapters.")
    link_file(f"{DATA_DIR}/schedule-2027.json", exact, by_book_ch, by_subject)
    link_file(f"{DATA_DIR}/schedule-2028.json", exact, by_book_ch, by_subject)


if __name__ == "__main__":
    main()
