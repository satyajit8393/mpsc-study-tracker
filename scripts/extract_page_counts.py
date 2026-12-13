# -*- coding: utf-8 -*-
"""
Add a `pageCount` field to every chapter in chapters.json by locating each
chapter's actual start page within its real downloaded book PDF, matching
sequential chapter-title hits to compute page ranges (end = next chapter's
start - 1, or the book's last page for the final chapter).

Does NOT touch chapter `id` or any other existing field. Chapters whose book
was never downloaded (the 5 copyrighted reference books, CSAT numeracy
topics, and the ad-hoc "MH" single-topic summary rows) get pageCount: null
and are reported, not guessed.
"""
import json, re, unicodedata
import pypdf

BOOKS_ROOT = "../../NCERT Books/English"

# (subject, book) -> relative pdf path under BOOKS_ROOT
BOOK_FILES = {
    ("Economics", "Cl.9"): "Economics/economics-class9.pdf",
    ("Economics", "Cl.10"): "Economics/economics-class10-indian-economic-development.pdf",
    ("Economics", "Cl.11-IED"): "Economics/economics-class11-indian-economic-development.pdf",
    ("Economics", "Cl.12-Macro"): "Economics/economics-class12-introductory-macroeconomics.pdf",
    ("Geography", "Cl.6"): "Geography/geography-class6-the-earth-our-habitat.pdf",
    ("Geography", "Cl.7"): "Geography/geography-class7-our-environment.pdf",
    ("Geography", "Cl.8"): "Geography/geography-class8-resources-and-development.pdf",
    ("Geography", "Cl.9"): "Geography/geography-class9-contemporary-india-1.pdf",
    ("Geography", "Cl.10"): "Geography/geography-class10-contemporary-india-2.pdf",
    ("Geography", "Cl.11-FPG"): "Geography/geography-class11-fundamentals-of-physical-geography.pdf",
    ("Geography", "Cl.11-IPE"): "Geography/geography-class11-india-physical-environment.pdf",
    ("Geography", "Cl.12-FHG"): "Geography/geography-class12-fundamentals-of-human-geography.pdf",
    ("Geography", "Cl.12-IPEco"): "Geography/geography-class12-india-people-and-economy.pdf",
    ("History", "Cl.6"): "History/history-ncert-class-6-social-science-our-past-1.pdf",
    ("History", "Cl.7"): "History/history-ncert-class-7-social-science-our-past-2.pdf",
    ("History", "Cl.8"): "History/history-ncert-class-8-social-science-our-past-3.pdf",
    ("History", "Cl.10-ICW2"): "History/history-class10-india-and-contemporary-world-2.pdf",
    ("History", "Cl.11-WH"): "History/history-class11-themes-in-world-history.pdf",
    ("History", "Cl.12-TIH1"): "History/history-class12-themes-in-indian-history-part1.pdf",
    ("History", "Cl.12-TIH2"): "History/history-class12-themes-in-indian-history-part2.pdf",
    ("History", "Cl.12-TIH3"): "History/history-class12-themes-in-indian-history-part3.pdf",
    ("Polity", "Cl.6"): "Political Science/civics-class6-social-political-life-1.pdf",
    ("Polity", "Cl.7"): "Political Science/civics-class7-social-political-life-2.pdf",
    ("Polity", "Cl.8"): "Political Science/civics-class8-social-political-life-3.pdf",
    ("Polity", "Cl.9"): "Political Science/polity-class9-democratic-politics-1.pdf",
    ("Polity", "Cl.10"): "Political Science/polity-class10-democratic-politics-2.pdf",
    ("Polity", "Cl.11-ICW"): "Political Science/polity-class11-indian-constitution-at-work.pdf",
    ("Polity", "Cl.11-PT"): "Political Science/polity-class11-political-theory.pdf",
    ("Polity", "Cl.12-CWP"): "Political Science/polity-class12-contemporary-world-politics.pdf",
    ("Polity", "Cl.12-PII"): "Political Science/polity-class12-politics-in-india-since-independence.pdf",
    ("Science", "Cl.6"): "Science/science-class6.pdf",
    ("Science", "Cl.7"): "Science/science-class7.pdf",
    ("Science", "Cl.8"): "Science/science-class8.pdf",
    ("Science", "Cl.9"): "Science/science-class9.pdf",
    ("Science", "Cl.10"): "Science/science-class10.pdf",
    ("Maharashtra Geography", "Maharashtra State Board"): [
        "Maharashtra State Board (Balbharati)/class8-geography.pdf",
        "Maharashtra State Board (Balbharati)/class9-geography.pdf",
        "Maharashtra State Board (Balbharati)/class10-geography.pdf",
    ],
    ("Maharashtra History & Civics", "Maharashtra State Board"): [
        "Maharashtra State Board (Balbharati)/class8-history-civics.pdf",
        "Maharashtra State Board (Balbharati)/class9-history-political-science.pdf",
        "Maharashtra State Board (Balbharati)/class10-history-political-science.pdf",
    ],
    ("Maharashtra Polity / Local Self-Government", "Maharashtra State Board"): [
        "Maharashtra State Board (Balbharati)/class8-history-civics.pdf",
        "Maharashtra State Board (Balbharati)/class9-history-political-science.pdf",
        "Maharashtra State Board (Balbharati)/class10-history-political-science.pdf",
    ],
}


