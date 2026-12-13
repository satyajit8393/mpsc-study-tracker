# -*- coding: utf-8 -*-
"""
Extract Prelims MCQ questions (General Studies + CSAT) into structured JSON for the
Practice Exam feature, OCR'ing each page (English-language model) and parsing out the
English half of each bilingual (Marathi+English) question block.

Usage: python extract_questions.py [year ...]   (default: all years 2016-2026)
"""
import sys
import os
import re
import json
import pickle
import unicodedata
from concurrent.futures import ProcessPoolExecutor, as_completed

import fitz  # pymupdf
import pytesseract
from PIL import Image

pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

QP_ROOT = r"D:\MPSC\Question Papers\Prelims"
OUT_DIR = r"D:\MPSC\StudyTracker\src\data"
CACHE_DIR = r"D:\MPSC\StudyTracker\scripts\.ocr_cache"
TESSDATA_DIR = r"D:/MPSC/StudyTracker/scripts/.tessdata"
OCR_LANG = "eng+mar"
OCR_CONFIG = f"--oem 1 --psm 6 --tessdata-dir {TESSDATA_DIR}"

PAPER_DIRS = {
    "GS": "General Studies",
    "CSAT": "CSAT",
}


def find_pdf(year, paper_key):
    folder = os.path.join(QP_ROOT, str(year), PAPER_DIRS[paper_key], "English")
    if not os.path.isdir(folder):
        return None
    for fn in os.listdir(folder):
        if fn.lower().endswith(".pdf") and "answerkey" not in fn.lower():
            return os.path.join(folder, fn)
    return None


def find_answerkey_pdf(year, paper_key):
    folder = os.path.join(QP_ROOT, str(year), PAPER_DIRS[paper_key], "English")
    if not os.path.isdir(folder):
        return None
    for fn in os.listdir(folder):
        if fn.lower().endswith(".pdf") and "answerkey" in fn.lower():
            return os.path.join(folder, fn)
    return None


def ocr_pdf_pages(pdf_path, cache_key):
    """OCR every page of a PDF, with a per-file on-disk cache so re-runs are cheap."""
    os.makedirs(CACHE_DIR, exist_ok=True)
    cache_path = os.path.join(CACHE_DIR, cache_key + ".pkl")
    if os.path.exists(cache_path):
        with open(cache_path, "rb") as f:
            return pickle.load(f)

    doc = fitz.open(pdf_path)
    pages_text = []
    for page in doc:
        pix = page.get_pixmap(dpi=200)
        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        text = pytesseract.image_to_string(img, lang=OCR_LANG, config=OCR_CONFIG)
        pages_text.append(text)
    doc.close()

    with open(cache_path, "wb") as f:
        pickle.dump(pages_text, f)
    return pages_text


def ascii_ratio(line):
    if not line.strip():
        return 0
    letters = [c for c in line if c.isalpha()]
    if not letters:
        return 0
    ascii_letters = [c for c in letters if ord(c) < 128]
    return len(ascii_letters) / len(letters)


def is_english_line(line):
    """A line counts as English if most of its alphabetic characters are ASCII
    (OCR under the English model turns Devanagari into junk ASCII lookalikes
    sometimes, so this is a heuristic, not a guarantee — garbled lines get
    filtered again later by the per-question sanity check)."""
    stripped = line.strip()
    if not stripped:
        return False
    return ascii_ratio(stripped) > 0.75


OPTION_RE = re.compile(r"^\(?([1-4])[\).]\s*(.+)$")
QNUM_RE = re.compile(r"^(\d{1,3})[\.\)]\s+(.*)$")


