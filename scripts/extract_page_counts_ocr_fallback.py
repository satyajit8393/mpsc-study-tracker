# -*- coding: utf-8 -*-
"""
Targeted OCR fallback for the chapters that extract_page_counts.py could not
locate even though their source book exists -- limited to books where normal
text extraction is known-corrupted (font/CMap issue), to keep this fast.
Fills in pageCount for whatever OCR can confirm; leaves the rest null and
reports honestly.
"""
import json, re, unicodedata
import fitz
import pytesseract

pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

BOOKS_ROOT = "../../NCERT Books/English"

TARGETS = {
    ("Geography", "Cl.9"): "Geography/geography-class9-contemporary-india-1.pdf",
    ("Geography", "Cl.11-IPE"): "Geography/geography-class11-india-physical-environment.pdf",
    ("History", "Cl.8"): "History/history-ncert-class-8-social-science-our-past-3.pdf",
    ("Maharashtra History & Civics", "Maharashtra State Board"): [
        "Maharashtra State Board (Balbharati)/class8-history-civics.pdf",
        "Maharashtra State Board (Balbharati)/class9-history-political-science.pdf",
        "Maharashtra State Board (Balbharati)/class10-history-political-science.pdf",
    ],
    ("Maharashtra Geography", "Maharashtra State Board"): [
        "Maharashtra State Board (Balbharati)/class8-geography.pdf",
        "Maharashtra State Board (Balbharati)/class9-geography.pdf",
        "Maharashtra State Board (Balbharati)/class10-geography.pdf",
    ],
    ("Maharashtra Polity / Local Self-Government", "Maharashtra State Board"): [
        "Maharashtra State Board (Balbharati)/class8-history-civics.pdf",
        "Maharashtra State Board (Balbharati)/class9-history-political-science.pdf",
        "Maharashtra State Board (Balbharati)/class10-history-political-science.pdf",
    ],
}

TARGET_CHAPTER_TITLES = {
    ("Geography", "Cl.9"): None,  # all unmatched chapters in this book
    ("Geography", "Cl.11-IPE"): {"Soils"},
    ("History", "Cl.8"): {
        "Tribals, Dikus and the Vision of a Golden Age",
        "When People Rebel - 1857 and After",
        "Weavers, Iron Smelters and Factory Owners",
        "Civilising the Native, Educating the Nation",
    },
    ("Maharashtra History & Civics", "Maharashtra State Board"): {
        "Maratha Administration: Ashtapradhan and Revenue System",
        "Peshwa Period and Expansion of Maratha Power",
        "British Conquest of Maharashtra (Anglo-Maratha Wars)",
        "Social Reformers: Gopal Ganesh Agarkar and M.G. Ranade",
        "Freedom Movement in Maharashtra (Lokmanya Tilak and others)",
    },
    ("Maharashtra Geography", "Maharashtra State Board"): {
        "Irrigation Projects and Water Management in Maharashtra",
        "Administrative Divisions: Districts and Divisions of Maharashtra",
    },
    ("Maharashtra Polity / Local Self-Government", "Maharashtra State Board"): {
        "Urban Local Bodies: Municipal Corporations and Municipal Councils",
    },
}


def norm(s):
    s = unicodedata.normalize("NFKD", s)
    s = re.sub(r"[^a-z0-9 ]", " ", s.lower())
    return re.sub(r"\s+", " ", s).strip()


def significant_words(title, min_len=4, max_words=4):
    words = [w for w in norm(title).split() if len(w) >= min_len]
    return words[:max_words] if words else norm(title).split()[:max_words]


def ocr_pages(path, dpi=150):
    doc = fitz.open(path)
    out = []
    for page in doc:
        pix = page.get_pixmap(dpi=dpi)
        img_bytes = pix.tobytes("png")
        import io
        from PIL import Image
        img = Image.open(io.BytesIO(img_bytes))
        text = pytesseract.image_to_string(img)
        out.append(norm(text))
    return out


def main():
    with open("../src/data/chapters.json", encoding="utf-8") as f:
        chapters = json.load(f)

    by_book = {}
    for c in chapters:
        by_book.setdefault((c["subject"], c["book"]), []).append(c)

    updated = 0
    still_missing = []

    for key, filepaths in TARGETS.items():
        if isinstance(filepaths, str):
            filepaths = [filepaths]
        chaps = by_book.get(key, [])
        wanted_titles = TARGET_CHAPTER_TITLES.get(key)
        targets_in_book = [c for c in chaps if c.get("pageCount") is None and
                           (wanted_titles is None or c["title"] in wanted_titles)]
        if not targets_in_book:
            continue
        print(f"OCR'ing {key} for {len(targets_in_book)} missing chapter(s)...")

        file_pages = []
        for fp in filepaths:
            full = f"{BOOKS_ROOT}/{fp}"
            try:
                file_pages.append((fp, ocr_pages(full)))
                print(f"  OCR'd {fp}: {len(file_pages[-1][1])} pages")
            except Exception as e:
                print(f"  ! failed {fp}: {e}")

        # match ALL chapters of this book (not just targets) across files in
        # order, to get correct start/end bounds even for already-matched ones
        cursors = {fp: 0 for fp, _ in file_pages}
        last_file = None
        starts = []
        for c in chaps:
            words = significant_words(c["title"])
            found = None
            order = file_pages
            if last_file is not None:
                order = sorted(file_pages, key=lambda x: 0 if x[0] == last_file else 1)
            for fp, pages_norm in order:
                for i in range(cursors[fp], len(pages_norm)):
                    hits = sum(1 for w in words if w in pages_norm[i])
                    if hits >= max(1, len(words) - 1):
                        found = (fp, i)
                        break
                if found:
                    break
            if found:
                fp, i = found
                cursors[fp] = i + 1
                last_file = fp
                starts.append((c, fp, i))
            else:
                starts.append((c, None, None))

        file_lastpage = {fp: len(pages) - 1 for fp, pages in file_pages}
        for idx, (c, fp, start) in enumerate(starts):
            if fp is None:
                if c in targets_in_book:
                    still_missing.append((key, c["title"]))
                continue
            end = file_lastpage[fp]
            for j in range(idx + 1, len(starts)):
                c2, fp2, start2 = starts[j]
                if fp2 == fp and start2 is not None:
                    end = start2 - 1
                    break
                if fp2 != fp and fp2 is not None:
                    break
            count = max(1, end - start + 1)
            if c.get("pageCount") is None:
                c["pageCount"] = count
                updated += 1

    with open("../src/data/chapters.json", "w", encoding="utf-8") as f:
        json.dump(chapters, f, ensure_ascii=False, indent=2)

    print(f"\nOCR fallback filled in {updated} more chapters.")
    print(f"Still missing ({len(still_missing)}):")
    for key, title in still_missing:
        print("   ", key, "-", title)


if __name__ == "__main__":
    main()