def norm(s):
    s = unicodedata.normalize("NFKD", s)
    s = re.sub(r"[^a-z0-9 ]", " ", s.lower())
    return re.sub(r"\s+", " ", s).strip()


def significant_words(title, min_len=4, max_words=4):
    words = [w for w in norm(title).split() if len(w) >= min_len]
    return words[:max_words] if words else norm(title).split()[:max_words]


def page_texts(path):
    r = pypdf.PdfReader(path)
    out = []
    for p in r.pages:
        try:
            out.append(norm(p.extract_text() or ""))
        except Exception:
            out.append("")
    return out


def find_start_page(pages_norm, title, search_from=0):
    """Find the first page (>= search_from) whose text contains a strong
    majority of the chapter title's significant words, preferring a page
    where the words appear close together (title-page heuristic: first
    occurrence after search_from)."""
    words = significant_words(title)
    if not words:
        return None
    best = None
    for i in range(search_from, len(pages_norm)):
        text = pages_norm[i]
        hits = sum(1 for w in words if w in text)
        if hits >= max(1, len(words) - 1):  # allow one miss (OCR/typeset variance)
            best = i
            break
    return best


def compute_for_book(chapters_in_book, filepaths):
    """chapters_in_book: list of chapter dicts (already in chapterNo order as
    they appear in chapters.json, which follows the book's real order).
    filepaths: single path or list of candidate paths (Maharashtra multi-class
    books share one subject/book label across 3 real files; chapters are
    matched to whichever file contains them, in class order)."""
    if isinstance(filepaths, str):
        filepaths = [filepaths]

    results = {}
    unmatched = []

    # For Maharashtra multi-file subjects, split by chapter class markers in
    # title text isn't available -- instead try each file for a match in
    # order, since each class's chapters appear across the 3 files without
    # a class field distinguishing them in chapters.json (class is None).
    file_pages = []
    for fp in filepaths:
        full = f"{BOOKS_ROOT}/{fp}"
        try:
            file_pages.append((fp, page_texts(full)))
        except Exception as e:
            print(f"  ! could not open {fp}: {e}")

    if not file_pages:
        return {}, [c["id"] for c in chapters_in_book]

    # cursor per file so repeated searches progress forward, not backward
    cursors = {fp: 0 for fp, _ in file_pages}
    # remember which file each chapter matched, to end-bound using the SAME
    # file's next chapter start (not cross-file)
    last_match_file = None

    starts = []  # (chapter, file, start_page) in order
    for c in chapters_in_book:
        found = None
        # try the file we last matched in first (keeps same-book chapters together)
        order = file_pages
        if last_match_file is not None:
            order = sorted(file_pages, key=lambda fp_pages: 0 if fp_pages[0] == last_match_file else 1)
        for fp, pages_norm in order:
            start = find_start_page(pages_norm, c["title"], search_from=cursors[fp])
            if start is not None:
                found = (fp, start)
                break
        if found is None:
            unmatched.append(c["id"])
            starts.append((c, None, None))
            continue
        fp, start = found
        cursors[fp] = start + 1
        last_match_file = fp
        starts.append((c, fp, start))

    # compute end pages: next entry matched to the SAME file bounds this one;
    # a different/no next file means "to end of this file"
    file_lastpage = {fp: len(pages) - 1 for fp, pages in file_pages}
    for i, (c, fp, start) in enumerate(starts):
        if fp is None:
            continue
        end = file_lastpage[fp]
        for j in range(i + 1, len(starts)):
            c2, fp2, start2 = starts[j]
            if fp2 == fp and start2 is not None:
                end = start2 - 1
                break
            if fp2 != fp and fp2 is not None:
                break  # moved to a different file/class, this chapter ends at this file's last page
        count = max(1, end - start + 1)
        results[c["id"]] = count

    return results, unmatched


def main():
    with open("../src/data/chapters.json", encoding="utf-8") as f:
        chapters = json.load(f)

    by_book = {}
    order = []
    for c in chapters:
        k = (c["subject"], c["book"])
        if k not in by_book:
            by_book[k] = []
            order.append(k)
        by_book[k].append(c)

    all_results = {}
    all_unmatched = []
    no_source = []

    for k in order:
        if k not in BOOK_FILES:
            no_source.extend([c["id"] for c in by_book[k]])
            continue
        print(f"Processing {k} ({len(by_book[k])} chapters)...")
        res, unmatched = compute_for_book(by_book[k], BOOK_FILES[k])
        all_results.update(res)
        all_unmatched.extend(unmatched)

    for c in chapters:
        c["pageCount"] = all_results.get(c["id"])

    with open("../src/data/chapters.json", "w", encoding="utf-8") as f:
        json.dump(chapters, f, ensure_ascii=False, indent=2)

    print(f"\nMatched page counts: {len(all_results)}/{len(chapters)}")
    print(f"No source book at all ({len(no_source)}): reference books, CSAT, MH-topic rows -- expected, not an error")
    print(f"Had a source but couldn't locate the chapter text ({len(all_unmatched)}):")
    id_to_title = {c["id"]: (c["subject"], c["book"], c["title"]) for c in chapters}
    for cid in all_unmatched:
        print("   ", id_to_title[cid])


if __name__ == "__main__":
    main()