def split_into_questions(full_text):
    """Split a paper's full OCR'd text (all pages concatenated) into per-question
    raw blocks, keyed by question number, using the leading 'N.' marker that starts
    each question (appears once, before the Marathi stem, which OCR renders reliably
    as a plain ASCII digit even though the stem text itself is Devanagari)."""
    lines = full_text.split("\n")
    blocks = {}
    current_num = None
    current_lines = []
    for line in lines:
        stripped = line.strip()
        m = QNUM_RE.match(stripped)
        if m:
            n = int(m.group(1))
            # A real question-number line starts with a bare "N." / "N)" followed by
            # a SPACE then more content on the same line (Marathi stem text) -- this
            # distinguishes it from stray digits. Reject already-seen numbers (would
            # indicate a false match, e.g. inside an answer-options grid) and numbers
            # wildly out of a plausible range.
            if 1 <= n <= 150 and n not in blocks and n != current_num:
                if current_num is not None:
                    blocks[current_num] = current_lines
                current_num = n
                current_lines = [m.group(2)]
                continue
        if current_num is not None:
            current_lines.append(line)
    if current_num is not None:
        blocks[current_num] = current_lines
    return blocks


# Matches one "(N) some text" occurrence inside a line, non-greedy up to the next
# such occurrence or end-of-line -- handles the common MPSC layout where two
# options are printed side-by-side on a single physical line, e.g.
# "(1) Bipinchandra Pal      (2) Shripad Amrut Dange".
INLINE_OPTION_RE = re.compile(r"\(?([1-4])[\).]\s*(.*?)(?=\s*\(?[1-4][\).]\s|$)")


def extract_option_tokens(line):
    """Return a list of (label, text) for every numbered-option occurrence found
    anywhere in the line (there may be 0, 1, or 2). A line with zero matches
    isn't an option line at all -- treat it as plain stem text instead."""
    matches = list(INLINE_OPTION_RE.finditer(line))
    return [(m.group(1), m.group(2).strip()) for m in matches if m.group(2).strip()]


DEVANAGARI_RE = re.compile(r"[ऀ-ॿ]")


def is_devanagari_line(line):
    """A line counts as (OCR'd) Marathi if it contains real Devanagari script and
    isn't itself an English line (option-marker lines like "(1) Bipinchandra Pal"
    are plain ASCII and correctly excluded from both filters' overlap)."""
    stripped = line.strip()
    if not stripped or is_english_line(stripped):
        return False
    return bool(DEVANAGARI_RE.search(stripped))


def parse_lines_to_stem_and_options(lines):
    """Shared parser: from a list of same-language lines (already filtered to just
    English, or just Marathi), pull out the stem and its 4 final answer options.
    Returns None if it doesn't cleanly yield exactly 4 usable options (dropped,
    not guessed) -- used symmetrically for both languages since the real MPSC
    paper layout prints a full Marathi block (stem + options) immediately
    followed by a full English block (stem + options) per question, i.e. each
    language's own lines independently form a complete, parseable question."""
    lines = [l for l in lines if l and l.lower() not in ("answer options :", "answer options:")]

    tokens = []  # list of {"kind": "text"|"opt", ...}
    for line in lines:
        opts = extract_option_tokens(line)
        if opts:
            for label, text in opts:
                tokens.append({"kind": "opt", "label": label, "text": text})
        else:
            tokens.append({"kind": "text", "text": line})

    opt_positions = [i for i, t in enumerate(tokens) if t["kind"] == "opt"]
    if len(opt_positions) < 4:
        return None

    # The real, final answer-options are the LAST 4 option occurrences in the
    # question (handles papers with an earlier lettered a/b/c/d sub-list, which
    # never matches here since those use letters, not digits 1-4).
    chosen = opt_positions[-4:]
    options = []
    seen_labels = set()
    for i in chosen:
        t = tokens[i]
        if t["label"] in seen_labels:
            return None  # duplicate label in the final group -> parsing confusion
        seen_labels.add(t["label"])
        options.append({"label": t["label"], "text": t["text"]})
    if seen_labels != {"1", "2", "3", "4"}:
        return None
    options.sort(key=lambda o: o["label"])

    stem_tokens = tokens[: chosen[0]]
    stem = " ".join(t["text"] for t in stem_tokens if t["kind"] == "text").strip()
    stem = re.sub(r"\s+", " ", stem)

    if len(stem) < 8:
        return None
    # Garbling sanity check: question text should look like real prose, not OCR
    # noise -- require a reasonable ratio of real alphabetic content (works for
    # Devanagari too, Python's str.isalpha() is script-agnostic) and at least one
    # space (multi-word).
    if " " not in stem:
        return None
    alpha_count = sum(c.isalpha() for c in stem)
    if alpha_count < 0.5 * len(stem):
        return None
    for opt in options:
        if len(opt["text"]) < 1:
            return None

    return {"questionText": stem, "options": options}


