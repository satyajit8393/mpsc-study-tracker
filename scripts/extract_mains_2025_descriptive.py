# -*- coding: utf-8 -*-
"""
Extract the real Mains 2025 GS-1..GS-4 descriptive question text (the first year
under the new descriptive format) for a read-only "Mains 2025 (Descriptive)"
reference view. No scoring is possible for essay-type answers, and no genuine
published model answers were found for this very recent paper (checked via web
search) -- so this just surfaces the real questions, honestly labeled as having
no model answer available, rather than leaving a blank/broken-looking gap.
"""
import os
import re
import json
import fitz
import pytesseract
from PIL import Image

pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
TESSDATA_DIR = r"D:/MPSC/StudyTracker/scripts/.tessdata"
OCR_CONFIG = f"--oem 1 --psm 6 --tessdata-dir {TESSDATA_DIR}"

ROOT = r"D:\MPSC\Question Papers\Mains\2025"
PAPERS = {
    "GS-1": "Mains_2025_GS-1_Paper4_Combined-Marathi-English.pdf",
    "GS-2": "Mains_2025_GS-2_Paper5_Combined-Marathi-English.pdf",
    "GS-3": "Mains_2025_GS-3_Paper6_Combined-Marathi-English.pdf",
    "GS-4": "Mains_2025_GS-4_Paper7_Combined-Marathi-English.pdf",
}

def ascii_ratio(line):
    letters = [c for c in line if c.isalpha()]
    if not letters:
        return 0
    return len([c for c in letters if ord(c) < 128]) / len(letters)

def is_english_line(line):
    s = line.strip()
    return bool(s) and ascii_ratio(s) > 0.75

QNUM_RE = re.compile(r"^Q\.?\s*(\d{1,2})[\.\)]\s*(.*)$")

def ocr_pdf(path):
    doc = fitz.open(path)
    pages = []
    for page in doc:
        pix = page.get_pixmap(dpi=250)
        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        pages.append(pytesseract.image_to_string(img, lang="eng+mar", config=OCR_CONFIG))
    doc.close()
    return "\n".join(pages)

def split_questions(text):
    # Each question is printed TWICE in sequence -- the Marathi stem first (which
    # OCR under the English model renders as ASCII-lookalike garbage, passing the
    # is_english_line heuristic even though it's not real English), then the real
    # English stem directly below, both headed by the same "Qn." marker. So: split
    # on ALL raw lines first (don't pre-filter), keep the LAST block seen for a
    # given question number (the real English one, which comes second), then
    # filter each block's own lines down to genuine English content.
    lines = text.split("\n")
    blocks = {}
    order = []
    cur_num, cur_lines = None, []
    for line in lines:
        m = QNUM_RE.match(line.strip())
        if m:
            n = int(m.group(1))
            if 1 <= n <= 30:
                if cur_num is not None:
                    blocks[cur_num] = cur_lines  # overwrite -> last wins
                if n not in order:
                    order.append(n)
                cur_num, cur_lines = n, [m.group(2)]
                continue
        if cur_num is not None:
            cur_lines.append(line.strip())
    if cur_num is not None:
        blocks[cur_num] = cur_lines

    out = []
    for n in sorted(order):
        lns = blocks.get(n, [])
        english_lines = [l for l in lns if is_english_line(l)]
        text = re.sub(r"\s+", " ", " ".join(l for l in english_lines if l)).strip()
        if len(text) > 15:
            out.append({"questionNumber": n, "questionText": text})
    return out

all_q = []
for paper_key, fn in PAPERS.items():
    path = os.path.join(ROOT, paper_key, "English", fn)
    if not os.path.exists(path):
        print("MISSING", path)
        continue
    text = ocr_pdf(path)
    qs = split_questions(text)
    print(paper_key, "->", len(qs), "questions")
    for q in qs:
        all_q.append({
            "id": f"M2025-{paper_key}-{q['questionNumber']}",
            "year": 2025,
            "paper": paper_key,
            "questionNumber": q["questionNumber"],
            "questionText": q["questionText"],
            "modelAnswer": None,
        })

out_path = r"D:\MPSC\StudyTracker\src\data\mains-2025-descriptive.json"
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(all_q, f, ensure_ascii=False, indent=1)
print("Wrote", len(all_q), "to", out_path)
