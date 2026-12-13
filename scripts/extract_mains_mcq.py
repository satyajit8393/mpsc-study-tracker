# -*- coding: utf-8 -*-
"""
Extract Mains GS-1..GS-4 MCQ questions (2016-2024, the pre-2025 objective-format
era) into structured JSON for a "Mains Exam (MCQ Era)" Practice feature, reusing
the exact same OCR + parsing + answer-key-grid logic already built and verified
for Prelims (see extract_questions.py) -- just pointed at the Mains folder tree
and GS-1..GS-4 paper keys instead of GS/CSAT.

Usage: python extract_mains_mcq.py [year ...]   (default: 2016-2024)
"""
import sys
import os
import re
import json
import pickle
from concurrent.futures import ProcessPoolExecutor, as_completed

import fitz  # pymupdf
import pytesseract
from PIL import Image
import pdfplumber

pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

QP_ROOT = r"D:\MPSC\Question Papers\Mains"
OUT_DIR = r"D:\MPSC\StudyTracker\src\data"
CACHE_DIR = r"D:\MPSC\StudyTracker\scripts\.ocr_cache_mains"
TESSDATA_DIR = r"D:/MPSC/StudyTracker/scripts/.tessdata"
OCR_LANG = "eng+mar"
OCR_CONFIG = f"--oem 1 --psm 6 --tessdata-dir {TESSDATA_DIR}"

PAPER_DIRS = {"GS-1": "GS-1", "GS-2": "GS-2", "GS-3": "GS-3", "GS-4": "GS-4"}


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
    candidates = [fn for fn in os.listdir(folder) if fn.lower().endswith(".pdf") and "answerkey" in fn.lower()]
    # Prefer a Final key over a FirstKey-NotFinal if both somehow exist.
    for fn in candidates:
        if "firstkey" not in fn.lower():
            return os.path.join(folder, fn)
    if candidates:
        return os.path.join(folder, candidates[0])
    return None


def ocr_pdf_pages(pdf_path, cache_key):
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
    stripped = line.strip()
    if not stripped:
        return False
    return ascii_ratio(stripped) > 0.75


DEVANAGARI_RE = re.compile(r"[ऀ-ॿ]")


def is_devanagari_line(line):
    stripped = line.strip()
    if not stripped or is_english_line(stripped):
        return False
    return bool(DEVANAGARI_RE.search(stripped))


QNUM_RE = re.compile(r"^(\d{1,3})[\.\)]\s+(.*)$")


def split_into_questions(full_text):
    lines = full_text.split("\n")
    blocks = {}
    current_num = None
    current_lines = []
    for line in lines:
        stripped = line.strip()
        m = QNUM_RE.match(stripped)
        if m:
            n = int(m.group(1))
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


INLINE_OPTION_RE = re.compile(r"\(?([1-4])[\).]\s*(.*?)(?=\s*\(?[1-4][\).]\s|$)")


def extract_option_tokens(line):
    matches = list(INLINE_OPTION_RE.finditer(line))
    return [(m.group(1), m.group(2).strip()) for m in matches if m.group(2).strip()]


def parse_lines_to_stem_and_options(lines):
    lines = [l for l in lines if l and l.lower() not in ("answer options :", "answer options:")]
    tokens = []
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
    chosen = opt_positions[-4:]
    options = []
    seen_labels = set()
    for i in chosen:
        t = tokens[i]
        if t["label"] in seen_labels:
            return None
        seen_labels.add(t["label"])
        options.append({"label": t["label"], "text": t["text"]})
    if seen_labels != {"1", "2", "3", "4"}:
        return None
    options.sort(key=lambda o: o["label"])

    stem_tokens = tokens[: chosen[0]]
    stem = " ".join(t["text"] for t in stem_tokens if t["kind"] == "text").strip()
    stem = re.sub(r"\s+", " ", stem)
    if len(stem) < 8 or " " not in stem:
        return None
    alpha_count = sum(c.isalpha() for c in stem)
    if alpha_count < 0.5 * len(stem):
        return None
    for opt in options:
        if len(opt["text"]) < 1:
            return None
    return {"questionText": stem, "options": options}


def parse_question_block(qnum, raw_lines):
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


def parse_answer_key(pdf_path):
    if not pdf_path or not os.path.exists(pdf_path):
        return {}
    with pdfplumber.open(pdf_path) as pdf:
        first_text = pdf.pages[0].extract_text() or "" if pdf.pages else ""
        uses_explicit_format = False
        for raw_line in first_text.split("\n"):
            tokens = raw_line.strip().split()
            if len(tokens) in (5, 10) and all(re.fullmatch(r"\d{1,3}", t) for t in tokens):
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
                            result[qnum] = answers[0]
        else:
            running_q = 0
            for page in pdf.pages:
                text = page.extract_text() or ""
                left_groups = []
                right_groups = []
                for raw_line in text.split("\n"):
                    line = raw_line.strip()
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
                    result[running_q] = grp[0]
                for grp in right_groups:
                    running_q += 1
                    result[running_q] = grp[0]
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
    key_is_final = bool(answer_key_path) and "firstkey" not in answer_key_path.lower()

    kept = []
    dropped = 0
    for qnum, raw_lines in sorted(blocks.items()):
        parsed = parse_question_block(qnum, raw_lines)
        if parsed is None:
            dropped += 1
            continue
        correct = answers.get(qnum)
        kept.append({
            "id": f"M{year}-{paper_key}-{qnum}",
            "year": year,
            "paper": paper_key,
            "questionNumber": qnum,
            "questionText": parsed["questionText"],
            "questionTextMr": parsed["questionTextMr"],
            "options": parsed["options"],
            "correctAnswer": correct,
            "keyIsFinal": key_is_final if answers else None,
        })

    has_key = len(answers) > 0
    return year, paper_key, kept, dropped, ("has_key" if has_key else "no_key")


def main():
    years = [int(a) for a in sys.argv[1:]] if len(sys.argv) > 1 else list(range(2016, 2025))
    jobs = [(y, p) for y in years for p in ("GS-1", "GS-2", "GS-3", "GS-4") if find_pdf(y, p)]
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
    out_path = os.path.join(OUT_DIR, "mains-mcq-questions.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(all_questions, f, ensure_ascii=False, indent=1)

    print(f"\nWrote {len(all_questions)} questions to {out_path}")
    print("\nSummary (year, paper, kept, dropped, key_status):")
    for row in sorted(summary):
        print(" ", row)


if __name__ == "__main__":
    main()