def parse_question_block(qnum, raw_lines):
    """From a raw (Marathi+English mixed) block of lines for one question, pull out
    the English question stem/options (required -- the question is dropped if
    these can't be parsed) and the Marathi stem/options (best-effort -- left as
    None on failure rather than dropping the whole question, since the English
    side is the one the existing scoring/UI depends on)."""
    english_lines = [l.strip() for l in raw_lines if is_english_line(l)]
    en = parse_lines_to_stem_and_options(english_lines)
    if en is None:
        return None

    marathi_lines = [l.strip() for l in raw_lines if is_devanagari_line(l)]
    mr = parse_lines_to_stem_and_options(marathi_lines)

    options = []
    for opt in en["options"]:
        mr_opt = None
        if mr is not None:
            mr_opt = next((o["text"] for o in mr["options"] if o["label"] == opt["label"]), None)
        options.append({"label": opt["label"], "text": opt["text"], "textMr": mr_opt})

    return {
        "questionNumber": qnum,
        "questionText": en["questionText"],
        "questionTextMr": mr["questionText"] if mr is not None else None,
        "options": options,
    }


import pdfplumber

ANSWER_ROW_RE = re.compile(r"^([1-4](?:\s+[1-4]){3,7})$")


def parse_answer_key(pdf_path):
    """Parse an MPSC answer-key PDF: a two-column-of-4 grid (Set A/B/C/D) per
    question, printed as plain text rows (these PDFs have a real text layer, no
    OCR needed). Each row holds one or two groups of 4 digits (left-table question,
    then right-table question if present); a row with only 4 digits means the
    right-hand slot for that row had no data (e.g. a voided/partial-credit
    question handled in a separate marks-weighting footnote instead) -- those
    question numbers are correctly left unmapped (no fabricated answer) rather
    than guessed. We always take column 1 of each group (Set A), since every
    downloaded MPSC question paper in this project is the Set A copy (confirmed:
    booklet cover explicitly labels the big corner letter as the "संच क्रमांक"
    booklet-set code, and it reads "A" on every year checked).
    """
    if not pdf_path or not os.path.exists(pdf_path):
        return {}

    # Two observed MPSC answer-key text layouts:
    #   Format A ("implicit"): plain rows of exactly 4 (or 8, two groups) digits
    #     1-4 with no question number printed as extractable text -- the real
    #     numbers are rendered as a separate un-extractable column (image/vector),
    #     so row position has to be tracked with a running counter instead.
    #   Format B ("explicit"): rows like "1 1 1 4 1 26 2 3 3 3" -- "<qnum> <4
    #     answers> [<qnum2> <4 answers>]" -- the question number IS extractable
    #     text here, so no position-tracking/guessing is needed at all.
    # Detect which one this PDF uses from its first page, then parse accordingly.
    with pdfplumber.open(pdf_path) as pdf:
        first_text = pdf.pages[0].extract_text() or "" if pdf.pages else ""
        uses_explicit_format = False
        for raw_line in first_text.split("\n"):
            tokens = raw_line.strip().split()
            if len(tokens) in (5, 10) and all(re.fullmatch(r"\d{1,3}", t) for t in tokens):
                # A group's qnum (1st token) must differ from a plausible answer
                # digit range often enough to be a real row -- just require the
                # whole line to tokenize cleanly into group(s) of 5.
                uses_explicit_format = True
                break

        result = {}
        if uses_explicit_format:
            for page in pdf.pages:
                text = page.extract_text() or ""
                for raw_line in text.split("\n"):
                    tokens = raw_line.strip().split()
                    if len(tokens) not in (5, 10):
                        continue
                    if not all(re.fullmatch(r"\d{1,3}", t) for t in tokens):
                        continue
                    groups = [tokens[0:5]] if len(tokens) == 5 else [tokens[0:5], tokens[5:10]]
                    for g in groups:
                        qnum_str, answers = g[0], g[1:]
                        if not all(a in "1234" for a in answers):
                            continue
                        qnum = int(qnum_str)
                        if 1 <= qnum <= 200 and qnum not in result:
                            result[qnum] = answers[0]  # Set A = first column
        else:
            running_q = 0
            for page in pdf.pages:
                text = page.extract_text() or ""
                left_groups = []
                right_groups = []
                for raw_line in text.split("\n"):
                    line = raw_line.strip()
                    # Only accept lines that are PURELY space-separated digits
                    # 1-4 (rejects the void-question "2.5 1 1.5 0 ..." weighting
                    # rows, and any stray header/footer text).
                    tokens = line.split()
                    if not tokens or not (4 <= len(tokens) <= 8):
                        continue
                    if not all(re.fullmatch(r"[1-4]", t) for t in tokens):
                        continue
                    if len(tokens) >= 4:
                        left_groups.append(tokens[0:4])
                    if len(tokens) >= 8:
                        right_groups.append(tokens[4:8])

                for grp in left_groups:
                    running_q += 1
                    result[running_q] = grp[0]  # Set A = first column
                for grp in right_groups:
                    running_q += 1
                    result[running_q] = grp[0]
                # If a page had left rows but fewer/no right rows, the running
                # counter above already only advanced for data actually present,
                # which correctly skips numbering the undocumented (void)
                # questions rather than guessing where they'd fall.

    return result


def process_paper(year, paper_key):
    pdf_path = find_pdf(year, paper_key)
    if not pdf_path:
        return year, paper_key, [], 0, "no question paper PDF found"

    cache_key = f"{year}_{paper_key}_" + re.sub(r"[^A-Za-z0-9]+", "_", os.path.basename(pdf_path))
    pages = ocr_pdf_pages(pdf_path, cache_key)
    full_text = "\n".join(pages)
    blocks = split_into_questions(full_text)

    answer_key_path = find_answerkey_pdf(year, paper_key)
    answers = parse_answer_key(answer_key_path)

    kept = []
    dropped = 0
    for qnum, raw_lines in sorted(blocks.items()):
        parsed = parse_question_block(qnum, raw_lines)
        if parsed is None:
            dropped += 1
            continue
        correct = answers.get(qnum)
        kept.append({
            "id": f"{year}-{paper_key}-{qnum}",
            "year": year,
            "paper": paper_key,
            "questionNumber": qnum,
            "questionText": parsed["questionText"],
            "questionTextMr": parsed["questionTextMr"],
            "options": parsed["options"],
            "correctAnswer": correct,
        })

    has_key = len(answers) > 0
    return year, paper_key, kept, dropped, ("has_key" if has_key else "no_key")


def main():
    years = [int(a) for a in sys.argv[1:]] if len(sys.argv) > 1 else list(range(2016, 2027))
    jobs = [(y, p) for y in years for p in ("GS", "CSAT") if find_pdf(y, p)]
    print(f"Processing {len(jobs)} paper-files across {len(years)} years...")

    all_questions = []
    summary = []

    with ProcessPoolExecutor(max_workers=4) as ex:
        futures = {ex.submit(process_paper, y, p): (y, p) for y, p in jobs}
        for fut in as_completed(futures):
            y, p = futures[fut]
            try:
                year, paper_key, kept, dropped, key_status = fut.result()
            except Exception as e:
                print(f"  FAILED {y} {p}: {e}")
                continue
            all_questions.extend(kept)
            summary.append((year, paper_key, len(kept), dropped, key_status))
            print(f"  {year} {paper_key}: kept {len(kept)}, dropped {dropped}, {key_status}")

    os.makedirs(OUT_DIR, exist_ok=True)
    out_path = os.path.join(OUT_DIR, "practice-questions.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(all_questions, f, ensure_ascii=False, indent=1)

    print(f"\nWrote {len(all_questions)} questions to {out_path}")
    print("\nSummary (year, paper, kept, dropped, key_status):")
    for row in sorted(summary):
        print(" ", row)


if __name__ == "__main__":
    main()
